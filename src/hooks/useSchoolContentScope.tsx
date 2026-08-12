import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePublishTargets } from "./usePublishTargets";

export type ContentScope = "mine" | "schools";

/**
 * Scope helper for Studio content lists.
 *
 * "mine"    → personal content only (school_id / published_school_id IS NULL)
 * "schools" → content the user published on behalf of a school they are
 *             currently authorized for (optionally filtered to one school).
 */
export function useSchoolContentScope() {
  const { targets, hasSchoolTargets, loading } = usePublishTargets();
  const [scope, setScope] = useState<ContentScope>("mine");
  const [schoolFilter, setSchoolFilter] = useState<string>("all");

  const schools = useMemo(
    () => targets.filter((t) => !!t.schoolId) as Array<{ schoolId: string; name: string }>,
    [targets],
  );

  const schoolIds = useMemo(
    () => (schoolFilter === "all" ? schools.map((s) => s.schoolId) : [schoolFilter]),
    [schools, schoolFilter],
  );

  const schoolNameById = useMemo(() => {
    const m: Record<string, string> = {};
    schools.forEach((s) => { m[s.schoolId] = s.name; });
    return m;
  }, [schools]);

  return {
    loading,
    scope: hasSchoolTargets ? scope : "mine",
    setScope,
    schoolFilter,
    setSchoolFilter,
    schools,
    schoolIds,
    schoolNameById,
    hasSchoolTargets,
    /** stable key fragment for react-query */
    key: `${hasSchoolTargets ? scope : "mine"}:${schoolFilter}:${schoolIds.join(",")}`,
  };
}

/** Resolves uploader display names for "By: <name>" attribution. */
export function useUploaderNames(userIds: Array<string | null | undefined>) {
  const ids = useMemo(
    () => Array.from(new Set(userIds.filter(Boolean) as string[])).sort(),
    [userIds],
  );

  const { data } = useQuery({
    queryKey: ["uploader-names", ids.join(",")],
    enabled: ids.length > 0,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, title_at_workplace")
        .in("id", ids);
      const map: Record<string, string> = {};
      (data || []).forEach((p: any) => {
        const name = `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim();
        map[p.id] = p.title_at_workplace ? `${p.title_at_workplace} ${name}`.trim() : name;
      });
      return map;
    },
  });

  return data ?? {};
}
