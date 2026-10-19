import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// Reuses the same saved_videos records and user-scoped actions as Videos.
export function useProfileVideoBookmarks(userId?: string) {
  const queryClient = useQueryClient();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const queryKey = ["profile-video-bookmarks", userId];
  const { data: savedIds = [] } = useQuery({
    queryKey,
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase.from("saved_videos").select("video_id").eq("user_id", userId);
      if (error) throw error;
      return (data || []).map((row) => row.video_id);
    },
  });

  const toggle = async (videoId: string) => {
    if (!userId || pendingId) return;
    const isSaved = savedIds.includes(videoId);
    setPendingId(videoId);
    try {
      const { error } = isSaved
        ? await supabase.from("saved_videos").delete().eq("video_id", videoId).eq("user_id", userId)
        : await supabase.from("saved_videos").insert({ video_id: videoId, user_id: userId });
      if (error) throw error;
      queryClient.setQueryData<string[]>(queryKey, (previous = []) =>
        isSaved ? previous.filter((id) => id !== videoId) : [...previous, videoId],
      );
      toast.success(isSaved ? "Removed from saved" : "Saved!");
    } catch {
      toast.error("Could not update saved video");
    } finally {
      setPendingId(null);
    }
  };
  return { savedIds, pendingId, toggle };
}