import Seo from "@/components/seo/Seo";
import "flag-icons/css/flag-icons.min.css";
import { useFieldsDraft } from "@/hooks/useFormDraft";
import DraftRecoveryBar from "@/components/forms/DraftRecoveryBar";
import { useState, useEffect, useRef } from "react";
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
import { ArrowRight, GraduationCap, Mail, User } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

import { Link } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import { getRedirectAfterLogin } from "@/hooks/useRoutepersistence";
import CurriculumSelector from "@/components/curriculum/CurriculumSelector";
import { useCountries, useCurriculumEducationLevels } from "@/hooks/useCurriculum";
import type { EducationLevel } from "@/lib/constants";
import GoogleAuthButton from "@/components/GoogleAuthButton";
import { sendVerificationCode, setPendingVerificationEmail } from "@/lib/email-verification";
import { AFRICA_COUNTRIES } from "@/lib/africa-countries";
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

const getFlagCode = (flag: string | null) => {
  if (!flag) return null;
  const code = Array.from(flag)
    .map((character) => character.codePointAt(0))
    .filter((point): point is number => point !== undefined && point >= 0x1f1e6 && point <= 0x1f1ff)
    .map((point) => String.fromCharCode(point - 0x1f1e6 + 97))
    .join("");
  return code.length === 2 ? code : null;
};

const PENDING_GOOGLE_KEYS = [
  "soma_pending_account_type",
  "soma_pending_education_level",
  "soma_pending_country_id",
  "soma_pending_curriculum_id",
  "soma_pending_phone",
  "soma_google_intent",
];
const clearPendingGoogleSignup = () => {
  try { PENDING_GOOGLE_KEYS.forEach((k) => localStorage.removeItem(k)); } catch {}
};

const getCountryFlagCode = (country: { name: string; flag_emoji: string | null }) =>
  getFlagCode(country.flag_emoji)
  ?? AFRICA_COUNTRIES.find((item) => item.name.toLowerCase() === country.name.toLowerCase())?.code.toLowerCase()
  ?? null;

const MicrosoftIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" d="M3 3h8v8H3V3Zm10 0h8v8h-8V3ZM3 13h8v8H3v-8Zm10 0h8v8h-8v-8Z" />
  </svg>
);

const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" d="M14 8.5V7c0-.7.5-1 1.2-1H17V3.1c-.8-.1-1.8-.1-2.6-.1C11.8 3 10 4.6 10 7.4v1.1H7V12h3v9h4v-9h2.8l.5-3.5H14Z" />
  </svg>
);

const AppleIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" d="M16.8 12.7c0-2.5 2.1-3.7 2.2-3.8a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.2 1-4 1-1 0-2.4-1-3.8-1-2 0-3.9 1.2-4.9 3-2.1 3.6-.5 9 1.5 11.9 1 1.4 2.1 3 3.6 2.9 1.4-.1 2-1 3.7-1s2.2 1 3.7 1c1.6 0 2.6-1.4 3.5-2.8 1.1-1.6 1.6-3.2 1.6-3.3-.1 0-3.3-1.3-3.3-4.9ZM14.1 5.2A4.4 4.4 0 0 0 15.2 2a4.5 4.5 0 0 0-3 1.5 4.1 4.1 0 0 0-1.1 3.1c1.1.1 2.2-.5 3-1.4Z" />
  </svg>
);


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
  const [searchParams, setSearchParams] = useSearchParams();
  // Email may be prefilled (e.g. after invitation signup). The password never is.
  const [loginEmail, setLoginEmail] = useState(searchParams.get("email")?.trim().toLowerCase() ?? "");
  const [loginPassword, setLoginPassword] = useState("");
  const [rememberEmail, setRememberEmail] = useState(false);
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [signupLevel, setSignupLevel] = useState<EducationLevel | "">("");
  const [signupCountryId, setSignupCountryId] = useState<string | null>(null);
  const [signupCurriculumId, setSignupCurriculumId] = useState<string | null>(null);
  const [signupPhone, setSignupPhone] = useState("");
  const [emailTakenError, setEmailTakenError] = useState("");
  const [phoneTakenError, setPhoneTakenError] = useState("");
  const [loginEmailError, setLoginEmailError] = useState("");
  const { countries } = useCountries();
  const selectedCountry = countries.find((c) => c.id === signupCountryId) ?? null;
  const { levels: countryLevels } = useCurriculumEducationLevels(signupCountryId, signupCurriculumId);
  // Normal SOMA signup roles. These never create schools — the separate
  // "Register School" flow is the only path to a school_admin account.
  const [signupRole, setSignupRole] = useState<"teacher" | "learner" | "creator" | "other" | "">("");
  // Terms & Conditions must be accepted before any account can be created.
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "signup">(
    searchParams.get("tab") === "signup" ? "signup" : "login",
  );
  const [redirecting, setRedirecting] = useState(false);
  // Set by a fresh sign-in; the success message waits until the session,
  // account and profile have actually loaded.
  const pendingLoginNoticeRef = useRef(false);
  const switchAuthTab = (tab: "login" | "signup") => {
    setAuthTab(tab);
    const next = new URLSearchParams(searchParams);
    if (tab === "signup") next.set("tab", "signup");
    else next.delete("tab");
    setSearchParams(next, { replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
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

  const [googleSetupOpen, setGoogleSetupOpen] = useState(false);

  // Google cancelled / failed: the provider redirects back with an error and
  // no session. Drop the stored selections so nothing stale is applied later.
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const hs = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const err = qs.get("error") || hs.get("error");
    if (!err) return;
    const desc = qs.get("error_description") || hs.get("error_description") || "";
    clearPendingGoogleSignup();
    showAlert(
      err === "access_denied" ? "Google sign-in cancelled" : "Google sign-in failed",
      err === "access_denied"
        ? "No account was created. You can try again whenever you're ready."
        : `Google sign-in could not be completed${desc ? `: ${desc.replace(/\+/g, " ")}` : ""}. No account was created. Please try again.`,
    );
    setSearchParams({ tab: 'signup' }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Show why the user was signed out (set by SessionExpiryWatcher).
  useEffect(() => {
    try {
      const msg = sessionStorage.getItem("soma_session_expired");
      if (msg) { sessionStorage.removeItem("soma_session_expired"); showAlert("Session expired", msg); }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      const remembered = localStorage.getItem("soma_remembered_email");
      if (remembered && !loginEmail) {
        setLoginEmail(remembered);
        setRememberEmail(true);
      }
    } catch {}
  }, []);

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
    // Duplicate addresses are detected by the sign-up call itself; there is
    // no public lookup of registered addresses.
    void opts;
    return normalized;
  };


  useEffect(() => {
    const checkUserAndRedirect = async (userId: string) => {
      setRedirecting(true);
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user || user.id !== userId) {
        console.warn("[auth] Signed-in session could not be confirmed:", userError?.status ?? "no user");
        await supabase.auth.signOut({ scope: "local" });
        setRedirecting(false);
        if (pendingLoginNoticeRef.current) {
          pendingLoginNoticeRef.current = false;
          toast.error(
            "Your password was accepted, but your session could not be started. Check that your device's date and time are correct, then try again.",
          );
        }
        return;

      }

      // Google OAuth guard: signup must not reuse an existing account and
      // login must never silently create a brand new one.
      let googleIntent: string | null = null;
      try { googleIntent = localStorage.getItem("soma_google_intent"); } catch {}
      if (googleIntent) {
        pendingLoginNoticeRef.current = true;
        try { localStorage.removeItem("soma_google_intent"); } catch {}
        try {
          const { data: guard } = await supabase.functions.invoke("google-auth-guard", {
            body: { intent: googleIntent },
          });
          if (guard && guard.allowed === false) {
            clearPendingGoogleSignup();
            await supabase.auth.signOut({ scope: "local" }).catch(() => {});
            setRedirecting(false);
            setLoading(false);
            // Send the user to the form that matches their account status.
            if (guard.reason === "account_exists") setAuthTab("login");
            else if (guard.reason === "account_not_found") setAuthTab("signup");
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
        .select("education_level, first_name, last_name, avatar_url, email, account_type, country_id, curriculum_id")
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
          if (pendingPhone) {
            // Phone numbers are private: read our own through the owner-only RPC.
            const { data: existingPhone } = await supabase.rpc("get_my_profile_phone");
            if (!existingPhone) updates.phone = pendingPhone;
          }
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
        console.warn("[auth] Profile load rejected the session:", error?.code);
        await supabase.auth.signOut({ scope: "local" });
        setRedirecting(false);
        if (pendingLoginNoticeRef.current) {
          pendingLoginNoticeRef.current = false;
          toast.error("You were signed in, but your session expired while loading your account. Please try again.");
        }
        return;
      }
      if (error || !profile) {
        // Never pretend the login finished when the account could not be loaded.
        console.warn("[auth] Profile could not be loaded after sign-in:", error?.code ?? "no profile row");
        await supabase.auth.signOut({ scope: "local" });
        setRedirecting(false);
        pendingLoginNoticeRef.current = false;
        toast.error("You were signed in, but your account details could not be loaded. Please try again in a moment.");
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
    const announceLogin = () => {
      if (!pendingLoginNoticeRef.current) return;
      pendingLoginNoticeRef.current = false;
      toast.success("Logged in successfully!");
    };
    const redirectPath = getRedirectAfterLogin();
    if (redirectPath) {
      announceLogin();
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

    announceLogin();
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
    // Clear any stale value from earlier versions; Google login is not
    // pre-blocked — the callback guard prevents creating new accounts on login.
    try { localStorage.removeItem("soma_google_expected_email"); } catch {}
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
      clearPendingGoogleSignup();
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
      // Always attempt password sign-in; the provider lookup is only used
      // afterwards to give helpful guidance, never to block real accounts.
      pendingLoginNoticeRef.current = true;
      const { error } = await supabase.auth.signInWithPassword({
        email: normalizedLogin,
        password: loginPassword,
      });
      if (error) pendingLoginNoticeRef.current = false;
      if (error && /invalid login credentials/i.test(error.message)) {
        // Whether an address is registered (or with which provider) is never
        // looked up, so give the same guidance for every failed sign-in.
        showAlert(
          "Incorrect email or password",
          "Check your email and password and try again. If you registered with Google and have never set a password, use Forgot password to set one by email, or use Continue with Google.",
        );
        return;
      }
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
    {
      const { data: avail } = await (supabase as any).rpc("check_signup_availability", { p_email: signupEmail.trim().toLowerCase(), p_phone: fullSignupPhone });
      if (avail?.email_taken) { setEmailTakenError("This email is already registered. Please sign in or use another email."); return; }
      if (avail?.phone_taken) { setPhoneTakenError("This phone number is already registered to another account."); return; }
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

      // An existing address returns a placeholder user with no identities.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        showAlert(
          "Email Already Exists",
          "This email address is already registered. Please use another email address.",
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
      signupDraft.clear();
      navigate(`/verify-email?email=${encodeURIComponent(email)}`);

    } catch (error: any) {
      toast.error(error.message || "Failed to sign up");
    } finally {
      setLoading(false);
    }
  };






  // Live checks: tell people straight away when an email or phone is already used.
  const fullSignupPhone = selectedCountry?.dial_code ? `${selectedCountry.dial_code}${signupPhone}` : signupPhone;
  useEffect(() => {
    const email = signupEmail.trim().toLowerCase();
    setEmailTakenError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    const t = setTimeout(async () => {
      const { data } = await (supabase as any).rpc("check_signup_availability", { p_email: email, p_phone: null });
      if (data?.email_taken) setEmailTakenError("This email is already registered. Please sign in or use another email.");
    }, 500);
    return () => clearTimeout(t);
  }, [signupEmail]);
  useEffect(() => {
    setPhoneTakenError("");
    if (signupPhone.length < 7) return;
    const t = setTimeout(async () => {
      const { data } = await (supabase as any).rpc("check_signup_availability", { p_email: null, p_phone: fullSignupPhone });
      if (data?.phone_taken) setPhoneTakenError("This phone number is already registered to another account.");
    }, 500);
    return () => clearTimeout(t);
  }, [fullSignupPhone, signupPhone.length]);
  useEffect(() => {
    const email = loginEmail.trim().toLowerCase();
    setLoginEmailError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    const t = setTimeout(async () => {
      const { data } = await (supabase as any).rpc("check_signup_availability", { p_email: email, p_phone: null });
      if (data && data.email_taken === false) setLoginEmailError("No account uses this email. Check it or create an account.");
    }, 600);
    return () => clearTimeout(t);
  }, [loginEmail]);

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
    <div className="min-h-screen bg-auth-page" style={{ background: "var(--gradient-auth-page)" }}>
      <Seo noindex title="Sign in or create an account" description="Access your SOMA KONNECT account." path="/auth" />
      <main className="mx-auto flex min-h-screen w-full items-start justify-center px-3 py-4 sm:px-6 sm:py-8">
        <section className="w-full max-w-lg rounded-2xl border border-auth-line bg-card px-4 py-5 shadow-auth sm:px-8 sm:py-7">
            <div className="mb-4 text-center">
              <img src={somaLogo} alt="SOMA KONNECT logo" className="mx-auto mb-1.5 h-10 w-10 object-contain sm:h-12 sm:w-12" />
              <h1 className="text-xl font-bold text-foreground sm:text-2xl">
                Welcome to <span className="text-primary">SOMA KONNECT</span>
              </h1>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                {authTab === "login" ? "Sign in to your account to continue" : "Create your account to continue"}
              </p>
            </div>

            <Tabs value={authTab} onValueChange={(v) => switchAuthTab(v as "login" | "signup")} className="w-full">
              {/* Only the current mode and Register School appear at the top;
                  switching between Sign In and Sign Up happens via the footer link. */}
              <TabsList className="mx-auto grid h-11 w-full max-w-xs grid-cols-2 rounded-xl border border-auth-line bg-muted p-0">
                <TabsTrigger value={authTab} className="auth-tab h-10 rounded-l-xl rounded-r-none text-sm font-semibold data-[state=active]:shadow-sm">
                  {authTab === "login" ? "Sign In" : "Sign Up"}
                </TabsTrigger>
                <button
                  type="button"
                  onClick={() => navigate("/register-school")}
                  className="auth-tab inline-flex h-10 items-center justify-center rounded-l-none rounded-r-xl text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Register School
                </button>
              </TabsList>

              <TabsContent value="login" className="mt-5">
                <form onSubmit={handleLogin} className="space-y-4">
                  <p className="text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground">Quick sign in with</p>
                  <div className="flex justify-center">
                    <GoogleAuthButton
                      onClick={() => handleGoogleSignIn("login")}
                      loading={loading}
                      label="Google"
                      showDivider={false}
                      className="h-10 w-full max-w-xs gap-3 rounded-lg border-auth-line"
                    />
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" /><span>or sign in with email</span><span className="h-px flex-1 bg-border" /></div>
                  <div className="space-y-2">
                    <Label htmlFor="login-email">Email Address <span className="text-destructive">*</span></Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="login-email"
                        type="email"
                        className="h-11 rounded-xl border-auth-line bg-auth-field pl-10"
                        placeholder="Enter your email address"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        required
                        aria-invalid={!!loginEmailError}
                      />
                    </div>
                    {loginEmailError && <p role="alert" className="text-xs font-medium text-destructive">{loginEmailError}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="login-password">Password <span className="text-destructive">*</span></Label>
                    <PasswordInput
                      id="login-password"
                      className="h-11 rounded-xl border-auth-line bg-auth-field"
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <label className="flex cursor-pointer items-center gap-2"><Checkbox checked={rememberEmail} onCheckedChange={(value) => setRememberEmail(Boolean(value))} />Remember me</label>
                    <Button type="button" variant="link" className="h-auto p-0" onClick={() => { setForgotEmail(loginEmail); setForgotSent(false); setForgotOpen(true); }}>Forgot password?</Button>
                  </div>
                  <Button type="submit" className="mx-auto flex h-11 w-full max-w-xs items-center justify-center gap-2 rounded-xl text-sm font-semibold" disabled={loading}>
                    {loading ? "Signing in…" : "Sign In"}<ArrowRight className="h-4 w-4" />
                  </Button>
                  <p className="text-center text-sm text-muted-foreground">
                    Don't have an account?{" "}
                    <button type="button" onClick={() => switchAuthTab("signup")} className="font-semibold text-primary hover:underline">
                      Sign Up
                    </button>
                  </p>
                </form>
              </TabsContent>

              <TabsContent value="signup" className="mt-5">
                <form onSubmit={handleSignup} className="space-y-4">
                  <p className="text-center text-sm font-semibold text-muted-foreground">Sign up with</p>
                  <div className="mx-auto grid w-full max-w-xs grid-cols-4 gap-2" aria-label="Sign up providers">
                    <GoogleAuthButton
                      onClick={() => setGoogleSetupOpen(true)}
                      loading={loading}
                      label=""
                      showDivider={false}
                      className="h-10 w-full rounded-lg border-auth-line px-0"
                    />
                    <Button type="button" variant="outline" className="h-10 w-full rounded-lg border-auth-line px-0 text-muted-foreground" disabled title="Microsoft sign-up is not available" aria-label="Microsoft sign-up is not available">
                      <MicrosoftIcon />
                    </Button>
                    <Button type="button" variant="outline" className="h-10 w-full rounded-lg border-auth-line px-0 text-muted-foreground" disabled title="Facebook sign-up is not available" aria-label="Facebook sign-up is not available">
                      <FacebookIcon />
                    </Button>
                    <Button type="button" variant="outline" className="h-10 w-full rounded-lg border-auth-line px-0 text-muted-foreground" disabled title="Apple sign-up is not available" aria-label="Apple sign-up is not available">
                      <AppleIcon />
                    </Button>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-semibold text-muted-foreground"><span className="h-px flex-1 bg-border" /><span>OR</span><span className="h-px flex-1 bg-border" /></div>
                  <h2 className="text-sm font-semibold">Sign up with email</h2>
                  {signupDraft.hasDraft && (
                    <DraftRecoveryBar
                      onRestore={signupDraft.restoreInto}
                      onDiscard={signupDraft.discard}
                      label="Restore the details you started entering? (Your password is never saved.)"
                    />
                  )}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="first-name">First Name <span className="text-destructive">*</span></Label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="first-name"
                          type="text"
                          className="h-11 rounded-xl border-auth-line bg-auth-field pl-10"
                          placeholder="Enter your first name"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="last-name">Last Name <span className="text-destructive">*</span></Label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="last-name"
                          type="text"
                          className="h-11 rounded-xl border-auth-line bg-auth-field pl-10"
                          placeholder="Enter your last name"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          required
                        />
                      </div>

                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email Address <span className="text-destructive">*</span></Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="signup-email"
                        type="email"
                        className="h-11 rounded-xl border-auth-line bg-auth-field pl-10"
                        placeholder="Enter your email address"
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        required
                        aria-invalid={!!emailTakenError}
                      />
                    </div>
                    {emailTakenError && <p role="alert" className="text-xs font-medium text-destructive">{emailTakenError}</p>}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="signup-country">Country &amp; Contact Number <span className="text-destructive">*</span></Label>
                    <div className="flex items-center rounded-xl border border-auth-line bg-auth-field">
                      <Select
                        value={signupCountryId ?? ""}
                        onValueChange={(v) => {
                          setSignupCountryId(v);
                          setSignupLevel("");
                          setSignupCurriculumId(null);
                        }}
                      >
                        <SelectTrigger id="signup-country" className="relative h-11 w-[42%] shrink-0 rounded-l-xl rounded-r-none border-0 border-r border-auth-line bg-transparent px-2 shadow-none focus:ring-0">
                          {selectedCountry ? (
                            <span className="flex min-w-0 items-center gap-1.5">
                              {getCountryFlagCode(selectedCountry) && <span className={`fi fi-${getCountryFlagCode(selectedCountry)} shrink-0`} aria-hidden="true" />}
                              <span className="truncate">{selectedCountry.name}</span>
                            </span>
                          ) : (
                            <SelectValue placeholder="Country" />
                          )}
                        </SelectTrigger>
                        <SelectContent className="z-[60] bg-popover">
                          {countries.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {getCountryFlagCode(c) && <span className={`fi fi-${getCountryFlagCode(c)} mr-1`} aria-hidden="true" />}{c.name}{c.dial_code ? ` (${c.dial_code})` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {signupCountryId && selectedCountry?.dial_code && (
                        <span className="whitespace-nowrap px-2 text-xs font-semibold text-muted-foreground">{selectedCountry.dial_code}</span>
                      )}
                      <Input
                        id="signup-phone"
                        type="tel"
                        className="h-11 border-0 bg-transparent shadow-none focus-visible:ring-0"
                        inputMode="numeric"
                        placeholder="Phone number"
                        value={signupPhone}
                        onChange={(e) => setSignupPhone(e.target.value.replace(/[^\d]/g, ""))}
                        disabled={!signupCountryId}
                        required
                        aria-invalid={!!phoneTakenError}
                      />
                    </div>
                    {phoneTakenError && <p role="alert" className="text-xs font-medium text-destructive">{phoneTakenError}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-role">I am registering as <span className="text-destructive">*</span></Label>
                    <Select value={signupRole} onValueChange={(v) => v === "register_school" ? navigate("/register-school") : setSignupRole(v as typeof signupRole)}>
                      <SelectTrigger id="signup-role" className="relative h-11 rounded-xl border-auth-line bg-auth-field pl-10">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <SelectValue placeholder="Select your role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="teacher">Teacher</SelectItem>
                        <SelectItem value="learner">Learner / Student</SelectItem>
                        <SelectItem value="creator">Independent Creator</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                        <SelectItem value="register_school">Register School</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {/* 2. Curriculum — configured by SOMA Admin for this country */}
                    <div className="space-y-2 [&_button]:h-11 [&_button]:rounded-xl [&_button]:border-auth-line [&_button]:bg-auth-field">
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
                         <SelectTrigger id="signup-level" className="relative h-11 rounded-xl border-auth-line bg-auth-field pl-10">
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



                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password <span className="text-destructive">*</span></Label>
                    <PasswordInput
                      id="signup-password"
                      className="h-11 rounded-xl border-auth-line bg-auth-field"
                      placeholder="Create a strong password"
                      autoComplete="new-password"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      required
                      minLength={8}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Use at least 8 characters with letters, numbers and symbols
                    </p>
                  </div>



                  {/* Terms acceptance — required before an account can be created */}
                   <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-auth-soft p-2.5 text-xs leading-relaxed text-muted-foreground">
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

                  <Button type="submit" className="h-11 w-full gap-2 rounded-xl text-sm font-semibold" disabled={loading || !acceptedTerms}>
                    {loading ? "Creating account…" : "Create Account"}<ArrowRight className="h-4 w-4" />
                  </Button>
                  <p className="text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <button type="button" onClick={() => switchAuthTab("login")} className="font-semibold text-primary hover:underline">
                      Login
                    </button>
                  </p>
                </form>
              </TabsContent>
            </Tabs>
        </section>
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

      <Dialog open={googleSetupOpen} onOpenChange={(o) => !loading && setGoogleSetupOpen(o)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sign up with Google</DialogTitle>
            <DialogDescription>Choose these details first. They'll be saved to your new account.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="g-country">Country <span className="text-destructive">*</span></Label>
              <Select value={signupCountryId ?? ""} onValueChange={(v) => { setSignupCountryId(v); setSignupLevel(""); setSignupCurriculumId(null); }}>
                <SelectTrigger id="g-country" className="h-11 rounded-xl"><SelectValue placeholder="Select your country" /></SelectTrigger>
                <SelectContent className="z-[60] bg-popover">
                  {countries.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {getCountryFlagCode(c) && <span className={`fi fi-${getCountryFlagCode(c)} mr-1`} aria-hidden="true" />}{c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="g-role">Role <span className="text-destructive">*</span></Label>
              <Select value={signupRole} onValueChange={(v) => v === "register_school" ? navigate("/register-school") : setSignupRole(v as typeof signupRole)}>
                <SelectTrigger id="g-role" className="h-11 rounded-xl"><SelectValue placeholder="Select your role" /></SelectTrigger>
                <SelectContent className="z-[60] bg-popover">
                  <SelectItem value="teacher">Teacher</SelectItem>
                  <SelectItem value="learner">Learner / Student</SelectItem>
                  <SelectItem value="creator">Independent Creator</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                  <SelectItem value="register_school">Register School</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 [&_button]:h-11 [&_button]:rounded-xl">
              <CurriculumSelector
                value={{ countryId: signupCountryId, educationLevel: signupLevel || null, curriculumId: signupCurriculumId }}
                onChange={(v) => { setSignupCurriculumId(v.curriculumId); if (v.curriculumId !== signupCurriculumId) setSignupLevel(""); }}
                showCountry={false}
                showEducationLevel={false}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="g-level">Education Level <span className="text-destructive">*</span></Label>
              <Select value={signupLevel} onValueChange={(v) => setSignupLevel(v as EducationLevel)} disabled={!signupCurriculumId}>
                <SelectTrigger id="g-level" className="h-11 rounded-xl"><SelectValue placeholder={signupCurriculumId ? "Select education level" : "Select a curriculum first"} /></SelectTrigger>
                <SelectContent className="z-[60] bg-popover">
                  {countryLevels.map((level) => (<SelectItem key={level.id} value={level.id}>{level.name}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-auth-soft p-2.5 text-xs leading-relaxed text-muted-foreground">
              <Checkbox checked={acceptedTerms} onCheckedChange={(v) => setAcceptedTerms(!!v)} className="mt-0.5" />
              <span>I accept the SOMA KONNECT <Link to="/terms" target="_blank" className="font-semibold text-primary hover:underline">Terms and Conditions</Link> and <Link to="/privacy" target="_blank" className="font-semibold text-primary hover:underline">Privacy Policy</Link>.</span>
            </label>
          </div>
          <DialogFooter>
            <Button
              className="h-11 w-full rounded-xl"
              disabled={loading || !signupCountryId || !signupRole || !signupCurriculumId || !signupLevel || !acceptedTerms}
              onClick={() => handleGoogleSignIn("signup")}
            >
              {loading ? "Opening Google…" : "Continue with Google"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
