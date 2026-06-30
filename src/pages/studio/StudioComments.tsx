import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Trash2, EyeOff, Eye } from "lucide-react";

interface CommentRow {
  id: string;
  source: "video" | "anthem";
  content: string;
  created_at: string;
  user_id: string;
  parent_id?: string | null;
  parent_title?: string;
  is_hidden: boolean;
  profile?: { first_name?: string; last_name?: string; avatar_url?: string };
}

export default function StudioComments() {
  const { scopeOwnerId } = useStudioChannel();
  const qc = useQueryClient();

  const { data: rows = [] } = useQuery<CommentRow[]>({
    queryKey: ["studio-comments-v2", scopeOwnerId],
    enabled: !!scopeOwnerId,
    queryFn: async () => {
      const [{ data: vids }, { data: ans }] = await Promise.all([
        supabase.from("videos").select("id,title").eq("user_id", scopeOwnerId!),
        supabase.from("anthems").select("id,title").eq("uploader_id", scopeOwnerId!),
      ]);
      const vIds = (vids ?? []).map((v: any) => v.id);
      const aIds = (ans ?? []).map((a: any) => a.id);
      const vMap = new Map((vids ?? []).map((v: any) => [v.id, v.title]));
      const aMap = new Map((ans ?? []).map((a: any) => [a.id, a.title]));

      const [vc, ac] = await Promise.all([
        vIds.length
          ? supabase.from("video_comments")
              .select("id,content,created_at,user_id,video_id,is_hidden,profiles:user_id(first_name,last_name,avatar_url)")
              .in("video_id", vIds).order("created_at", { ascending: false }).limit(100)
          : Promise.resolve({ data: [] as any[] }),
        aIds.length
          ? supabase.from("anthem_comments")
              .select("id,content,created_at,user_id,anthem_id,is_hidden,profiles:user_id(first_name,last_name,avatar_url)")
              .in("anthem_id", aIds).order("created_at", { ascending: false }).limit(100)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const out: CommentRow[] = [
        ...((vc.data ?? []) as any[]).map((c: any) => ({
          id: c.id, source: "video" as const, content: c.content, created_at: c.created_at,
          user_id: c.user_id, parent_id: c.video_id, parent_title: vMap.get(c.video_id) as string,
          is_hidden: !!c.is_hidden, profile: c.profiles,
        })),
        ...((ac.data ?? []) as any[]).map((c: any) => ({
          id: c.id, source: "anthem" as const, content: c.content, created_at: c.created_at,
          user_id: c.user_id, parent_id: c.anthem_id, parent_title: aMap.get(c.anthem_id) as string,
          is_hidden: !!c.is_hidden, profile: c.profiles,
        })),
      ].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));

      return out;
    },
  });

  // Realtime — refetch when new comments arrive on owned content.
  useEffect(() => {
    if (!scopeOwnerId) return;
    const ch = supabase.channel(`studio-comments-${scopeOwnerId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "video_comments" }, () => qc.invalidateQueries({ queryKey: ["studio-comments-v2", scopeOwnerId] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "anthem_comments" }, () => qc.invalidateQueries({ queryKey: ["studio-comments-v2", scopeOwnerId] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [scopeOwnerId, qc]);

  const table = (s: CommentRow["source"]) => s === "video" ? "video_comments" : "anthem_comments";

  const toggleHide = async (c: CommentRow) => {
    const { error } = await supabase.from(table(c.source)).update({ is_hidden: !c.is_hidden }).eq("id", c.id);
    if (error) toast.error(error.message);
    else { toast.success(c.is_hidden ? "Comment shown" : "Comment hidden"); qc.invalidateQueries({ queryKey: ["studio-comments-v2", scopeOwnerId] }); }
  };

  const del = async (c: CommentRow) => {
    const { error } = await supabase.from(table(c.source)).delete().eq("id", c.id);
    if (error) toast.error(error.message);
    else { toast.success("Comment deleted"); qc.invalidateQueries({ queryKey: ["studio-comments-v2", scopeOwnerId] }); }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Comments</h1>
        <p className="text-sm text-muted-foreground">Moderate comments across your videos and anthems. Hidden comments stay in the database but disappear from public view.</p>
      </div>
      <Card>
        {rows.length === 0 && <div className="p-8 text-center text-sm text-muted-foreground">No comments yet.</div>}
        <ul className="divide-y">
          {rows.map((c) => {
            const name = [c.profile?.first_name, c.profile?.last_name].filter(Boolean).join(" ") || "User";
            return (
              <li key={`${c.source}:${c.id}`} className="p-4 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-[10px] uppercase">{c.source}</Badge>
                    {name} on <span className="font-medium text-foreground truncate">{c.parent_title}</span>
                    {c.is_hidden && <Badge variant="secondary" className="text-[10px]">Hidden</Badge>}
                  </div>
                  <div className="text-sm mt-1 whitespace-pre-wrap">{c.content}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="icon" onClick={() => toggleHide(c)} title={c.is_hidden ? "Show" : "Hide"}>
                    {c.is_hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => del(c)} title="Delete">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
