import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, School, XCircle } from "lucide-react";
import { toast } from "sonner";
import { GoogleAuthButton } from "@/components/GoogleAuthButton";

interface LookupResult {
  invitation: {
    id: string; role: string; email: string | null;
    first_name: string | null; last_name: string | null;
    status: string; expires_at: string; metadata: any;
  };
  school: { id: string; name: string; logo_url: string | null; slug: string | null };
  account_exists: boolean;
}

export default function InvitationRegister() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<LookupResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    (async () => {
      if (!token) { setErr("Missing token"); setLoading(false); return; }
      const { data: sess } = await supabase.auth.getSession();
      // If already signed in, send them back to the landing page for the email-match check
      if (sess.session?.user) {
        navigate(`/invitations/${token}`, { replace: true });
        return;
      }
      const { data: res, error } = await supabase.functions.invoke("teacher-invitations", {
        body: { action: "lookup", token },
      });
      if (error || res?.error) {
        setErr(res?.error ?? error?.message ?? "Not found");
      } else {
        setData(res as LookupResult);
        setFirstName(res.invitation.first_name ?? "");
        setLastName(res.invitation.last_name ?? "");
      }
      setLoading(false);
    })();
  }, [token, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.invitation.email) return;
    if (!firstName.trim() || !lastName.trim()) {
      toast.error("Please enter your first and last name");
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setBusy(true);
    const redirectTo = `${window.location.origin}/invitations/${token}`;
    const { data: signUp, error } = await supabase.auth.signUp({
      email: data.invitation.email,
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          full_name: `${firstName.trim()} ${lastName.trim()}`.trim(),
        },
      },
    });
    setBusy(false);
    if (error) {
      if (/registered|exists/i.test(error.message)) {
        toast.error("An account with this email already exists. Please sign in instead.");
        localStorage.setItem("post_login_redirect", `/invitations/${token}`);
        navigate("/auth");
        return;
      }
      toast.error(error.message);
      return;
    }
    if (signUp.session) {
      // Immediate session — the landing page will run accept.
      navigate(`/invitations/${token}`, { replace: true });
    } else {
      toast.success("Check your inbox to confirm your email, then you'll be brought back to accept the invitation.");
    }
  };

  const handleGoogle = async () => {
    if (!token) return;
    localStorage.setItem("post_login_redirect", `/invitations/${token}`);
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/invitations/${token}` },
    });
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;

  if (err || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center space-y-3">
          <XCircle className="h-12 w-12 text-destructive mx-auto" />
          <h1 className="text-xl font-semibold">Invitation unavailable</h1>
          <p className="text-sm text-muted-foreground">{err ?? "This invitation link is invalid or has expired."}</p>
          <Button asChild variant="outline"><Link to="/">Go home</Link></Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
      <Card className="max-w-md w-full p-6 space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          {data.school.logo_url
            ? <img src={data.school.logo_url} alt={data.school.name} className="h-14 w-14 rounded-full object-cover border" />
            : <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center"><School className="h-7 w-7 text-primary" /></div>}
          <h1 className="text-xl font-bold">Create your teacher account</h1>
          <p className="text-sm text-muted-foreground">
            To join <strong>{data.school.name}</strong>. Your account is fully yours — the school never sees your password.
          </p>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>First name</Label>
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </div>
            <div>
              <Label>Last name</Label>
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} required />
            </div>
          </div>
          <div>
            <Label>Email</Label>
            <Input value={data.invitation.email ?? ""} disabled readOnly />
            <p className="text-xs text-muted-foreground mt-1">This must match the invitation and cannot be changed.</p>
          </div>
          <div>
            <Label>Password</Label>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
          </div>
          <div>
            <Label>Confirm password</Label>
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} required />
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Create account & join school
          </Button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t" /></div>
          <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-2 text-muted-foreground">Or</span></div>
        </div>

        <GoogleAuthButton onClick={handleGoogle} label={`Continue with Google (${data.invitation.email})`} />
        <p className="text-xs text-center text-muted-foreground">
          If your Google email doesn't match the invitation, we'll reject it for your safety.
        </p>
      </Card>
    </div>
  );
}
