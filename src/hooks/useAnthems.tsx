import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Anthem {
  id: string;
  title: string;
  category: string;
  region: string | null;
  tribe_or_kingdom: string | null;
  language: string | null;
  cover_url: string | null;
  audio_url: string;
  video_url: string | null;
  lyrics: string | null;
  translation: string | null;
  meaning: string | null;
  duration_seconds: number | null;
  uploader_id: string | null;
  is_published: boolean;
  views: number;
  likes_count: number;
  downloads_count: number;
  created_at: string;
}

export const ANTHEM_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "national", label: "National" },
  { id: "kingdom_tribe", label: "Kingdoms & Tribes" },
  { id: "school", label: "Schools" },
  { id: "traditional", label: "Traditional" },
  { id: "religious", label: "Religious" },
  { id: "instrumental", label: "Instrumentals" },
  { id: "trending", label: "Trending" },
];

export function useAnthems(category: string = "all", search: string = "") {
  const [anthems, setAnthems] = useState<Anthem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    let q: any = (supabase as any).from("anthems").select("*").eq("is_published", true);
    if (category === "kingdom_tribe") {
      q = q.in("category", ["kingdom", "tribal", "kingdom_tribe"]);
    } else if (category !== "all" && category !== "trending") {
      q = q.eq("category", category);
    }
    if (category === "trending") q = q.order("views", { ascending: false });
    else q = q.order("created_at", { ascending: false });
    if (search.trim()) {
      const s = search.trim();
      q = q.or(`title.ilike.%${s}%,region.ilike.%${s}%,tribe_or_kingdom.ilike.%${s}%,language.ilike.%${s}%`);
    }
    const { data } = await q.limit(200);
    setAnthems((data as Anthem[]) ?? []);
    setLoading(false);
  }, [category, search]);

  useEffect(() => { void load(); }, [load]);

  return { anthems, loading, reload: load };
}

export async function toggleAnthemLike(anthemId: string, liked: boolean) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  if (liked) {
    await (supabase as any).from("anthem_likes").delete().eq("anthem_id", anthemId).eq("user_id", user.id);
  } else {
    await (supabase as any).from("anthem_likes").insert({ anthem_id: anthemId, user_id: user.id });
  }
  return !liked;
}

export async function toggleAnthemSave(anthemId: string, saved: boolean) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  if (saved) {
    await (supabase as any).from("anthem_saves").delete().eq("anthem_id", anthemId).eq("user_id", user.id);
  } else {
    await (supabase as any).from("anthem_saves").insert({ anthem_id: anthemId, user_id: user.id });
  }
  return !saved;
}

export function useUserAnthemFlags(anthemIds: string[]) {
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || anthemIds.length === 0) return;
      const [likeRes, saveRes] = await Promise.all([
        (supabase as any).from("anthem_likes").select("anthem_id").eq("user_id", user.id).in("anthem_id", anthemIds),
        (supabase as any).from("anthem_saves").select("anthem_id").eq("user_id", user.id).in("anthem_id", anthemIds),
      ]);
      if (!active) return;
      setLiked(new Set((likeRes.data ?? []).map((r: any) => r.anthem_id)));
      setSaved(new Set((saveRes.data ?? []).map((r: any) => r.anthem_id)));
    })();
    return () => { active = false; };
  }, [anthemIds.join(",")]);

  return { liked, saved, setLiked, setSaved };
}
