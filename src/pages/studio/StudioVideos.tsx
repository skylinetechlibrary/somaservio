import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { Plus, Video as VideoIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { Badge } from "@/components/ui/badge";

export default function StudioVideos() {
  const { channel } = useStudioChannel();
  const { data: videos = [] } = useQuery({
    queryKey: ["studio-videos-list", channel?.id],
    enabled: !!channel?.refId,
    refetchOnMount: true,
    queryFn: async () => {
      let q: any = supabase
        .from("videos")
        .select("id,title,thumbnail_url,status,visibility,views_count,likes_count,created_at,processing_status,school_id,user_id,deleted");
      if (channel?.type === "school") q = q.eq("school_id", channel.refId!);
      else if (channel?.type === "teacher") q = q.eq("school_id", channel.schoolId!).eq("user_id", channel.refId!);
      else q = q.eq("user_id", channel!.refId!);
      const { data, error } = await q.eq("deleted", false).order("created_at", { ascending: false });
      if (error) { console.error("[StudioVideos] query failed:", error); throw error; }
      return data ?? [];
    },
  });


  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Videos</h1>
          <p className="text-sm text-muted-foreground">Upload and manage your video content.</p>
        </div>
        <Button asChild><Link to="/studio/videos/upload"><Plus className="h-4 w-4 mr-1" />Upload video</Link></Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {videos.length === 0 && (
          <Card className="p-10 col-span-full text-center">
            <VideoIcon className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
            <div className="font-medium mb-1">No videos yet</div>
            <div className="text-sm text-muted-foreground mb-4">Upload your first video to start growing your channel.</div>
            <Button asChild><Link to="/studio/videos/upload"><Plus className="h-4 w-4 mr-1" />Upload video</Link></Button>
          </Card>
        )}
        {videos.map((v: any) => (
          <Card key={v.id} className="overflow-hidden hover:shadow-md transition-shadow">
            <div className="aspect-video bg-muted relative">
              {v.thumbnail_url && <img src={v.thumbnail_url} alt={v.title} className="w-full h-full object-cover" loading="lazy" />}
              {v.processing_status && v.processing_status !== "ready" && (
                <Badge className="absolute top-2 left-2 bg-black/70 text-white">{v.processing_status}</Badge>
              )}
            </div>
            <div className="p-3">
              <div className="font-medium text-sm truncate">{v.title}</div>
              <div className="flex items-center justify-between mt-1 text-xs text-muted-foreground">
                <span>{v.views_count ?? 0} views</span>
                <Badge variant="secondary" className="text-[10px]">{v.status ?? "published"}</Badge>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
