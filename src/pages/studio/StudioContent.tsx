import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { toast } from "sonner";
import { EyeOff, Eye, Archive, Trash2, Copy, BarChart3 } from "lucide-react";

const statuses = ["all", "draft", "pending", "published", "hidden", "rejected", "archived"];

export default function StudioContent() {
  const { channel } = useStudioChannel();
  const ownerId = channel?.refId;
  const qc = useQueryClient();
  const [tab, setTab] = useState<"videos" | "resources">("videos");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [sort, setSort] = useState<string>("created_at");
  const [selected, setSelected] = useState<string[]>([]);

  const { data: schoolOwnerId } = useQuery({
    queryKey: ["studio-school-owner", channel?.id],
    enabled: channel?.type === "school" && !!channel.refId,
    queryFn: async () => {
      const { data } = await supabase.from("schools").select("owner_id").eq("id", channel!.refId!).maybeSingle();
      return data?.owner_id ?? null;
    },
  });

  const { data: videos = [] } = useQuery({
    queryKey: ["studio-videos", channel?.id, sort],
    enabled: !!ownerId,
    queryFn: async () => {
      let qb: any = supabase.from("videos").select("*");
      if (channel?.type === "school") qb = qb.eq("school_id", channel.refId!);
      else if (channel?.type === "teacher") qb = qb.eq("school_id", channel.schoolId!).eq("user_id", channel.refId!);
      else qb = qb.eq("user_id", ownerId!);
      const { data } = await qb.order(sort as any, { ascending: false });
      return data ?? [];
    },
  });
  const { data: resources = [] } = useQuery({
    queryKey: ["studio-resources", channel?.id, sort, schoolOwnerId],
    enabled: !!ownerId && (channel?.type !== "school" || !!schoolOwnerId),
    queryFn: async () => {
      const filterId = channel?.type === "school" ? schoolOwnerId : ownerId;
      const { data } = await supabase
        .from("resources")
        .select("*")
        .or(`uploader_id.eq.${filterId},uploaded_by_user_id.eq.${filterId}`)
        .order(sort as any, { ascending: false });
      return data ?? [];
    },
  });



  const rows = useMemo(() => {
    const list: any[] = tab === "videos" ? videos : resources;
    return list.filter((r) => {
      const s = (r.status || "published").toLowerCase();
      if (status !== "all" && s !== status) return false;
      if (q && !(`${r.title ?? ""}`.toLowerCase().includes(q.toLowerCase()))) return false;
      return true;
    });
  }, [tab, videos, resources, status, q]);

  const toggleAll = () => setSelected(selected.length === rows.length ? [] : rows.map((r) => r.id));
  const toggle = (id: string) => setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);

  const bulk = async (action: "publish" | "hide" | "archive" | "delete") => {
    if (!selected.length) return;
    const table = tab === "videos" ? "videos" : "resources";
    try {
      if (action === "delete") {
        const { error } = await supabase.from(table).delete().in("id", selected);
        if (error) throw error;
      } else {
        const newStatus = action === "publish" ? "published" : action === "hide" ? "hidden" : "archived";
        const { error } = await supabase.from(table).update({ status: newStatus }).in("id", selected);
        if (error) throw error;
      }
      toast.success(`Bulk ${action} applied`);
      setSelected([]);
      qc.invalidateQueries({ queryKey: ["studio-videos"] });
      qc.invalidateQueries({ queryKey: ["studio-resources"] });
    } catch (e: any) {
      toast.error(e.message ?? "Bulk action failed");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Content</h1>
          <p className="text-sm text-muted-foreground">Manage every video and resource on your channel.</p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => { setTab(v as any); setSelected([]); }}>
        <TabsList>
          <TabsTrigger value="videos">Videos ({videos.length})</TabsTrigger>
          <TabsTrigger value="resources">Resources ({resources.length})</TabsTrigger>
        </TabsList>

        <div className="flex flex-wrap gap-2 my-3">
          <Input placeholder="Search title…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>{statuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="created_at">Newest</SelectItem>
              <SelectItem value="views_count">Most viewed</SelectItem>
              <SelectItem value="likes_count">Most liked</SelectItem>
            </SelectContent>
          </Select>
          {selected.length > 0 && (
            <div className="flex gap-2 ml-auto">
              <Button size="sm" variant="outline" onClick={() => bulk("publish")}><Eye className="h-4 w-4 mr-1" />Publish</Button>
              <Button size="sm" variant="outline" onClick={() => bulk("hide")}><EyeOff className="h-4 w-4 mr-1" />Hide</Button>
              <Button size="sm" variant="outline" onClick={() => bulk("archive")}><Archive className="h-4 w-4 mr-1" />Archive</Button>
              <Button size="sm" variant="destructive" onClick={() => bulk("delete")}><Trash2 className="h-4 w-4 mr-1" />Delete</Button>
            </div>
          )}
        </div>

        <TabsContent value={tab}>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground text-xs uppercase">
                  <tr>
                    <th className="p-3 text-left w-8"><Checkbox checked={selected.length > 0 && selected.length === rows.length} onCheckedChange={toggleAll} /></th>
                    <th className="p-3 text-left">Title</th>
                    <th className="p-3 text-left">Status</th>
                    <th className="p-3 text-right">Views</th>
                    <th className="p-3 text-right">Likes</th>
                    <th className="p-3 text-left">Created</th>
                    <th className="p-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No items match your filters.</td></tr>
                  )}
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t hover:bg-muted/30">
                      <td className="p-3"><Checkbox checked={selected.includes(r.id)} onCheckedChange={() => toggle(r.id)} /></td>
                      <td className="p-3 font-medium truncate max-w-[240px]">{r.title}</td>
                      <td className="p-3"><Badge variant="secondary" className="text-[10px] uppercase">{r.status ?? "published"}</Badge></td>
                      <td className="p-3 text-right tabular-nums">{r.views_count ?? r.preview_count ?? 0}</td>
                      <td className="p-3 text-right tabular-nums">{r.likes_count ?? r.like_count ?? 0}</td>
                      <td className="p-3 text-muted-foreground text-xs">{r.created_at?.slice(0, 10)}</td>
                      <td className="p-3 text-right">
                        <Button variant="ghost" size="icon" title="Analytics"><BarChart3 className="h-4 w-4" /></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
