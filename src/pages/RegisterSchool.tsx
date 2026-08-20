import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { ArrowLeft, Building2, CheckCircle2, Loader2 } from "lucide-react";
import somaLogo from "@/assets/soma-logo-new.png";
import GoogleAuthButton from "@/components/GoogleAuthButton";
import AddSchoolForm from "@/components/schools/AddSchoolForm";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";


/**
 * Two-step School Registration flow:
 *  Step 1 – Create Account (email/password OR Google)
 *  Step 2 – Add School (existing AddSchoolForm) → saved as Pending Approval
 *
 * Personal account creation is separated from school submission so we
 * preserve the platform architecture: the user still gets a normal
 * profile they can use to browse, but any content uploads stay disabled
 * (via useSchoolOwnerStatus) until at least one owned school is approved.
 */
const RegisterSchool = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submittedSchool, setSubmittedSchool] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [alertInfo, setAlertInfo] = useState<{ title: string; message: string } | null>(null);


  // If the user is already authenticated (e.g. returning from Google
  // OAuth or already signed in), jump straight to Step 2.
  useEffect(() => {
    let active = true;

    // Flags the signed-in account as a school-owner account (role = school_admin).
    // Needed for the Google pathway where signup metadata can't be supplied.
    const enterStepTwo = async () => {
      // Google signup must never reuse an account that already exists.
      let googleIntent: string | null = null;
      try {
        const urlIntent = new URLSearchParams(window.location.search).get("g");
        if (urlIntent === "signup" || urlIntent === "login") googleIntent = urlIntent;
      } catch {}
      if (!googleIntent) {
        try { googleIntent = localStorage.getItem("soma_google_intent"); } catch {}
      }
      if (googleIntent) {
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

        // Fail CLOSED — never continue a registration we could not verify.
        if (guardFailed || (guard && guard.allowed === false)) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => {});
          setLoading(false);
          setAlertInfo(
            guardFailed
              ? {
                  title: "Could Not Verify Google Account",
                  message:
                    "We could not verify this Google account right now. Please try again in a moment.",
                }
              : {
                  title: guard.reason === "account_exists" ? "Email Already Exists" : "No Account Found",
                  message:
                    guard.message ||
                    "Email already exists. Please log in to your existing account.",
                },
          );
          return;
        }
      }

      try {
        await supabase.rpc("claim_school_admin_role" as any);
        try { localStorage.removeItem("soma_pending_school_owner"); } catch {}
      } catch (e) {
        console.warn("Could not claim school owner role:", e);
      }
      if (active) setStep((prev) => (prev === 3 ? 3 : 2));
    };


    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      if (session?.user) void enterStepTwo();
      setCheckingSession(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session?.user) setTimeout(() => void enterStepTwo(), 0);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);


  const handleGoogleSignUp = async () => {
    setLoading(true);
    try {
      try {
        localStorage.setItem("soma_pending_school_owner", "1");
        localStorage.setItem("soma_google_intent", "signup");
      } catch {}
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/register-school?g=signup`,
          queryParams: { access_type: "offline", prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch (err: any) {
      toast.error(err.message || "Failed to continue with Google");
      setLoading(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@,]+\.[a-zA-Z]{2,}$/.test(normalizedEmail)) {
      setAlertInfo({
        title: "Invalid Email Address",
        message: "Please enter a valid email address to continue or login.",
      });
      return;
    }
    setLoading(true);
    try {
      try {
        const { data: check, error: checkError } = await supabase.functions.invoke("check-email", {
          body: { email: normalizedEmail },
        });
        if (checkError || check?.reason === "error") throw checkError ?? new Error("check_failed");
        if (check?.valid === false) {
          setAlertInfo({
            title: "Invalid Email Address",
            message: "Please enter a valid email address to continue or login.",
          });
          return;
        }
        if (check?.exists) {
          setAlertInfo({
            title: "Email Already Exists",
            message: "Email already exists. Please log in to your existing account.",
          });
          return;
        }
      } catch (err) {
        // Fail CLOSED — a registration we cannot verify must not proceed.
        console.warn("Email precheck failed:", err);
        setAlertInfo({
          title: "Could Not Verify Email",
          message: "We could not verify this email address right now. Please try again in a moment.",
        });
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: { first_name: fullName, last_name: "", account_type: "school_owner" },
          emailRedirectTo: `${window.location.origin}/register-school`,
        },
      });
      if (error) {
        if (/already registered|already exists|User already/i.test(error.message)) {
          setAlertInfo({
            title: "Email Already Exists",
            message: "Email already exists. Please log in to your existing account.",
          });
          return;
        }
        throw error;
      }

      // Duplicate signups come back as a synthetic user with no identities.
      if (data.user && Array.isArray((data.user as any).identities) && (data.user as any).identities.length === 0) {
        if (data.session) await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        setAlertInfo({
          title: "Email Already Exists",
          message: "Email already exists. Please log in to your existing account.",
        });
        return;
      }



      if (data.session) {
        toast.success("Account created. Now add your school.");
        setStep(2);
      } else {
        toast.success("Account created! Check your email to verify, then continue here to add your school.");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to create account");
    } finally {
      setLoading(false);
    }
  };

  const handleSchoolSubmitted = (schoolName: string) => {
    setSubmittedSchool(schoolName);
    setStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };


  if (checkingSession) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border p-4 shadow-sm">
        <div className="container mx-auto flex items-center gap-3">
          <Link to="/auth">
            <button className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 text-sm">
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          </Link>
          <img src={somaLogo} alt="SOMA" className="h-8 w-8 bg-card rounded-full border border-border shadow-sm" />
          <h1 className="font-bold text-foreground text-xl">Register a School</h1>
        </div>
      </header>

      <main className="container mx-auto p-6">
        {/* Stepper */}
        <div className="max-w-2xl mx-auto mb-6 flex items-center gap-3">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${step === 1 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
            {step > 1 ? <CheckCircle2 className="h-4 w-4" /> : <span className="font-semibold">1</span>}
            Create Account
          </div>
          <div className="flex-1 h-px bg-border" />
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${step === 2 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
            <span className="font-semibold">2</span>
            Add School
          </div>
        </div>

        {step === 1 && (
          <Card className="max-w-md mx-auto shadow-elegant">
            <CardHeader className="text-center">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-2">
                <Building2 className="h-6 w-6" />
              </div>
              <CardTitle>Create School Owner Account</CardTitle>
              <CardDescription>
                Use your school email so we can link communications to your institution.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleEmailSignUp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="reg-full">Full Name</Label>
                  <Input id="reg-full" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-email">Email</Label>
                  <Input id="reg-email" type="email" placeholder="admin@school.ac.ug" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-pass">Password</Label>
                  <PasswordInput id="reg-pass" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-pass2">Confirm Password</Label>
                  <PasswordInput id="reg-pass2" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={6} />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Creating…" : "Create Account & Continue"}
                </Button>
                <GoogleAuthButton onClick={handleGoogleSignUp} loading={loading} label="Continue with Google" />
              </form>
            </CardContent>
          </Card>
        )}

        {step === 3 && (
          <Card className="max-w-xl mx-auto shadow-elegant">
            <CardContent className="py-10 text-center space-y-4">
              <div className="mx-auto h-14 w-14 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-semibold">Submission received</h2>
              <p className="text-muted-foreground">
                Your school registration for <span className="font-medium text-foreground">{submittedSchool}</span> has
                been received and is currently under review. Please kindly wait for approval to access your School
                Dashboard.
              </p>
              <Button onClick={() => navigate("/profile")}>Go to My Profile</Button>
            </CardContent>
          </Card>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="max-w-2xl mx-auto rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
              Fill in your school details below. Your submission will be marked
              <span className="mx-1 font-medium text-foreground">Pending Approval</span>
              and reviewed by our team. You can continue browsing SOMA normally in the meantime.
            </div>
            <AddSchoolForm onSuccess={handleSchoolSubmitted} />
          </div>
        )}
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

    </div>
  );
};

export default RegisterSchool;
