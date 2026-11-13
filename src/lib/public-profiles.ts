import { supabase } from "@/integrations/supabase/client";

/**
 * Public display fields of other members. Direct `profiles` reads are limited
 * to the signed-in member's own row (and admins), so cross-member names,
 * photos and bios come from the whitelisted `get_profiles_by_ids` RPC.
 * `email` is only filled for the member themself, admins and managers of a
 * school the member belongs to or was invited to; it is null otherwise.
 */
export type PublicProfile = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  username: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  bio: string | null;
  is_verified: boolean | null;
  created_at: string | null;
  title_at_workplace: string | null;
  school_or_workplace: string | null;
  qualification: string | null;
  subject: string | null;
  teaching_experience: string | null;
  email: string | null;
};

const BATCH = 500;

export async function fetchPublicProfiles(
  ids: ReadonlyArray<string | null | undefined>,
  signal?: AbortSignal,
): Promise<{ data: PublicProfile[]; error: unknown }> {
  const unique = Array.from(new Set(ids.filter((id): id is string => !!id)));
  if (unique.length === 0) return { data: [], error: null };
  const out: PublicProfile[] = [];
  for (let i = 0; i < unique.length; i += BATCH) {
    let query = (supabase as any).rpc("get_profiles_by_ids", { _ids: unique.slice(i, i + BATCH) });
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) return { data: out, error };
    out.push(...((data as PublicProfile[]) ?? []));
  }
  return { data: out, error: null };
}

export async function fetchPublicProfile(
  id: string | null | undefined,
  signal?: AbortSignal,
): Promise<{ data: PublicProfile | null; error: unknown }> {
  if (!id) return { data: null, error: null };
  const { data, error } = await fetchPublicProfiles([id], signal);
  return { data: data[0] ?? null, error };
}

export async function fetchPublicProfileMap(
  ids: ReadonlyArray<string | null | undefined>,
  signal?: AbortSignal,
): Promise<Map<string, PublicProfile>> {
  const { data } = await fetchPublicProfiles(ids, signal);
  return new Map(data.map((p) => [p.id, p]));
}

export type ProfileSearchResult = Pick<PublicProfile, "id" | "first_name" | "last_name" | "avatar_url" | "is_verified">;

/** Name search for people pickers; returns names and photos only. */
export async function searchPublicProfiles(term: string, limit = 8): Promise<ProfileSearchResult[]> {
  const q = term.trim();
  if (q.length < 2) return [];
  const { data, error } = await (supabase as any).rpc("search_public_profiles", { _q: q, _limit: limit });
  if (error) return [];
  return (data as ProfileSearchResult[]) ?? [];
}
