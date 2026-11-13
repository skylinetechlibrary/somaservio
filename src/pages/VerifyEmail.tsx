import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { AlertCircle, ArrowLeft, CheckCircle2, MailCheck } from "lucide-react";
import somaLogo from "@/assets/soma-logo-new.png";
import {
  clearPendingVerificationEmail,
  getPendingVerificationEmail,
  maskEmail,
  sendVerificationCode,
  verifyEmailCode,
} from "@/lib/email-verification";
import { supabase } from "@/integrations/supabase/client";

const RESEND_COOLDOWN = 30;

type ScreenError = { title: string; message: string; expired?: boolean } | null;

const VerifyEmail = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const email = useMemo(
    () => (searchParams.get("email") ?? getPendingVerificationEmail()).trim().toLowerCase(),
    [searchParams],
  );

  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN);
  const [error, setError] = useState<ScreenError>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const autoSent = useRef(false);

  // Signing up leaves no usable session — make sure nothing stays signed in here.
  useEffect(() => {
    void supabase.auth.signOut({ scope: "local" }).catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // A code is sent by the signup flow; if the page is opened cold, send one.
  useEffect(() => {
    if (!email || autoSent.current) return;
    autoSent.current = true;
    if (searchParams.get("send") === "1") void handleResend(true);
  }, [email]);

  const handleResend = async (silent = false) => {
    if (!email) return;
    setResending(true);
    setError(null);
    setNotice(null);
    const res = await sendVerificationCode(email);
    setResending(false);
    if (res.ok) {
      setCode("");
      setCooldown(RESEND_COOLDOWN);
      if (!silent) setNotice("A new verification code has been sent to your email.");
      return;
    }
    if (res.reason === "cooldown") {
      setCooldown(res.retry_after ?? RESEND_COOLDOWN);
      return;
    }
    if (res.reason === "already_verified") {
      setVerified(true);
      return;
    }
    setError({
      title: "Could not send code",
      message:
        res.reason === "rate_limited"
          ? "Too many codes have been requested for this email. Please try again later."
          : "We could not send a verification code right now. Please try again in a moment.",
    });
  };

  const handleVerify = async () => {
    if (code.length !== 6 || !email) return;
    setVerifying(true);
    setError(null);
    setNotice(null);
    const res = await verifyEmailCode(email, code);
    setVerifying(false);

    if (res.ok && res.verified) {
      clearPendingVerificationEmail();
      setVerified(true);
      return;
    }

    setCode("");
    switch (res.reason) {
      case "expired":
        setError({
          title: "Verification Code Expired",
          message: "This verification code has expired. Please request a new code to continue.",
          expired: true,
        });
        break;
      case "no_active_code":
        setError({
          title: "Code No Longer Valid",
          message: "This code is no longer valid. Request a new code, or log in if your email is already verified.",
          expired: true,
        });
        break;
      case "too_many_attempts":
        setError({
          title: "Too Many Attempts",
          message: "Too many incorrect codes were entered. Please request a new code to continue.",
          expired: true,
        });
        break;
      case "user_not_found":
        setError({
          title: "Account Not Found",
          message: "We could not find an account for this email address. Please sign up again.",
        });
        break;
      default:
        setError({
          title: "Incorrect Verification Code",
          message: "The code you entered is incorrect. Please check your email and try again.",
        });
    }
  };

  if (verified) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="w-full max-w-md shadow-elegant">
          <CardHeader className="text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
            <CardTitle className="mt-2">Email Verified Successfully</CardTitle>
            <CardDescription>
              Your email has been verified successfully. You can now log in to your SOMA KONNECT account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              className="w-full"
              onClick={() => navigate(`/login?email=${encodeURIComponent(email)}`, { replace: true })}
            >
              Continue to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border p-4 shadow-sm">
        <div className="container mx-auto flex items-center gap-3">
          <Link to="/login">
            <button className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 text-sm">
              <ArrowLeft className="h-4 w-4" />
              Back to login
            </button>
          </Link>
          <img src={somaLogo} alt="SOMA KONNECT" className="h-8 w-8 rounded-full border border-border bg-card" />
          <h1 className="font-bold text-foreground text-xl">SOMA KONNECT</h1>
        </div>
      </header>

      <main className="container mx-auto p-6 flex items-center justify-center min-h-[calc(100vh-100px)]">
        <Card className="w-full max-w-md shadow-elegant">
          <CardHeader className="text-center">
            <MailCheck className="mx-auto h-12 w-12 text-primary" />
            <CardTitle className="mt-2">Verify your email</CardTitle>
            <CardDescription>
              {email ? (
                <>
                  We've sent a 6-digit verification code to{" "}
                  <span className="font-medium text-foreground">{maskEmail(email)}</span>. Enter the code below to
                  verify your email address.
                </>
              ) : (
                "We could not determine which email to verify. Please log in to continue verification."
              )}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>{error.title}</AlertTitle>
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            )}
            {notice && (
              <Alert>
                <CheckCircle2 className="h-4 w-4" />
                <AlertDescription>{notice}</AlertDescription>
              </Alert>
            )}

            <div className="flex justify-center">
              <InputOTP maxLength={6} value={code} onChange={setCode} disabled={!email || verifying}>
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <InputOTPSlot key={i} index={i} className="h-12 w-11 text-lg" />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>

            <Button
              className="w-full"
              onClick={handleVerify}
              disabled={!email || verifying || code.length !== 6}
            >
              {verifying ? "Verifying…" : "Verify Email"}
            </Button>

            <div className="text-center text-sm text-muted-foreground space-y-1">
              <p>Didn't receive the code?</p>
              <Button
                variant="link"
                className="h-auto p-0"
                disabled={!email || resending || cooldown > 0}
                onClick={() => handleResend()}
              >
                {cooldown > 0 ? `Resend code in ${cooldown} seconds` : resending ? "Sending…" : "Resend code"}
              </Button>
            </div>

            <p className="text-center text-xs text-muted-foreground">
              Wrong email address?{" "}
              <Link to="/login" className="underline">
                Return to login
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default VerifyEmail;
