import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Trash2, EyeOff, Eye } from "lucide-react";
import { useCreatorUpload } from "@/components/creator/CreatorUploadProvider";
import { useCurrentUserId } from "@/hooks/useCreatorDashboard";
import { fetchPublicProfileMap } from "@/lib/public-profiles";

const HIDE_LIMIT = 6;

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
  const { scopeOwnerId: channelOwnerId } = useStudioChannel();
  // In the creator portal moderation is always for the signed-in creator's own videos.
  const inCreator = !!useCreatorUpload();
  const currentUserId = useCurrentUserId();
  const scopeOwnerId = inCreator ? currentUserId : channelOwnerId;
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
              .select("id,content,created_at,user_id,video_id,is_hidden")
              .in("video_id", vIds).order("created_at", { ascending: false }).limit(100)
          : Promise.resolve({ data: [] as any[] }),
        aIds.length
          ? supabase.from("anthem_comments")
              .select("id,content,created_at,user_id,anthem_id,is_hidden")
              .in("anthem_id", aIds).order("created_at", { ascending: false }).limit(100)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const authors = await fetchPublicProfileMap([
        ...((vc.data ?? []) as any[]).map((c: any) => c.user_id),
        ...((ac.data ?? []) as any[]).map((c: any) => c.user_id),
      ]);
      const out: CommentRow[] = [
        ...((vc.data ?? []) as any[]).map((c: any) => ({
          id: c.id, source: "video" as const, content: c.content, created_at: c.created_at,
          user_id: c.user_id, parent_id: c.video_id, parent_title: vMap.get(c.video_id) as string,
          is_hidden: !!c.is_hidden, profile: authors.get(c.user_id) ?? null,
        })),
        ...((ac.data ?? []) as any[]).map((c: any) => ({
          id: c.id, source: "anthem" as const, content: c.content, created_at: c.created_at,
          user_id: c.user_id, parent_id: c.anthem_id, parent_title: aMap.get(c.anthem_id) as string,
          is_hidden: !!c.is_hidden, profile: authors.get(c.user_id) ?? null,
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

  const hiddenPerVideo = new Map<string, number>();
  rows.forEach((r) => { if (r.source === "video" && r.is_hidden && r.parent_id) hiddenPerVideo.set(r.parent_id, (hiddenPerVideo.get(r.parent_id) ?? 0) + 1); });

  const toggleHide = async (c: CommentRow) => {
    if (c.source === "video") {
      // Server-enforced: only the video's creator, max 6 hidden comments per video.
      const { data, error } = await (supabase as any).rpc("set_video_comment_hidden", { p_comment_id: c.id, p_hidden: !c.is_hidden });
      if (error) { toast.error(error.message || "Could not update this comment"); return; }
      const count = (data as any[])?.[0]?.hidden_count;
      toast.success(c.is_hidden ? "Comment unhidden" : `Comment hidden${typeof count === "number" ? ` (${count}/${HIDE_LIMIT} on this video)` : ""}`);
    } else {
      const { error } = await supabase.from(table(c.source)).update({ is_hidden: !c.is_hidden }).eq("id", c.id);
      if (error) { toast.error(error.message); return; }
      toast.success(c.is_hidden ? "Comment unhidden" : "Comment hidden");
    }
    qc.invalidateQueries({ queryKey: ["studio-comments-v2", scopeOwnerId] });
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
        <p className="text-sm text-muted-foreground">Moderate comments across your videos and anthems. Hidden comments stay saved but disappear from public view. You can hide up to {HIDE_LIMIT} comments per video.</p>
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
                    {c.source === "video" && c.parent_id && (hiddenPerVideo.get(c.parent_id) ?? 0) > 0 && (
                      <span className="text-[10px]">{hiddenPerVideo.get(c.parent_id)}/{HIDE_LIMIT} hidden on this video</span>
                    )}
                  </div>
                  <div className="text-sm mt-1 whitespace-pre-wrap">{c.content}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="outline" size="sm" className="h-8 px-2.5" onClick={() => toggleHide(c)}>
                    {c.is_hidden ? <Eye className="mr-1 h-4 w-4" /> : <EyeOff className="mr-1 h-4 w-4" />}
                    {c.is_hidden ? "Unhide" : "Hide"}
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
