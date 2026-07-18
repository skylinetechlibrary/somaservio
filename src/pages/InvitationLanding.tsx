import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, School, XCircle, LogIn, UserPlus, LogOut } from "lucide-react";
import { toast } from "sonner";

interface LookupResult {
  invitation: {
    id: string;
    role: string;
    email: string | null;
    first_name: string | null;
    last_name: string | null;
    status: string;
    expires_at: string;
    metadata: any;
  };
  school: { id: string; name: string; logo_url: string | null; slug: string | null };
  account_exists: boolean;
}

export default function InvitationLanding() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<LookupResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [autoTried, setAutoTried] = useState(false);

  useEffect(() => {
    (async () => {
      // Defensive cleanup of legacy teacher-code session data
      localStorage.removeItem("teacher_active_school");
      localStorage.removeItem("teacher_session_context");

      const { data: sess } = await supabase.auth.getSession();
      setUser(sess.session?.user ?? null);
      if (!token) { setErr("Missing token"); setLoading(false); return; }
      const { data: res, error } = await supabase.functions.invoke("teacher-invitations", {
        body: { action: "lookup", token },
      });
      if (error || res?.error) setErr(res?.error ?? error?.message ?? "Not found");
      else setData(res as LookupResult);
      setLoading(false);
    })();
  }, [token]);

  const emailMatches = !!user && !!data?.invitation.email &&
    (user.email ?? "").toLowerCase() === data.invitation.email.toLowerCase();

  const doAccept = async () => {
    setBusy(true);
    const { data: res, error } = await supabase.functions.invoke("teacher-invitations", {
      body: { action: "accept", token },
    });
    setBusy(false);
    if (error || res?.error) {
      toast.error(res?.message ?? res?.error ?? error?.message ?? "Failed to accept");
      return;
    }
    toast.success(`You've joined ${data?.school.name}!`);
    navigate("/teacher/employments");
  };

  // Auto-accept when signed-in email matches the invitation
  useEffect(() => {
    if (!loading && data && emailMatches && data.invitation.status === "pending" && !autoTried) {
      setAutoTried(true);
      void doAccept();
    }
  }, [loading, data, emailMatches, autoTried]);

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setAutoTried(false);
  };

  const decline = async () => {
    setBusy(true);
    const { data: res, error } = await supabase.functions.invoke("teacher-invitations", {
      body: { action: "decline", token },
    });
    setBusy(false);
    if (error || res?.error) { toast.error(res?.error ?? error?.message ?? "Failed"); return; }
    toast.success("Invitation declined");
    navigate("/");
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  }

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

  const status = data.invitation.status;
  const invitedEmail = data.invitation.email ?? "";

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
      <Card className="max-w-md w-full p-8 space-y-5">
        <div className="flex flex-col items-center text-center gap-3">
          {data.school.logo_url
            ? <img src={data.school.logo_url} alt={data.school.name} className="h-16 w-16 rounded-full object-cover border" />
            : <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center"><School className="h-8 w-8 text-primary" /></div>}
          <div>
            <p className="text-sm text-muted-foreground">You've been invited to teach at</p>
            <h1 className="text-2xl font-bold">{data.school.name}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Sent to <span className="font-medium">{invitedEmail}</span>
            </p>
          </div>
        </div>

        {status !== "pending" ? (
          <div className="text-center text-sm text-muted-foreground py-3">
            This invitation is <strong>{status}</strong> and can no longer be used.
          </div>
        ) : !user ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground text-center">
              Teachers keep their own SOMA Konnect account. The school never sees your password.
            </p>
            {data.account_exists ? (
              <Button
                className="w-full"
                onClick={() => {
                  localStorage.setItem("post_login_redirect", `/invitations/${token}`);
                  navigate("/auth");
                }}
              >
                <LogIn className="h-4 w-4 mr-2" /> Sign in to accept
              </Button>
            ) : (
              <Button
                className="w-full"
                onClick={() => navigate(`/invitations/${token}/register`)}
              >
                <UserPlus className="h-4 w-4 mr-2" /> Create your teacher account
              </Button>
            )}
            <Button variant="ghost" className="w-full" onClick={decline} disabled={busy}>
              Decline invitation
            </Button>
          </div>
        ) : !emailMatches ? (
          <div className="space-y-3">
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">
              You're signed in as <strong>{user.email}</strong>, but this invitation was sent to{" "}
              <strong>{invitedEmail}</strong>. Sign out and sign in with the invited email to accept.
            </div>
            <Button className="w-full" variant="outline" onClick={signOut}>
              <LogOut className="h-4 w-4 mr-2" /> Sign out
            </Button>
          </div>
        ) : (
          <div className="text-center py-4">
            {busy ? (
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Accepting invitation…
              </div>
            ) : (
              <Button onClick={doAccept} className="w-full">Accept and go to Teacher Dashboard</Button>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
