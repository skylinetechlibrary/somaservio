import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CLASS_LEVELS, CLASS_LEVELS_BY_EDUCATION } from "@/lib/constants";

export interface LevelClass {
  id: string;
  name: string;
  /** Admin-edited abbreviation, e.g. P.1 — shown on phones. */
  shortName?: string | null;
}

/** Class ids that exist in the legacy `class_level` Postgres enum. */
export const ENUM_CLASS_IDS = new Set<string>(CLASS_LEVELS.map((c) => c.id));

/**
 * Classes available for a curriculum + education level.
 *
 * Admin-managed `curriculum_classes` is the source of truth so newly added
 * education levels (e.g. Cambridge Primary) show their classes everywhere.
 * Falls back to the built-in constants only when the DB has no configuration.
 */
export const useLevelClasses = (
  curriculumId?: string | null,
  educationLevel?: string | null,
) => {
  const [rows, setRows] = useState<LevelClass[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!curriculumId || !educationLevel) { setRows(null); return; }
    setLoading(true);
    void (async () => {
      const { data } = await (supabase as any)
        .from("curriculum_classes")
        .select("code, name, short_name, legacy_class_level, display_order")
        .eq("curriculum_id", curriculumId)
        .eq("education_level", educationLevel)
        .eq("is_active", true)
        .order("display_order");
      if (!alive) return;
      const mapped: LevelClass[] = ((data as any[]) || []).map((r) => ({
        id: (r.legacy_class_level || r.code) as string,
        name: r.name as string,
        shortName: (r.short_name as string | null) || null,
      }));
      setRows(mapped.length ? mapped : null);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [curriculumId, educationLevel]);

  const fallback = useMemo<LevelClass[]>(() => {
    const preset = educationLevel
      ? (CLASS_LEVELS_BY_EDUCATION as Record<string, readonly { id: string; name: string }[]>)[educationLevel]
      : undefined;
    return preset ? preset.map((c) => ({ id: c.id, name: c.name })) : [];
  }, [educationLevel]);

  return { classes: rows ?? fallback, loading, fromDatabase: !!rows };
};

export default useLevelClasses;
