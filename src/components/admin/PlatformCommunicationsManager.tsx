import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Trash2, Plus, Pencil } from "lucide-react";
import {
  PlatformCommunication,
  CommunicationType,
  CommunicationPriority,
} from "@/hooks/usePlatformCommunications";

const TYPES: CommunicationType[] = ["announcement", "advert", "alert"];
const PRIORITIES: CommunicationPriority[] = ["high", "normal", "low"];

const empty = {
  message: "",
  link_url: "",
  type: "announcement" as CommunicationType,
  priority: "normal" as CommunicationPriority,
  is_active: true,
};

const PlatformCommunicationsManager = () => {
  const { toast } = useToast();
  const [items, setItems] = useState<PlatformCommunication[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await (supabase as any)
      .from("platform_communications")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setItems(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const reset = () => {
    setForm(empty);
    setEditingId(null);
  };

  const save = async () => {
    if (!form.message.trim()) {
      toast({ title: "Message required", variant: "destructive" });
      return;
    }
    setSaving(true);
    const payload = {
      message: form.message.trim(),
      link_url: form.link_url.trim() || null,
      type: form.type,
      priority: form.priority,
      is_active: form.is_active,
    };
    let error;
    if (editingId) {
      ({ error } = await (supabase as any)
        .from("platform_communications")
        .update(payload)
        .eq("id", editingId));
    } else {
      const { data: { user } } = await supabase.auth.getUser();
      ({ error } = await (supabase as any)
        .from("platform_communications")
        .insert({ ...payload, created_by: user?.id }));
    }
    setSaving(false);
    if (error) {
      toast({ title: "Failed to save", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: editingId ? "Updated" : "Created" });
    reset();
    load();
  };

  const startEdit = (item: PlatformCommunication) => {
    setEditingId(item.id);
    setForm({
      message: item.message,
      link_url: item.link_url || "",
      type: item.type,
      priority: item.priority,
      is_active: item.is_active,
    });
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this message?")) return;
    const { error } = await (supabase as any)
      .from("platform_communications")
      .delete()
      .eq("id", id);
    if (error) {
      toast({ title: "Failed", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Deleted" });
    load();
  };

  const toggleActive = async (item: PlatformCommunication) => {
    const { error } = await (supabase as any)
      .from("platform_communications")
      .update({ is_active: !item.is_active })
      .eq("id", item.id);
    if (error) {
      toast({ title: "Failed", description: error.message, variant: "destructive" });
      return;
    }
    load();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {editingId ? "Edit Communication" : "New Communication"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label>Message</Label>
            <Textarea
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Announcement, advert or alert text…"
              rows={2}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as CommunicationType })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v as CommunicationPriority })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Link (optional)</Label>
              <Input
                value={form.link_url}
                onChange={(e) => setForm({ ...form, link_url: e.target.value })}
                placeholder="https://…"
              />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
              <Label>Active</Label>
            </div>
            <div className="flex gap-2">
              {editingId && (
                <Button variant="outline" onClick={reset}>Cancel</Button>
              )}
              <Button onClick={save} disabled={saving}>
                <Plus className="h-4 w-4 mr-1" />
                {editingId ? "Save changes" : "Add message"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Communications</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No messages yet.</p>
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 border rounded-lg p-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge variant="outline">{item.type}</Badge>
                      <Badge variant={item.priority === "high" ? "destructive" : "secondary"}>
                        {item.priority}
                      </Badge>
                      {!item.is_active && <Badge variant="outline">Inactive</Badge>}
                    </div>
                    <p className="text-sm">{item.message}</p>
                    {item.link_url && (
                      <a href={item.link_url} target="_blank" rel="noreferrer" className="text-xs text-primary underline">
                        {item.link_url}
                      </a>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Switch checked={item.is_active} onCheckedChange={() => toggleActive(item)} />
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => startEdit(item)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => remove(item.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PlatformCommunicationsManager;
