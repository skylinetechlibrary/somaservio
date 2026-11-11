import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface UploaderProfile {
  id: string;
  first_name: string;
  last_name: string;
  avatar_url?: string;
  is_verified?: boolean;
}

/** Uploader names/photos for Library-style resource cards, in one batched read. */
export function useUploaderProfiles(ids: Array<string | null | undefined>, enabled = true) {
  const unique = Array.from(new Set(ids.filter(Boolean) as string[])).sort();
  return useQuery({
    queryKey: ["uploader-profiles", unique.join(",")],
    enabled: enabled && unique.length > 0,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    queryFn: async (): Promise<Record<string, UploaderProfile>> => {
      const { data } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, avatar_url, is_verified")
        .in("id", unique.slice(0, 200));
      const map: Record<string, UploaderProfile> = {};
      for (const p of (data as any[]) || []) {
        map[p.id] = { id: p.id, first_name: p.first_name || "", last_name: p.last_name || "", avatar_url: p.avatar_url || undefined, is_verified: !!p.is_verified };
      }
      return map;
    },
  });
}

/** Fallback card identity when only a display name is known. */
export function profileFromName(id: string | null | undefined, name: string): UploaderProfile | undefined {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return undefined;
  return { id: id || "", first_name: parts[0], last_name: parts.slice(1).join(" ") || " " };
}
