import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, Building2 } from "lucide-react";

import { Link } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import { getRedirectAfterLogin } from "@/hooks/useRoutepersistence";
import CurriculumSelector from "@/components/curriculum/CurriculumSelector";
import { useCountries, useCountryEducationLevels } from "@/hooks/useCurriculum";
import type { EducationLevel } from "@/lib/constants";
import GoogleAuthButton from "@/components/GoogleAuthButton";
import { sendVerificationCode, setPendingVerificationEmail } from "@/lib/email-verification";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const EMAIL_RE = /^[^\s@]+@[^\s@,]+\.[a-zA-Z]{2,}$/;


const Auth = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);

  // Whenever the user's education level changes we must wipe every
  // cached query so no cross-level rows can render on the next page.
  const wipeLevelScopedCache = () => {
    try {
      queryClient.clear();
      window.localStorage.removeItem("soma_rq_cache_v1");
    } catch {}
  };
  const [searchParams] = useSearchParams();
  // Email may be prefilled (e.g. after invitation signup). The password never is.
  const [loginEmail, setLoginEmail] = useState(searchParams.get("email")?.trim().toLowerCase() ?? "");
  const [loginPassword, setLoginPassword] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [signupLevel, setSignupLevel] = useState<EducationLevel | "">("");
  const [signupCountryId, setSignupCountryId] = useState<string | null>(null);
  const [signupCurriculumId, setSignupCurriculumId] = useState<string | null>(null);
  const [signupPhone, setSignupPhone] = useState("");
  const { countries } = useCountries();
  const selectedCountry = countries.find((c) => c.id === signupCountryId) ?? null;
  const { levels: countryLevels } = useCountryEducationLevels(signupCountryId);
  // Normal SOMA signup roles. These never create schools — the separate
  // "Register School" flow is the only path to a school_admin account.
  const [signupRole, setSignupRole] = useState<"teacher" | "learner" | "creator" | "other" | "">("");
  const [redirecting, setRedirecting] = useState(false);
  // Blocking (manually dismissed) alert dialog
  const [alertInfo, setAlertInfo] = useState<{ title: string; message: string } | null>(null);
  // Set when a login attempt is blocked because the email is not verified yet.
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  // Forgot-password dialog state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSending, setForgotSending] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  const showAlert = (title: string, message: string) => setAlertInfo({ title, message });

  /**
   * Sends a Supabase Auth recovery email. The response is intentionally
   * identical whether or not the address belongs to an account.
   */
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = forgotEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(normalized)) {
      toast.error("Please enter a valid email address");
      return;
    }
    setForgotSending(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error && !/user not found/i.test(error.message)) throw error;
      setForgotSent(true);
    } catch (err: any) {
      toast.error(err?.message || "Could not send the reset email. Please try again.");
    } finally {
      setForgotSending(false);
    }
  };


  /** Frontend + server-side email validation and duplicate check. */
  const validateEmail = async (
    raw: string,
    opts: { checkDuplicate: boolean },
  ): Promise<string | null> => {
    const normalized = raw.trim().toLowerCase();
    if (!normalized || !EMAIL_RE.test(normalized)) {
      showAlert("Invalid Email Address", "Please enter a valid email address to continue or login.");
      return null;
    }
    try {
      const { data, error } = await supabase.functions.invoke("check-email", {
        body: { email: normalized },
      });
      if (error) throw error;
      if (data?.valid === false && data?.reason !== "error") {
        showAlert("Invalid Email Address", "Please enter a valid email address to continue or login.");
        return null;
      }
      if (data?.reason === "error") throw new Error("check_failed");
      if (opts.checkDuplicate && data?.exists) {
        showAlert(
          "Email Already Exists",
          "Email already exists. Please log in to your existing account.",
        );
        return null;
      }
    } catch (e) {
      // Fail CLOSED: never allow a registration we could not verify, otherwise
      // duplicate accounts slip through whenever the check service hiccups.
      console.warn("Email precheck failed:", e);
      if (opts.checkDuplicate) {
        showAlert(
          "Could Not Verify Email",
          "We could not verify this email address right now. Please try again in a moment.",
        );
        return null;
      }
    }
    return normalized;

  };


  useEffect(() => {
    const checkUserAndRedirect = async (userId: string) => {
      setRedirecting(true);
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user || user.id !== userId) {
        await supabase.auth.signOut({ scope: "local" });
        setRedirecting(false);
        return;

      }

      // Google OAuth guard: signup must not reuse an existing account and
      // login must never silently create a brand new one.
      // The intent travels in the callback URL first (survives storage resets /
      // a different browser context) and falls back to localStorage.
      let googleIntent: string | null = null;
      try {
        const urlIntent = new URLSearchParams(window.location.search).get("g");
        if (urlIntent === "login" || urlIntent === "signup") googleIntent = urlIntent;
      } catch {}
      if (!googleIntent) {
        try { googleIntent = localStorage.getItem("soma_google_intent"); } catch {}
      }
      const isGoogleUser = (user.app_metadata as any)?.provider === "google" ||
        ((user.app_metadata as any)?.providers ?? []).includes("google");
      if (googleIntent && isGoogleUser) {
        try { localStorage.removeItem("soma_google_intent"); } catch {}
        let guard: any = null;
        let guardFailed = false;
        try {
          const { data, error } = await supabase.functions.invoke("google-auth-guard", {
            body: { intent: googleIntent },
          });
          if (error) throw error;
          guard = data;
        } catch (e) {
          console.warn("Google auth guard failed:", e);
          guardFailed = true;
        }

        // Fail CLOSED: an unverifiable Google callback must never be let in.
        if (guardFailed || (guard && guard.allowed === false)) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => {});
          setRedirecting(false);
          setLoading(false);
          if (guardFailed) {
            showAlert(
              "Could Not Verify Google Account",
              "We could not verify this Google account right now. Please try again in a moment.",
            );
          } else {
            showAlert(
              guard.reason === "account_exists" ? "Email Already Exists" : "No Account Found",
              guard.message ||
                (guard.reason === "account_exists"
                  ? "Email already exists. Please log in to your existing account."
                  : "No account found. Please create an account first."),
            );
          }
          return;
        }
      }



      // An account that never confirmed its email is NOT a completed
      // registration: keep it on the login page instead of bouncing it back to
      // a protected page (that bounce is what looked like a "refresh loop").
      if (!user.email_confirmed_at && !(user as any).confirmed_at) {
        const pending = (user.email ?? "").trim().toLowerCase();
        await supabase.auth.signOut({ scope: "local" });
        setRedirecting(false);
        if (pending) {
          setPendingVerificationEmail(pending);
          setUnverifiedEmail(pending);
        } else {
          toast.error("Please verify your email address, then log in.");
        }
        return;
      }

      // Check if user has education_level set, and backfill profile from OAuth metadata
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("education_level, first_name, last_name, avatar_url, email, account_type, country_id, curriculum_id, phone")
        .eq("id", user.id)
        .maybeSingle();

      // Auto-sync Google/OAuth metadata into profile (only fill missing fields)
      try {
        const meta: any = user.user_metadata || {};
        const googleFirst = meta.first_name || meta.given_name || "";
        const googleLast = meta.last_name || meta.family_name || "";
        const googleFull = meta.full_name || meta.name || "";
        const googleAvatar = meta.avatar_url || meta.picture || "";

        let derivedFirst = googleFirst;
        let derivedLast = googleLast;
        if ((!derivedFirst || !derivedLast) && googleFull) {
          const parts = googleFull.trim().split(/\s+/);
          if (!derivedFirst) derivedFirst = parts[0] || "";
          if (!derivedLast && parts.length > 1) derivedLast = parts.slice(1).join(" ");
        }

        const updates: Record<string, any> = {};
        if (!profile?.first_name && derivedFirst) updates.first_name = derivedFirst;
        if (!profile?.last_name && derivedLast) updates.last_name = derivedLast;
        if (!profile?.avatar_url && googleAvatar) updates.avatar_url = googleAvatar;
        if (!profile?.email && user.email) updates.email = user.email;

        // Role chosen before the Google redirect — persist it once.
        let pendingRole: string | null = null;
        let pendingLevel: string | null = null;
        try {
          pendingRole = localStorage.getItem("soma_pending_account_type");
          pendingLevel = localStorage.getItem("soma_pending_education_level");
        } catch {}
        // account_type / education_level are protected by a DB trigger that
        // silently reverts direct client updates — persist them via the RPC.
        const needsRole = !(profile as any)?.account_type && !!pendingRole;
        const needsLevel = !profile?.education_level && !!pendingLevel;
        if (needsRole || needsLevel) {
          const { error: claimError } = await (supabase as any).rpc("claim_signup_identity", {
            _account_type: pendingRole,
            _education_level: pendingLevel,
          });
          if (claimError) console.warn("Signup identity claim failed:", claimError);
        }

        // Country / curriculum chosen before the Google redirect.
        try {
          const pendingCountry = localStorage.getItem("soma_pending_country_id");
          const pendingCurriculum = localStorage.getItem("soma_pending_curriculum_id");
          if (pendingCountry && !(profile as any)?.country_id) updates.country_id = pendingCountry;
          if (pendingCurriculum && !(profile as any)?.curriculum_id) updates.curriculum_id = pendingCurriculum;
          const pendingPhone = localStorage.getItem("soma_pending_phone");
          if (pendingPhone && !(profile as any)?.phone) updates.phone = pendingPhone;
        } catch {}

        if (Object.keys(updates).length > 0) {
          await supabase.from("profiles").update(updates).eq("id", user.id);
        }
        try {
          localStorage.removeItem("soma_pending_account_type");
          localStorage.removeItem("soma_pending_education_level");
          localStorage.removeItem("soma_pending_country_id");
          localStorage.removeItem("soma_pending_curriculum_id");
          localStorage.removeItem("soma_pending_phone");
        } catch {}
        if (needsLevel && pendingLevel) {
          try { localStorage.setItem("soma_education_level", pendingLevel); } catch {}
          wipeLevelScopedCache();
          doRedirect(user.id);
          return;
        }

      } catch (e) {
        console.warn("Profile auto-sync skipped:", e);
      }

      if (error?.code === "PGRST303" || /JWT|expired/i.test(error?.message || "")) {
        await supabase.auth.signOut({ scope: "local" });
        setRedirecting(false);
        return;
      }

      // Education level always comes from registration — never re-asked here.
      if (profile?.education_level) {
        try { localStorage.setItem("soma_education_level", profile.education_level); } catch {}
      }

      doRedirect(user.id, (profile as any)?.account_type ?? null);


    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        void checkUserAndRedirect(session.user.id);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        // Defer Supabase queries outside the auth callback to avoid auth-lock races.
        setTimeout(() => void checkUserAndRedirect(session.user.id), 0);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const doRedirect = async (userId: string, accountType?: string | null) => {
    const redirectPath = getRedirectAfterLogin();
    if (redirectPath) {
      navigate(redirectPath, { replace: true });
      return;
    }

    const roleQuery = supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    const { data: roles } = await Promise.race([
      roleQuery,
      new Promise<{ data: null }>((resolve) => setTimeout(() => resolve({ data: null }), 700)),
    ]);

    const isAdmin = roles?.some((r) => r.role === "admin");
    const isExamBoard = roles?.some((r) => r.role === "exam_board");

    // Resolve account type when the caller did not supply it (e.g. pending-role path)
    let type = accountType ?? null;
    if (type === undefined || type === null) {
      const { data: p } = await supabase
        .from("profiles")
        .select("account_type")
        .eq("id", userId)
        .maybeSingle();
      type = (p as any)?.account_type ?? null;
    }

    if (isAdmin) {
      navigate("/admin-dashboard", { replace: true });
    } else if (isExamBoard) {
      navigate("/exam-board-dashboard", { replace: true });
    } else if (type === "creator") {
      try { sessionStorage.setItem("soma_creator_redirected", "1"); } catch {}
      navigate("/creator", { replace: true });
    } else {
      navigate("/library", { replace: true });
    }
  };


  const handleGoogleSignIn = async (mode: "login" | "signup" = "login") => {
    if (mode === "signup") {
      if (!signupCountryId) {
        showAlert("Country Required", "Please select your country before continuing with Google signup.");
        return;
      }
      if (!signupCurriculumId) {
        showAlert("Curriculum Required", "Please select your curriculum before continuing with Google signup.");
        return;
      }
      const missingRole = !signupRole;
      const missingLevel = !signupLevel;
      if (missingRole && missingLevel) {
        showAlert(
          "Registration Information Required",
          "Please select your role and education level before continuing with Google signup.",
        );
        return;
      }
      if (missingRole) {
        showAlert("Role Required", "Please select your role before continuing with Google signup.");
        return;
      }
      if (missingLevel) {
        showAlert(
          "Education Level Required",
          "Please select your education level before continuing with Google signup.",
        );
        return;
      }
    }
    setLoading(true);
    try {
      if (mode === "signup") {
        try {
          localStorage.setItem("soma_pending_account_type", signupRole);
          localStorage.setItem("soma_pending_education_level", signupLevel);
          if (signupCountryId) localStorage.setItem("soma_pending_country_id", signupCountryId);
          if (signupCurriculumId) localStorage.setItem("soma_pending_curriculum_id", signupCurriculumId);
          if (signupPhone) {
            localStorage.setItem(
              "soma_pending_phone",
              `${selectedCountry?.dial_code ?? ""}${signupPhone}`,
            );
          }
        } catch {}
      }

      try { localStorage.setItem("soma_google_intent", mode); } catch {}

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth?g=${mode}`,
          queryParams: { access_type: "offline", prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch (error: any) {
      toast.error(error.message || "Failed to sign in with Google");
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedLogin = loginEmail.trim().toLowerCase();
    if (!normalizedLogin || !EMAIL_RE.test(normalizedLogin)) {
      showAlert("Invalid Email Address", "Please enter a valid email address to continue or login.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: normalizedLogin,
        password: loginPassword,
      });
      if (error) {
        // Unverified accounts are never allowed in — the server is the source of truth.
        if (/email not confirmed|not confirmed|email_not_confirmed/i.test(error.message)) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => {});
          setPendingVerificationEmail(normalizedLogin);
          setUnverifiedEmail(normalizedLogin);
          return;
        }
        throw error;
      }
      setRedirecting(true);
      toast.success("Logged in successfully!");
    } catch (error: any) {
      toast.error(error.message || "Failed to log in");
    } finally {
      setLoading(false);
    }
  };

  /** Sends a fresh code and moves to the dedicated verification screen. */
  const goToVerification = async (email: string, resend: boolean) => {
    setPendingVerificationEmail(email);
    if (resend) await sendVerificationCode(email);
    setUnverifiedEmail(null);
    navigate(`/verify-email?email=${encodeURIComponent(email)}`);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupCountryId) {
      toast.error("Please select your country");
      return;
    }
    if (!/^\d{6,14}$/.test(signupPhone)) {
      toast.error("Please enter a valid contact number for your country");
      return;
    }
    if (!signupLevel) {
      toast.error("Please select your education level");
      return;
    }
    if (!signupCurriculumId) {
      toast.error("Please select your curriculum");
      return;
    }
    if (!signupRole) {
      toast.error("Please select what you are registering as");
      return;
    }
    setLoading(true);
    try {
      const email = await validateEmail(signupEmail, { checkDuplicate: true });
      if (!email) return;

      const { data, error } = await supabase.auth.signUp({
        email,
        password: signupPassword,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            education_level: signupLevel,
            // Normal roles only — never "school_owner" from this form.
            account_type: signupRole,
          },
          emailRedirectTo: `${window.location.origin}/library`,
        },
      });
      if (error) {
        if (/already registered|already exists|User already/i.test(error.message)) {
          showAlert(
            "Email Already Exists",
            "Email already exists. Please log in to your existing account.",
          );
          return;
        }
        throw error;
      }

      // Supabase obfuscates duplicate signups: it returns a synthetic user with
      // an EMPTY identities array instead of an error. That is the real reason a
      // registered email could "register again" and land on its own dashboard.
      if (data.user && Array.isArray((data.user as any).identities) && (data.user as any).identities.length === 0) {
        if (data.session) await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        showAlert(
          "Email Already Exists",
          "Email already exists. Please log in to your existing account.",
        );
        return;
      }



      if (data.user) {
        // Update profile with education_level + signup role
        await supabase
          .from("profiles")
          .update({
            education_level: signupLevel,
            account_type: signupRole,
            country_id: signupCountryId,
            curriculum_id: signupCurriculumId,
            phone: selectedCountry?.dial_code
              ? `${selectedCountry.dial_code}${signupPhone}`
              : signupPhone,
          } as any)
          .eq("id", data.user.id);
        try { localStorage.setItem("soma_education_level", signupLevel); } catch {}
        wipeLevelScopedCache();
      }

      // The account stays UNVERIFIED until the emailed 6-digit code is entered.
      if (data.session) await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      const sendRes = await sendVerificationCode(email);
      setPendingVerificationEmail(email);
      if (sendRes.ok) {
        toast.success("Account created. We sent a 6-digit verification code to your email.");
      } else {
        toast.error("Account created, but we could not send the verification code. Please resend it.");
      }
      navigate(`/verify-email?email=${encodeURIComponent(email)}`);

    } catch (error: any) {
      toast.error(error.message || "Failed to sign up");
    } finally {
      setLoading(false);
    }
  };






  if (redirecting) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-4 text-center">
          <img src={somaLogo} alt="SOMA" className="mx-auto h-12 w-12 rounded-full border border-border bg-card shadow-sm" />
          <div className="space-y-2">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <p className="text-sm font-medium text-foreground">Opening SOMA…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border p-4 shadow-sm">
        <div className="container mx-auto flex items-center gap-3">
          <Link to="/onboarding">
            <button className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 text-sm">
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          </Link>
          <img src={somaLogo} alt="SOMA" className="h-8 w-8 bg-card rounded-full border border-border shadow-sm" />
          <h1 className="font-bold text-foreground text-xl">SOMA</h1>
        </div>
      </header>

      <main className="container mx-auto p-6 flex items-center justify-center min-h-[calc(100vh-100px)]">
        <Card className="w-full max-w-2xl shadow-elegant">
          <CardHeader className="text-center">
            <img src={somaLogo} alt="SOMA logo" className="mx-auto h-16 w-16 rounded-2xl border border-border bg-card shadow-sm mb-3" />
            <CardTitle>Welcome to SOMA</CardTitle>
            <CardDescription>Login or create an account to continue</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Login</TabsTrigger>
                <TabsTrigger value="signup">Sign Up</TabsTrigger>
              </TabsList>

              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-email">Email</Label>
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="you@example.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="login-password">Password</Label>
                      <button
                        type="button"
                        className="text-xs font-medium text-primary hover:underline"
                        onClick={() => {
                          setForgotEmail(loginEmail);
                          setForgotSent(false);
                          setForgotOpen(true);
                        }}
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <PasswordInput
                      id="login-password"
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                    />
                  </div>

                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Signing in…" : "Login"}
                  </Button>
                  <GoogleAuthButton onClick={() => handleGoogleSignIn("login")} loading={loading} label="Continue with Google" />
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form onSubmit={handleSignup} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="first-name">First Name</Label>
                      <Input
                        id="first-name"
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="last-name">Last Name</Label>
                      <Input
                        id="last-name"
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      placeholder="you@example.com"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      required
                    />
                  </div>

                  {/* 1. Country (first field) */}
                  <div className="space-y-2">
                    <Label htmlFor="signup-country">Country</Label>
                    <Select
                      value={signupCountryId ?? ""}
                      onValueChange={(v) => {
                        setSignupCountryId(v);
                        setSignupLevel("");
                        setSignupCurriculumId(null);
                      }}
                    >
                      <SelectTrigger id="signup-country">
                        <SelectValue placeholder="Select your country" />
                      </SelectTrigger>
                      <SelectContent className="bg-popover z-[60]">
                        {countries.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.flag_emoji ? `${c.flag_emoji} ` : ""}{c.name}{c.dial_code ? ` (${c.dial_code})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Contact number — dialing code follows the selected country */}
                  <div className="space-y-2">
                    <Label htmlFor="signup-phone">Contact Number</Label>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-10 shrink-0 items-center rounded-md border border-input bg-muted px-3 text-sm text-muted-foreground">
                        {selectedCountry?.dial_code || "+—"}
                      </span>
                      <Input
                        id="signup-phone"
                        type="tel"
                        inputMode="numeric"
                        placeholder="700000000"
                        value={signupPhone}
                        onChange={(e) => setSignupPhone(e.target.value.replace(/[^\d]/g, ""))}
                        disabled={!signupCountryId}
                        required
                      />
                    </div>
                    {!signupCountryId && (
                      <p className="text-[11px] text-muted-foreground">Select your country first.</p>
                    )}
                  </div>

                  {/* 2. Education level — configured by SOMA Admin for this country */}
                  <div className="space-y-2">
                    <Label htmlFor="signup-level">Education Level</Label>
                    <Select
                      value={signupLevel}
                      onValueChange={(v) => {
                        setSignupLevel(v as EducationLevel);
                        setSignupCurriculumId(null);
                      }}
                      disabled={!signupCountryId}
                    >
                      <SelectTrigger id="signup-level">
                        <SelectValue placeholder={signupCountryId ? "Select your level" : "Select a country first"} />
                      </SelectTrigger>
                      <SelectContent className="bg-popover z-[60]">
                        {countryLevels.map((level) => (
                          <SelectItem key={level.id} value={level.id}>
                            {level.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* 3. Curriculum — for the selected country + level */}
                  <div className="space-y-2">
                    <CurriculumSelector
                      value={{
                        countryId: signupCountryId,
                        educationLevel: signupLevel || null,
                        curriculumId: signupCurriculumId,
                      }}
                      onChange={(v) => setSignupCurriculumId(v.curriculumId)}
                      showCountry={false}
                      showEducationLevel={false}
                      required
                    />
                  </div>

                  {/* 4. Role */}
                  <div className="space-y-2">
                    <Label htmlFor="signup-role">I am registering as</Label>
                    <Select value={signupRole} onValueChange={(v) => setSignupRole(v as typeof signupRole)}>
                      <SelectTrigger id="signup-role">
                        <SelectValue placeholder="Select your role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="teacher">Teacher</SelectItem>
                        <SelectItem value="learner">Learner / Student</SelectItem>
                        <SelectItem value="creator">Independent Creator</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">
                      Registering a school? Use the Register School button below — normal accounts cannot create schools.
                    </p>
                  </div>



                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password</Label>
                    <PasswordInput
                      id="signup-password"
                      autoComplete="new-password"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      required
                      minLength={6}
                    />
                  </div>


                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Creating account…" : "Sign Up"}
                  </Button>
                  <GoogleAuthButton onClick={() => handleGoogleSignIn("signup")} loading={loading} label="Sign up with Google" />
                </form>
              </TabsContent>
            </Tabs>

            <div className="mt-4 pt-4 border-t border-border space-y-2">
              <p className="text-sm text-muted-foreground text-center">Registering an institution?</p>
              <Link to="/register-school" className="block">
                <Button variant="default" className="w-full gap-2 h-11 text-base font-semibold">
                  <Building2 className="h-4 w-4" />
                  Register School
                </Button>
              </Link>
              <p className="text-[11px] text-muted-foreground text-center">
                Creates a separate school owner account — your personal learner or teacher account stays untouched.
              </p>
            </div>

          </CardContent>
        </Card>
      </main>

      <AlertDialog open={!!alertInfo}>
        <AlertDialogContent onEscapeKeyDown={(e) => e.preventDefault()}>
          <AlertDialogHeader>
            <AlertDialogTitle>{alertInfo?.title}</AlertDialogTitle>
            <AlertDialogDescription>{alertInfo?.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setAlertInfo(null)}>Close</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!unverifiedEmail}>
        <AlertDialogContent onEscapeKeyDown={(e) => e.preventDefault()}>
          <AlertDialogHeader>
            <AlertDialogTitle>Email Verification Required</AlertDialogTitle>
            <AlertDialogDescription>
              Your email address has not been verified yet. Please verify your email before logging in.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => unverifiedEmail && goToVerification(unverifiedEmail, true)}>
              Resend Code
            </Button>
            <AlertDialogAction onClick={() => unverifiedEmail && goToVerification(unverifiedEmail, false)}>
              Verify Email
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{forgotSent ? "Check your email" : "Reset your password"}</DialogTitle>
            <DialogDescription>
              {forgotSent
                ? "If an account exists for that email address, we've sent a secure password reset link. The link expires shortly — check your spam folder if you don't see it."
                : "Enter the email address linked to your SOMA KONNECT account and we'll send you a secure reset link."}
            </DialogDescription>
          </DialogHeader>

          {forgotSent ? (
            <DialogFooter>
              <Button className="w-full" onClick={() => setForgotOpen(false)}>
                Back to Login
              </Button>
            </DialogFooter>
          ) : (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="forgot-email">Email</Label>
                <Input
                  id="forgot-email"
                  type="email"
                  placeholder="you@example.com"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={forgotSending}>
                {forgotSending ? "Sending…" : "Send Reset Link"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

    </div>

  );
};

export default Auth;
