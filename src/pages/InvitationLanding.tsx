import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, School, CheckCircle2, XCircle, LogIn } from "lucide-react";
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
}

export default function InvitationLanding() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<LookupResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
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

  const accept = async () => {
    if (!user) {
      localStorage.setItem("post_login_redirect", `/invitations/${token}`);
      navigate("/auth");
      return;
    }
    setBusy(true);
    const { data: res, error } = await supabase.functions.invoke("teacher-invitations", {
      body: { action: "accept", token },
    });
    setBusy(false);
    if (error || res?.error) { toast.error(res?.error ?? error?.message ?? "Failed"); return; }
    toast.success(`You've joined ${data?.school.name}!`);
    navigate(`/schools/${data?.school.slug ?? data?.school.id}`);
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

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;

  if (err || !data) return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8 text-center space-y-3">
        <XCircle className="h-12 w-12 text-destructive mx-auto" />
        <h1 className="text-xl font-semibold">Invitation unavailable</h1>
        <p className="text-sm text-muted-foreground">{err ?? "This invitation link is invalid or has expired."}</p>
        <Button asChild variant="outline"><Link to="/">Go home</Link></Button>
      </Card>
    </div>
  );

  const status = data.invitation.status;
  const inviteeName = [data.invitation.first_name, data.invitation.last_name].filter(Boolean).join(" ") || "there";

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
      <Card className="max-w-md w-full p-8 space-y-5">
        <div className="flex flex-col items-center text-center gap-3">
          {data.school.logo_url
            ? <img src={data.school.logo_url} alt={data.school.name} className="h-16 w-16 rounded-full object-cover border" />
            : <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center"><School className="h-8 w-8 text-primary" /></div>}
          <div>
            <p className="text-sm text-muted-foreground">You've been invited</p>
            <h1 className="text-2xl font-bold">{data.school.name}</h1>
            <p className="text-sm text-muted-foreground mt-1">Role: {data.invitation.role}</p>
          </div>
        </div>

        {status === "accepted" && (
          <div className="text-center text-emerald-600 flex items-center justify-center gap-2">
            <CheckCircle2 className="h-5 w-5" /> Invitation already accepted
          </div>
        )}
        {(status === "declined" || status === "cancelled" || status === "expired") && (
          <div className="text-center text-muted-foreground">This invitation is no longer active ({status}).</div>
        )}

        {status === "pending" && (
          <>
            <p className="text-sm text-muted-foreground text-center">
              Hi {inviteeName}, accept below to join {data.school.name} as a teacher.
              Your SOMA Konnect account is yours — the school never sees your password.
            </p>
            {!user && (
              <div className="rounded-md border p-3 text-sm bg-muted/40 flex items-center gap-2">
                <LogIn className="h-4 w-4" />
                Sign in or create an account first, then come back to accept.
              </div>
            )}
            <div className="flex gap-2">
              <Button className="flex-1" onClick={accept} disabled={busy}>
                {user ? "Accept invitation" : "Sign in to accept"}
              </Button>
              <Button variant="outline" onClick={decline} disabled={busy}>Decline</Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
