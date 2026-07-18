import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { UserPlus, Mail, MessageCircle, Copy, RefreshCw, X, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Invitation {
  id: string;
  email: string | null;
  phone: string | null;
  first_name: string | null;
  last_name: string | null;
  status: string;
  expires_at: string;
  created_at: string;
  token: string;
  metadata: any;
}

interface Employment {
  id: string;
  user_id: string;
  status: string;
  role_title: string | null;
  department: string | null;
  subjects: string[] | null;
  started_at: string | null;
  ended_at: string | null;
  profile?: { full_name: string | null; email: string | null; avatar_url: string | null } | null;
}

export function TeacherInvitationsPanel({ schoolId }: { schoolId: string }) {
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [employments, setEmployments] = useState<Employment[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    role_title: "",
    department: "",
    subjects: "",
    qualification: "",
  });
  const [lastResult, setLastResult] = useState<{ link: string; whatsappUrl: string; emailSent: boolean } | null>(null);

  const load = async () => {
    setLoading(true);
    const [invRes, empRes] = await Promise.all([
      supabase
        .from("organization_invitations")
        .select("*")
        .eq("org_type", "school")
        .eq("org_id", schoolId)
        .order("created_at", { ascending: false }),
      supabase
        .from("school_teacher_employments")
        .select("*")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false }),
    ]);
    const emps = (empRes.data ?? []) as Employment[];
    const userIds = Array.from(new Set(emps.map((e) => e.user_id)));
    if (userIds.length) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, full_name, email, avatar_url")
        .in("id", userIds);
      const map = new Map((profs ?? []).map((p: any) => [p.id, p]));
      emps.forEach((e) => (e.profile = map.get(e.user_id) ?? null));
    }
    setInvites((invRes.data ?? []) as Invitation[]);
    setEmployments(emps);
    setLoading(false);
  };

  useEffect(() => { void load(); }, [schoolId]);

  const submit = async () => {
    const email = form.email.trim().toLowerCase();
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!EMAIL_RE.test(email)) {
      toast.error("Please enter a valid email address");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("teacher-invitations", {
      body: {
        action: "create",
        school_id: schoolId,
        email,
        phone: form.phone || null,
        first_name: form.first_name || null,
        last_name: form.last_name || null,
        role_title: form.role_title || null,
        department: form.department || null,
        qualification: form.qualification || null,
        subjects: form.subjects.split(",").map((s) => s.trim()).filter(Boolean),
      },
    });
    setBusy(false);
    if (error || data?.error) { toast.error(data?.error ?? error?.message ?? "Failed"); return; }
    const emailSent = !!data.email?.sent;
    if (emailSent) {
      toast.success(`Invitation email sent to ${email}`);
    } else {
      const reason = data.email?.reason === "missing_resend_key"
        ? "Email service not configured (RESEND_API_KEY missing on the server)."
        : "Email could not be sent. You can share the link manually.";
      toast.warning(`Invitation created — ${reason}`);
    }
    setLastResult({ link: data.link, whatsappUrl: data.whatsappUrl, emailSent });
    setForm({ first_name: "", last_name: "", email: "", phone: "", role_title: "", department: "", subjects: "", qualification: "" });
    await load();
  };

  const resend = async (id: string) => {
    const { data, error } = await supabase.functions.invoke("teacher-invitations", {
      body: { action: "resend", invitation_id: id },
    });
    if (error || data?.error) { toast.error(data?.error ?? error?.message ?? "Failed"); return; }
    if (data.email?.sent) toast.success("Invitation email resent");
    else toast.warning("Email could not be sent. Share the link manually.");
  };

  const cancel = async (id: string) => {
    if (!confirm("Cancel this invitation?")) return;
    const { data, error } = await supabase.functions.invoke("teacher-invitations", {
      body: { action: "cancel", invitation_id: id },
    });
    if (error || data?.error) { toast.error(data?.error ?? error?.message ?? "Failed"); return; }
    toast.success("Invitation cancelled");
    await load();
  };

  const copyLink = (token: string) => {
    const link = `${window.location.origin}/invitations/${token}`;
    navigator.clipboard.writeText(link);
    toast.success("Link copied");
  };

  const shareWhatsApp = (token: string, phone?: string | null) => {
    const link = `${window.location.origin}/invitations/${token}`;
    const text = encodeURIComponent(`You've been invited to join our school on SOMA Konnect. Accept here: ${link}`);
    const url = phone ? `https://wa.me/${phone.replace(/[^0-9]/g, "")}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, "_blank");
  };

  const pending = invites.filter((i) => i.status === "pending");
  const active = employments.filter((e) => e.status === "active");
  const history = employments.filter((e) => !["active", "pending_invite"].includes(e.status));

  return (
    <Card className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold">Teacher Invitations</h3>
          <p className="text-xs text-muted-foreground">
            Teachers use their own SOMA Konnect account (email + password or Google). You never see their password.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><UserPlus className="h-4 w-4 mr-1" />Invite Teacher</Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Invite a Teacher</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div><Label>First name</Label><Input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></div>
                <div><Label>Last name</Label><Input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
              </div>
              <div>
                <Label>Email <span className="text-destructive">*</span></Label>
                <Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="teacher@example.com" />
                <p className="text-xs text-muted-foreground mt-1">The invitation link only works from this email address.</p>
              </div>
              <div><Label>Phone (optional, WhatsApp share)</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+256..." /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>Role / Title</Label><Input value={form.role_title} onChange={(e) => setForm({ ...form, role_title: e.target.value })} placeholder="Class Teacher" /></div>
                <div><Label>Department</Label><Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
              </div>
              <div><Label>Subjects (comma separated)</Label><Input value={form.subjects} onChange={(e) => setForm({ ...form, subjects: e.target.value })} placeholder="Math, Physics" /></div>
              <div><Label>Qualification</Label><Input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} /></div>
            </div>
            {lastResult && (
              <div className="rounded-md bg-muted/50 p-3 text-xs space-y-2">
                <div>Invitation link:</div>
                <div className="flex gap-2">
                  <Input value={lastResult.link} readOnly className="text-xs" />
                  <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(lastResult.link); toast.success("Copied"); }}><Copy className="h-3 w-3" /></Button>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => window.open(lastResult.whatsappUrl, "_blank")}><MessageCircle className="h-3 w-3 mr-1" />WhatsApp</Button>
                  <span className="text-muted-foreground self-center">{lastResult.emailSent ? "Email sent ✓" : "Email not sent (share link manually)"}</span>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Close</Button>
              <Button onClick={submit} disabled={busy}>{busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Send invitation</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="py-8 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <div className="space-y-4">
          {pending.length > 0 && (
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2">Pending invitations ({pending.length})</div>
              <div className="space-y-2">
                {pending.map((i) => (
                  <div key={i.id} className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{[i.first_name, i.last_name].filter(Boolean).join(" ") || i.email || i.phone}</div>
                      <div className="text-xs text-muted-foreground truncate">{i.email || i.phone} · expires {new Date(i.expires_at).toLocaleDateString()}</div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button size="sm" variant="outline" onClick={() => copyLink(i.token)} title="Copy link"><Copy className="h-3 w-3" /></Button>
                      <Button size="sm" variant="outline" onClick={() => shareWhatsApp(i.token, i.phone)} title="WhatsApp"><MessageCircle className="h-3 w-3" /></Button>
                      <Button size="sm" variant="outline" onClick={() => resend(i.id)} title="Resend"><RefreshCw className="h-3 w-3" /></Button>
                      <Button size="sm" variant="outline" onClick={() => cancel(i.id)} title="Cancel"><X className="h-3 w-3" /></Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {active.length > 0 && (
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2">Active teachers (new system: {active.length})</div>
              <div className="space-y-2">
                {active.map((e) => (
                  <div key={e.id} className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{e.profile?.full_name || e.profile?.email || "Teacher"}</div>
                      <div className="text-xs text-muted-foreground truncate">
                        {e.role_title || "Teacher"}{e.department ? ` · ${e.department}` : ""}
                        {e.subjects?.length ? ` · ${e.subjects.join(", ")}` : ""}
                      </div>
                    </div>
                    <Badge variant="secondary">Active</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {history.length > 0 && (
            <details>
              <summary className="text-xs text-muted-foreground cursor-pointer">Employment history ({history.length})</summary>
              <div className="space-y-2 mt-2">
                {history.map((e) => (
                  <div key={e.id} className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm opacity-70">
                    <div className="min-w-0">
                      <div className="truncate">{e.profile?.full_name || e.profile?.email || "Teacher"}</div>
                      <div className="text-xs text-muted-foreground">{e.status}{e.ended_at ? ` · ${new Date(e.ended_at).toLocaleDateString()}` : ""}</div>
                    </div>
                    <Badge variant="outline">{e.status}</Badge>
                  </div>
                ))}
              </div>
            </details>
          )}

          {pending.length === 0 && active.length === 0 && history.length === 0 && (
            <div className="text-center py-6 text-sm text-muted-foreground">
              No invitations yet. Click "Invite Teacher" to send one.
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
