import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";

export default function StudioComments() {
  const { channel } = useStudioChannel();
  const ownerId = channel?.refId;
  const qc = useQueryClient();
  const { data: comments = [] } = useQuery({
    queryKey: ["studio-comments", ownerId],
    enabled: !!ownerId,
    queryFn: async () => {
      const { data: vids } = await supabase.from("videos").select("id,title").eq("user_id", ownerId!);
      const ids = (vids ?? []).map((v: any) => v.id);
      if (!ids.length) return [];
      const { data } = await supabase.from("video_comments").select("id, content, created_at, user_id, video_id, profiles:user_id(first_name,last_name,avatar_url)").in("video_id", ids).order("created_at", { ascending: false }).limit(100);
      const map = new Map(vids!.map((v: any) => [v.id, v.title]));
      return (data ?? []).map((c: any) => ({ ...c, video_title: map.get(c.video_id) }));
    },
  });

  const del = async (id: string) => {
    const { error } = await supabase.from("video_comments").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Comment deleted"); qc.invalidateQueries({ queryKey: ["studio-comments"] }); }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Comments</h1>
        <p className="text-sm text-muted-foreground">Moderate comments across your videos.</p>
      </div>
      <Card>
        {comments.length === 0 && <div className="p-8 text-center text-sm text-muted-foreground">No comments yet.</div>}
        <ul className="divide-y">
          {comments.map((c: any) => {
            const name = [c.profiles?.first_name, c.profiles?.last_name].filter(Boolean).join(" ") || "User";
            return (
              <li key={c.id} className="p-4 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-muted-foreground">{name} on <span className="font-medium text-foreground">{c.video_title}</span></div>
                  <div className="text-sm mt-1">{c.content}</div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => del(c.id)}><Trash2 className="h-4 w-4" /></Button>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
