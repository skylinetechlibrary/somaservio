import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Shield } from "lucide-react";

export default function StudioCopyright() {
  const qc = useQueryClient();
  const [contentType, setContentType] = useState<"video" | "resource">("video");
  const [contentId, setContentId] = useState("");
  const [originalUrl, setOriginalUrl] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: claims = [] } = useQuery({
    queryKey: ["studio-copyright-claims"],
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
    qc.invalidateQueries({ queryKey: ["studio-copyright-claims"] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-bold">Copyright Centre</h1>
      </div>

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

      <Card>
        <div className="p-4 border-b font-medium">My claims</div>
        {claims.length === 0 && <div className="p-6 text-center text-sm text-muted-foreground">No claims yet.</div>}
        <ul className="divide-y">
          {claims.map((c: any) => (
            <li key={c.id} className="p-4 flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium">{c.content_type} · {c.content_id.slice(0, 8)}…</div>
                <div className="text-xs text-muted-foreground mt-1 line-clamp-2">{c.description}</div>
              </div>
              <Badge variant="secondary" className="uppercase text-[10px]">{c.status}</Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
