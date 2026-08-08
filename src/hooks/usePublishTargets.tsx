import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type PublishTarget = {
  /** null = publish as My Profile (personal content) */
  schoolId: string | null;
  name: string;
  logoUrl?: string | null;
  role?: string | null;
};

export const PERSONAL_TARGET: PublishTarget = { schoolId: null, name: "My Profile" };

/**
 * Publish-As targets for the signed-in user.
 *
 * Only schools where the user currently holds an ACTIVE authorized relationship
 * (owner / administrator / teacher / staff) AND the school is approved + active
 * are returned. This mirrors the backend `can_publish_for_school()` guard, so a
 * relationship that ends makes the school disappear from the list automatically.
 *
 * The dropdown is convenience only — the database still validates every insert.
 */
export function usePublishTargets() {
  const [targets, setTargets] = useState<PublishTarget[]>([PERSONAL_TARGET]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth?.user?.id;
    if (!uid) {
      setTargets([PERSONAL_TARGET]);
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from("school_members")
      .select("role, school_id, schools:school_id(id,name,logo_url,status,is_active)")
      .eq("user_id", uid)
      .eq("status", "active")
      .in("role", ["owner", "administrator", "teacher", "staff"]);

    const seen = new Set<string>();
    const schools: PublishTarget[] = [];
    for (const row of (data || []) as any[]) {
      const s = row.schools;
      if (!s || s.status !== "approved" || s.is_active === false) continue;
      if (seen.has(s.id)) continue;
      seen.add(s.id);
      schools.push({ schoolId: s.id, name: s.name, logoUrl: s.logo_url, role: row.role });
    }
    schools.sort((a, b) => a.name.localeCompare(b.name));

    setTargets([PERSONAL_TARGET, ...schools]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return {
    targets,
    loading,
    /** true when the user has at least one school they may publish under */
    hasSchoolTargets: targets.length > 1,
    refresh: load,
  };
}
