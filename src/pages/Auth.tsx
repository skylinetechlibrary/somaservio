import Seo from "@/components/seo/Seo";
import { useFieldsDraft } from "@/hooks/useFormDraft";
import DraftRecoveryBar from "@/components/forms/DraftRecoveryBar";
import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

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
import { ArrowRight, BookOpen, GraduationCap, LockKeyhole, LogIn, Mail, Phone, User, UserPlus, Users } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

import { Link } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import { getRedirectAfterLogin } from "@/hooks/useRoutepersistence";
import CurriculumSelector from "@/components/curriculum/CurriculumSelector";
import { useCountries, useCurriculumEducationLevels } from "@/hooks/useCurriculum";
import type { EducationLevel } from "@/lib/constants";
import GoogleAuthButton from "@/components/GoogleAuthButton";
import { useFeatureEnabled } from "@/hooks/usePlatformFeatures";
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
  const { enabled: welcomeEnabled } = useFeatureEnabled("auth_welcome");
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
  const [rememberEmail, setRememberEmail] = useState(false);
  const [loginProvider, setLoginProvider] = useState<"email" | "google" | null>(null);
  const [checkingProvider, setCheckingProvider] = useState(false);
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
  const { levels: countryLevels } = useCurriculumEducationLevels(signupCountryId, signupCurriculumId);
  // Normal SOMA signup roles. These never create schools — the separate
  // "Register School" flow is the only path to a school_admin account.
  const [signupRole, setSignupRole] = useState<"teacher" | "learner" | "creator" | "other" | "">("");
  // Terms & Conditions must be accepted before any account can be created.
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "signup">("login");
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

  // Signup draft — passwords are stripped by the draft sanitizer and are
  // never written to storage. Kept in sessionStorage (this tab only).
  const signupDraft = useFieldsDraft(
    "signup",
    {
      signupEmail: [signupEmail, setSignupEmail],
      firstName: [firstName, setFirstName],
      lastName: [lastName, setLastName],
      signupLevel: [signupLevel, setSignupLevel as any],
      signupCountryId: [signupCountryId, setSignupCountryId],
      signupCurriculumId: [signupCurriculumId, setSignupCurriculumId],
      signupPhone: [signupPhone, setSignupPhone],
      signupRole: [signupRole, setSignupRole as any],
    },
    { storage: "session", maxAgeMs: 2 * 60 * 60 * 1000 },
  );

  const showAlert = (title: string, message: string) => setAlertInfo({ title, message });

  useEffect(() => {
    try {
      const remembered = localStorage.getItem("soma_remembered_email");
      if (remembered && !loginEmail) {
        setLoginEmail(remembered);
        setRememberEmail(true);
      }
    } catch {}
  }, []);

  const checkAccountProvider = async (rawEmail: string) => {
    const normalized = rawEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(normalized)) {
      setLoginProvider(null);
      return null;
    }
    setCheckingProvider(true);
    try {
      const { data, error } = await supabase.functions.invoke("check-email", { body: { email: normalized } });
      if (error) throw error;
      const provider = data?.exists && data?.provider === "google" ? "google" : data?.exists ? "email" : null;
      setLoginProvider(provider);
      return provider;
    } catch {
      setLoginProvider(null);
      return null;
    } finally {
      setCheckingProvider(false);
    }
  };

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
      if (data?.valid === false) {
        showAlert("Invalid Email Address", "Please enter a valid email address to continue or login.");
        return null;
      }
      if (opts.checkDuplicate && data?.exists) {
        showAlert(
          "Email Already Exists",
          "This email address is already registered. Please use another email address.",
        );
        return null;
      }
    } catch (e) {
      // Server check unavailable — frontend validation already passed.
      console.warn("Email precheck skipped:", e);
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
      let googleIntent: string | null = null;
      try { googleIntent = localStorage.getItem("soma_google_intent"); } catch {}
      if (googleIntent) {
        try { localStorage.removeItem("soma_google_intent"); } catch {}
        try {
          const { data: guard } = await supabase.functions.invoke("google-auth-guard", {
            body: {
              intent: googleIntent,
              expectedEmail: localStorage.getItem("soma_google_expected_email"),
            },
          });
          if (guard && guard.allowed === false) {
            await supabase.auth.signOut({ scope: "local" }).catch(() => {});
            setRedirecting(false);
            setLoading(false);
            showAlert(
              guard.reason === "account_exists" ? "Email Already Exists" : "No Account Found",
              guard.message ||
                (guard.reason === "account_exists"
                  ? "Email already exists. You can log in using your existing account."
                  : "No account was found with this Google account. Please create an account first."),
            );
            return;
          }
        } catch (e) {
          console.warn("Google auth guard skipped:", e);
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
          localStorage.removeItem("soma_google_expected_email");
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
    if (mode === "login") {
      const normalized = loginEmail.trim().toLowerCase();
      if (!EMAIL_RE.test(normalized)) {
        showAlert("Email Address Required", "Enter your account email first so we can confirm the correct sign-in method.");
        return;
      }
      const provider = await checkAccountProvider(normalized);
      if (provider === "email") {
        showAlert("Use Email and Password", "This account was registered with email and password. Please sign in below.");
        return;
      }
      if (!provider) {
        showAlert("No Account Found", "No SOMA KONNECT account was found for this email. Please create an account first.");
        return;
      }
      try { localStorage.setItem("soma_google_expected_email", normalized); } catch {}
    }
    if (mode === "signup") {
      if (!acceptedTerms) {
        showAlert(
          "Accept the Terms",
          "Please read and accept the SOMA KONNECT Terms and Conditions and Privacy Policy before creating an account.",
        );
        return;
      }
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
          redirectTo: `${window.location.origin}/auth`,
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
      const provider = await checkAccountProvider(normalizedLogin);
      if (provider === "google") {
        showAlert("Continue with Google", "This account was registered with Google. Please continue with Google.");
        return;
      }
      if (!provider) {
        showAlert("No Account Found", "No SOMA KONNECT account was found for this email. Please create an account first.");
        return;
      }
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
      try {
        if (rememberEmail) localStorage.setItem("soma_remembered_email", normalizedLogin);
        else localStorage.removeItem("soma_remembered_email");
      } catch {}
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
    if (!acceptedTerms) {
      toast.error("Please accept the SOMA KONNECT Terms and Conditions to continue");
      return;
    }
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
            "This email address is already registered. Please use another email address.",
          );
          return;
        }
        throw error;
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
      signupDraft.clear();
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

  const heroFeatures = [
    { icon: BookOpen, tone: "bg-primary", title: "Learn Without Limits", text: "Access quality resources, video lessons, courses and live classes." },
    { icon: Users, tone: "bg-accent", title: "Teach. Inspire. Impact.", text: "Empower educators with digital tools and resources to excel." },
    { icon: School, tone: "bg-secondary", title: "Stronger Schools", text: "Manage learners, teachers, resources and performance seamlessly." },
    { icon: ShieldCheck, tone: "bg-[hsl(32_95%_50%)]", title: "Safe. Secure. Reliable.", text: "Your data is protected with enterprise-grade security." },
  ];

  const brandPanel = (
    <div className="relative flex h-full flex-col justify-between overflow-hidden px-6 py-8 text-auth-hero-foreground sm:px-10 lg:py-12" style={{ background: "var(--gradient-auth)" }}>
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-40"
        style={{ background: "radial-gradient(circle, hsl(var(--auth-hero-2)) 0%, transparent 70%)" }}
      />
      <div className="relative space-y-6">
        <div className="flex items-center gap-3">
          <img src={somaLogo} alt="SOMA KONNECT logo" className="h-12 w-12 rounded-full sm:h-16 sm:w-16" />
          <span className="text-2xl font-extrabold tracking-wide sm:text-3xl">
            SOMA <span className="text-auth-hero-muted">KONNECT</span>
          </span>
        </div>

        <div className="space-y-3">
          <h2 className="text-2xl font-extrabold leading-tight sm:text-3xl lg:text-4xl">
            Empowering Education,
            <br />
            Lets <span className="text-[hsl(38_95%_58%)]">Learn</span> .
            <span className="text-[hsl(145_70%_55%)]">Share</span> .
            <span className="text-[hsl(22_92%_58%)]">Earn</span>
            <br />&amp; <span className="text-[hsl(228_90%_72%)]">Grow</span> Together
          </h2>
          <p className="max-w-md text-sm text-auth-hero-muted sm:text-base">
            SOMA KONNECT is your all-in-one digital platform for learning, teaching, collaboration, and school
            management.
          </p>
        </div>

        <ul className="hidden max-w-md space-y-4 lg:block">
          {heroFeatures.map((f) => (
            <li key={f.title} className="flex items-start gap-3">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${f.tone}`}>
                <f.icon className="h-5 w-5 text-primary-foreground" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{f.title}</span>
                <span className="block text-xs text-auth-hero-muted">{f.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative z-10 mt-6 hidden w-fit max-w-[58%] rounded-2xl border border-white/15 bg-white/10 p-4 text-xs backdrop-blur sm:block">
        <p className="font-medium text-auth-hero-muted">
          Trusted by <span className="text-[hsl(228_90%_75%)]">schools</span>,{" "}
          <span className="text-[hsl(145_70%_60%)]">Teachers</span>,{" "}
          <span className="text-[hsl(268_80%_75%)]">learners</span>,{" "}
          <span className="text-[hsl(32_95%_60%)]">creators</span> and{" "}
          <span className="text-[hsl(187_80%_60%)]">Businesses</span>
        </p>
      </div>

      <img
        src={authStudents}
        alt="Students learning with SOMA KONNECT"
        width={1024}
        height={1024}
        loading="lazy"
        className="pointer-events-none absolute -right-6 bottom-0 hidden h-[46%] w-auto object-contain object-bottom opacity-95 sm:block lg:h-[52%]"
      />

    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <Seo noindex title="Sign in or create an account" description="Access your SOMA KONNECT account." path="/auth" />

      <main className={`mx-auto grid min-h-screen w-full max-w-[1500px] grid-cols-1 ${welcomeEnabled ? "lg:grid-cols-2" : ""}`}>
        {/* Brand panel — full column on desktop, compact hero on mobile/tablet */}
        {welcomeEnabled && (
        <div className="relative lg:sticky lg:top-0 lg:h-screen">
          <Link
            to="/onboarding"
            className="absolute left-4 top-4 z-10 inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur transition hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>
          {brandPanel}
        </div>
        )}

        {/* Form panel */}
        <div className="flex items-start justify-center bg-card px-4 py-8 sm:px-8 lg:overflow-y-auto lg:py-12">
          <div className="w-full max-w-xl">
            <div className="mb-6 text-center">
              {!welcomeEnabled && (
                <img
                  src={somaLogo}
                  alt="SOMA KONNECT logo"
                  className="mx-auto mb-3 h-20 w-20 object-contain sm:h-24 sm:w-24"
                />
              )}
              <h1 className="text-xl font-bold text-foreground sm:text-2xl">
                Welcome to <span className="text-primary">SOMA KONNECT</span>
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">Login or create an account to continue</p>
            </div>

            <Tabs value={authTab} onValueChange={(v) => setAuthTab(v as "login" | "signup")} className="w-full">
              <TabsList className="grid h-12 w-full grid-cols-2 rounded-xl bg-muted p-1">
                <TabsTrigger value="login" className="h-10 rounded-lg text-sm font-semibold data-[state=active]:bg-card data-[state=active]:text-primary">
                  Sign In
                </TabsTrigger>
                <TabsTrigger value="signup" className="h-10 rounded-lg text-sm font-semibold data-[state=active]:bg-card data-[state=active]:text-primary">
                  Sign Up
                </TabsTrigger>
              </TabsList>

              <TabsContent value="login" className="mt-6">

                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-email">Email Address</Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="login-email"
                        type="email"
                        className="h-11 pl-10"
                        placeholder="Enter your email address"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        required
                      />
                    </div>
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
                      className="h-11"
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                    />
                  </div>

                  <Button type="submit" className="h-12 w-full gap-2 text-base font-semibold" disabled={loading}>
                    <LogIn className="h-4 w-4" />
                    {loading ? "Signing in…" : "Sign In"}
                  </Button>


                  <GoogleAuthButton onClick={() => handleGoogleSignIn("login")} loading={loading} label="Continue with Google" />

                  <p className="text-center text-sm text-muted-foreground">
                    Don't have an account?{" "}
                    <button type="button" onClick={() => setAuthTab("signup")} className="font-semibold text-primary hover:underline">
                      Sign up
                    </button>
                  </p>
                </form>
              </TabsContent>

              <TabsContent value="signup" className="mt-6">
                <form onSubmit={handleSignup} className="space-y-4">
                  {signupDraft.hasDraft && (
                    <DraftRecoveryBar
                      onRestore={signupDraft.restoreInto}
                      onDiscard={signupDraft.discard}
                      label="Restore the details you started entering? (Your password is never saved.)"
                    />
                  )}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="first-name">First Name</Label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="first-name"
                          type="text"
                          className="h-11 pl-10"
                          placeholder="Enter your first name"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="last-name">Last Name</Label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="last-name"
                          type="text"
                          className="h-11 pl-10"
                          placeholder="Enter your last name"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          required
                        />
                      </div>

                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email Address</Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="signup-email"
                        type="email"
                        className="h-11 pl-10"
                        placeholder="Enter your email address"
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        required
                      />
                    </div>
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
                      <SelectTrigger id="signup-country" className="h-11">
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
                      <span className="inline-flex h-11 shrink-0 items-center gap-1 rounded-md border border-input bg-muted px-3 text-sm font-medium text-foreground">
                        {selectedCountry?.flag_emoji ? <span>{selectedCountry.flag_emoji}</span> : null}
                        {selectedCountry?.dial_code || "+—"}
                      </span>
                      <Input
                        id="signup-phone"
                        type="tel"
                        className="h-11"
                        inputMode="numeric"
                        placeholder="700 000000"
                        value={signupPhone}
                        onChange={(e) => setSignupPhone(e.target.value.replace(/[^\d]/g, ""))}
                        disabled={!signupCountryId}
                        required
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {signupCountryId ? "We'll use this to keep you updated" : "Select your country first."}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {/* 2. Curriculum — configured by SOMA Admin for this country */}
                    <div className="space-y-2">
                      <CurriculumSelector
                        value={{
                          countryId: signupCountryId,
                          educationLevel: signupLevel || null,
                          curriculumId: signupCurriculumId,
                        }}
                        onChange={(v) => {
                          setSignupCurriculumId(v.curriculumId);
                          if (v.curriculumId !== signupCurriculumId) setSignupLevel("");
                        }}
                        showCountry={false}
                        showEducationLevel={false}
                        required
                      />
                    </div>

                    {/* 3. Education level — offered by the selected curriculum */}
                    <div className="space-y-2">
                      <Label htmlFor="signup-level">
                        Education Level <span className="text-destructive">*</span>
                      </Label>
                      <Select
                        value={signupLevel}
                        onValueChange={(v) => setSignupLevel(v as EducationLevel)}
                        disabled={!signupCurriculumId}
                      >
                        <SelectTrigger id="signup-level" className="h-11 pl-10">
                          <GraduationCap className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <SelectValue placeholder={signupCurriculumId ? "Select education level" : "Select a curriculum first"} />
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
                  </div>



                  {/* 4. Role */}
                  <div className="space-y-2">
                    <Label htmlFor="signup-role">I am registering as</Label>
                    <Select value={signupRole} onValueChange={(v) => setSignupRole(v as typeof signupRole)}>
                      <SelectTrigger id="signup-role" className="h-11 pl-10">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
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
                      className="h-11"
                      placeholder="Create a strong password"
                      autoComplete="new-password"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      required
                      minLength={6}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Use at least 8 characters with letters, numbers and symbols
                    </p>
                  </div>



                  {/* Terms acceptance — required before an account can be created */}
                  <label className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground cursor-pointer">
                    <Checkbox
                      id="accept-terms"
                      checked={acceptedTerms}
                      onCheckedChange={(v) => setAcceptedTerms(!!v)}
                      className="mt-0.5"
                    />
                    <span>
                      I have read and accept the SOMA KONNECT{" "}
                      <Link to="/terms" target="_blank" className="font-semibold text-primary hover:underline">
                        Terms and Conditions
                      </Link>{" "}
                      and{" "}
                      <Link to="/privacy" target="_blank" className="font-semibold text-primary hover:underline">
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>

                  <Button type="submit" className="h-12 w-full gap-2 text-base font-semibold" disabled={loading || !acceptedTerms}>
                    <UserPlus className="h-4 w-4" />
                    {loading ? "Creating account…" : "Create Account"}
                  </Button>


                  <GoogleAuthButton onClick={() => handleGoogleSignIn("signup")} loading={loading} label="Sign up with Google" />

                  <p className="text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <button type="button" onClick={() => setAuthTab("login")} className="font-semibold text-primary hover:underline">
                      Sign in
                    </button>
                  </p>
                </form>
              </TabsContent>
            </Tabs>

            <div className="mt-5 space-y-2 border-t border-border pt-5">
              <p className="text-center text-sm text-muted-foreground">Registering an institution?</p>
              <Link to="/register-school" className="block">
                <Button variant="outline" className="h-11 w-full gap-2 text-base font-semibold">
                  <Building2 className="h-4 w-4" />
                  Register School
                </Button>
              </Link>
              <p className="text-center text-[11px] text-muted-foreground">
                Creates a separate school owner account — your personal learner or teacher account stays untouched.
              </p>
            </div>

            <p className="mt-5 text-center text-[11px] text-muted-foreground">
              By continuing you agree to the SOMA KONNECT{" "}
              <Link to="/terms" className="font-medium text-primary hover:underline">Terms of Service</Link> and{" "}
              <Link to="/privacy" className="font-medium text-primary hover:underline">Privacy Policy</Link>.
            </p>
          </div>
        </div>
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
