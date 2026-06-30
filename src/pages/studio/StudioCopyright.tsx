import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Shield } from "lucide-react";

type ClaimStatus = "pending" | "reviewing" | "upheld" | "dismissed" | "appealed";

const statusBadge: Record<ClaimStatus, string> = {
  pending: "bg-amber-500/15 text-amber-600",
  reviewing: "bg-blue-500/15 text-blue-600",
  upheld: "bg-red-500/15 text-red-600",
  dismissed: "bg-emerald-500/15 text-emerald-600",
  appealed: "bg-violet-500/15 text-violet-600",
};

export default function StudioCopyright() {
  const qc = useQueryClient();
  const { role } = useUserRole();
  const isAdmin = role === "admin";
  const [contentType, setContentType] = useState<"video" | "resource">("video");
  const [contentId, setContentId] = useState("");
  const [originalUrl, setOriginalUrl] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: myClaims = [] } = useQuery({
    queryKey: ["studio-copyright-mine"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const { data } = await supabase.from("copyright_claims").select("*").eq("reporter_id", user.id).order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const { data: allClaims = [] } = useQuery({
    queryKey: ["studio-copyright-all"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await supabase.from("copyright_claims").select("*").order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const submit = async () => {
    if (!contentId || !description) { toast.error("Content ID and description are required"); return; }
    setBusy(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("copyright_claims").insert({
      reporter_id: user!.id, content_type: contentType, content_id: contentId, original_url: originalUrl || null, description,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Claim submitted for review");
    setContentId(""); setOriginalUrl(""); setDescription("");
    qc.invalidateQueries({ queryKey: ["studio-copyright-mine"] });
    qc.invalidateQueries({ queryKey: ["studio-copyright-all"] });
  };

  const updateStatus = async (claim: any, status: ClaimStatus, notes?: string) => {
    const { error } = await supabase.from("copyright_claims").update({ status, admin_notes: notes ?? claim.admin_notes }).eq("id", claim.id);
    if (error) { toast.error(error.message); return; }
    // When upheld, hide the offending content.
    if (status === "upheld") {
      try {
        if (claim.content_type === "resource") {
          await supabase.from("resources").update({ status: "hidden" }).eq("id", claim.content_id);
        }
        // Videos table has no status column; hide via is_published if available.
        if (claim.content_type === "video") {
          await (supabase.from("videos") as any).update({ is_published: false }).eq("id", claim.content_id);
        }
      } catch (_e) { /* ignore */ }
    }
    // Notify the reporter
    try {
      await supabase.from("notifications").insert({
        user_id: claim.reporter_id,
        type: "copyright_status",
        related_id: claim.id,
        related_type: "copyright_claim",
        message: `Your copyright claim is now ${status}.`,
      });
    } catch (_e) { /* ignore */ }
    toast.success(`Marked ${status}`);
    qc.invalidateQueries({ queryKey: ["studio-copyright-all"] });
    qc.invalidateQueries({ queryKey: ["studio-copyright-mine"] });
  };

  const ClaimRow = ({ c, admin = false }: { c: any; admin?: boolean }) => (
    <li className="p-4 flex flex-col sm:flex-row sm:items-start gap-3">
      <div className="flex-1 min-w-0 space-y-1">
        <div className="text-sm font-medium">{c.content_type} · {c.content_id.slice(0, 8)}…</div>
        <div className="text-xs text-muted-foreground line-clamp-2">{c.description}</div>
        {c.original_url && <a href={c.original_url} target="_blank" rel="noreferrer" className="text-xs text-primary underline">Original work</a>}
        {c.admin_notes && <div className="text-xs italic">Admin: {c.admin_notes}</div>}
      </div>
      <div className="flex flex-col items-end gap-2 shrink-0">
        <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${statusBadge[c.status as ClaimStatus] ?? ""}`}>{c.status}</span>
        {admin && (
          <Select value={c.status} onValueChange={(v) => updateStatus(c, v as ClaimStatus)}>
            <SelectTrigger className="h-7 w-32 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(["pending", "reviewing", "upheld", "dismissed", "appealed"] as ClaimStatus[]).map((s) => (
                <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    </li>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-bold">Copyright Centre</h1>
      </div>

      <Tabs defaultValue="report">
        <TabsList>
          <TabsTrigger value="report">Report content</TabsTrigger>
          <TabsTrigger value="mine">My claims <Badge variant="secondary" className="ml-2">{myClaims.length}</Badge></TabsTrigger>
          {isAdmin && <TabsTrigger value="admin">Admin queue <Badge variant="secondary" className="ml-2">{allClaims.length}</Badge></TabsTrigger>}
        </TabsList>

        <TabsContent value="report">
          <Card className="p-4 space-y-3">
            <div className="font-medium">Report stolen content</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Content type</Label>
                <Select value={contentType} onValueChange={(v) => setContentType(v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="video">Video</SelectItem>
                    <SelectItem value="resource">Resource</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Content ID (UUID)</Label>
                <Input value={contentId} onChange={(e) => setContentId(e.target.value)} placeholder="UUID of the infringing item" />
              </div>
              <div className="sm:col-span-2">
                <Label>Original work URL (optional)</Label>
                <Input value={originalUrl} onChange={(e) => setOriginalUrl(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Label>Describe the infringement *</Label>
                <Textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
            </div>
            <Button onClick={submit} disabled={busy}>{busy ? "Submitting…" : "Submit claim"}</Button>
          </Card>
        </TabsContent>

        <TabsContent value="mine">
          <Card>
            {myClaims.length === 0 && <div className="p-6 text-center text-sm text-muted-foreground">No claims yet.</div>}
            <ul className="divide-y">{myClaims.map((c: any) => <ClaimRow key={c.id} c={c} />)}</ul>
          </Card>
        </TabsContent>

        {isAdmin && (
          <TabsContent value="admin">
            <Card>
              {allClaims.length === 0 && <div className="p-6 text-center text-sm text-muted-foreground">Queue is empty.</div>}
              <ul className="divide-y">{allClaims.map((c: any) => <ClaimRow key={c.id} c={c} admin />)}</ul>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
