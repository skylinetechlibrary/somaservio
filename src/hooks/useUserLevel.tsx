import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { EducationLevel } from "@/lib/constants";

/**
 * Returns the signed-in user's education level (the platform-wide
 * isolation key). For anonymous users, returns null and `loading = false`.
 *
 * Use this hook to defensively re-filter any client-rendered list:
 * even though RLS enforces level isolation in the DB, the frontend
 * MUST drop mismatched rows that may have leaked through legacy
 * NULL-level rows or cached data.
 */
export const useUserLevel = () => {
  const [level, setLevel] = useState<EducationLevel | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          if (!cancelled) {
            setLevel(null);
            setLoading(false);
          }
          return;
        }
        const { data } = await supabase
          .from("profiles")
          .select("education_level")
          .eq("id", user.id)
          .maybeSingle();
        if (!cancelled) {
          setLevel((data?.education_level as EducationLevel) ?? null);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setLevel(null);
          setLoading(false);
        }
      }
    };

    load();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      load();
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  return { level, loading };
};

/**
 * Returns true when a row should be visible to a user with the given level.
 * Rows missing a level (legacy) and multi-level rows are considered visible.
 */
export const matchesUserLevel = (
  row: { education_level?: string | null; education_levels?: string[] | null; level?: string | null },
  userLevel: EducationLevel | null,
): boolean => {
  if (!userLevel) return true;
  const single = row.education_level ?? row.level ?? null;
  const multi = row.education_levels ?? null;
  if (single == null && (!multi || multi.length === 0)) return true; // legacy
  if (single && single === userLevel) return true;
  if (multi && multi.includes(userLevel)) return true;
  return false;
};
