import { supabase } from "@/integrations/supabase/client";

export interface SchoolEngagement {
  average_rating: number;
  ratings_count: number;
  followers_count: number;
}

const EMPTY: SchoolEngagement = { average_rating: 0, ratings_count: 0, followers_count: 0 };

/**
 * Public rating averages and follower totals for schools. Individual ratings
 * and follows are private, so totals come from a counts-only database function.
 */
export async function fetchSchoolEngagement(
  schoolIds: string[],
  signal?: AbortSignal,
): Promise<Map<string, SchoolEngagement>> {
  const map = new Map<string, SchoolEngagement>();
  const ids = Array.from(new Set(schoolIds.filter(Boolean)));
  if (ids.length === 0) return map;
  let query = supabase.rpc("get_school_engagement_stats", { _school_ids: ids });
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) {
    console.error("Error fetching school stats:", error);
    return map;
  }
  for (const row of (data || []) as any[]) {
    map.set(row.school_id, {
      average_rating: Number(row.average_rating) || 0,
      ratings_count: Number(row.ratings_count) || 0,
      followers_count: Number(row.followers_count) || 0,
    });
  }
  return map;
}

export const schoolEngagementOf = (map: Map<string, SchoolEngagement>, id: string): SchoolEngagement =>
  map.get(id) ?? EMPTY;
