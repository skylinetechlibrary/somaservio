import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Country -> Education Level -> Curriculum -> Class -> Subject
 * Every lookup is ID-based and driven entirely by database configuration.
 * Nothing here is hard-coded to Uganda.
 */

export interface Country {
  id: string;
  code: string;
  name: string;
  flag_emoji: string | null;
  dial_code: string | null;
  is_active: boolean;
  display_order: number;
}

export interface EducationLevelRow {
  id: string;
  name: string;
  display_order: number;
  is_active: boolean;
}

export interface Curriculum {
  id: string;
  country_id: string;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  display_order: number;
}

export interface CurriculumClass {
  id: string;
  curriculum_id: string;
  education_level: string;
  code: string;
  name: string;
  short_name?: string | null;
  legacy_class_level: string | null;
  display_order: number;
  is_active: boolean;
}

export interface CurriculumSubject {
  id: string;
  curriculum_id: string;
  curriculum_class_id: string;
  name: string;
  code: string | null;
  syllabus_subject_id: string | null;
  display_order: number;
  is_active: boolean;
}

const db = supabase as any;

/** All active countries. */
export const useCountries = () => {
  const [countries, setCountries] = useState<Country[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const { data } = await db
        .from("countries")
        .select("*")
        .eq("is_active", true)
        .order("display_order")
        .order("name");
      if (!alive) return;
      setCountries((data as Country[]) || []);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  return { countries, loading };
};

/** Education levels catalogue (DB-driven, keeps the existing text keys). */
export const useEducationLevels = () => {
  const [levels, setLevels] = useState<EducationLevelRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const { data } = await db
        .from("education_levels")
        .select("*")
        .eq("is_active", true)
        .order("display_order");
      if (!alive) return;
      setLevels((data as EducationLevelRow[]) || []);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  return { levels, loading };
};

/**
 * Education levels the SOMA admin configured for a specific country.
 * Falls back to the global catalogue when a country has no configuration yet,
 * so no existing signup flow can ever end up with an empty dropdown.
 */
export const useCountryEducationLevels = (countryId?: string | null) => {
  const { levels: allLevels, loading: loadingAll } = useEducationLevels();
  const [levelIds, setLevelIds] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!countryId) { setLevelIds(null); return; }
    setLoading(true);
    void (async () => {
      const { data } = await db
        .from("country_education_levels")
        .select("education_level, display_order")
        .eq("country_id", countryId)
        .eq("is_active", true)
        .order("display_order");
      if (!alive) return;
      const ids = ((data as any[]) || []).map((r) => r.education_level as string);
      setLevelIds(ids.length ? ids : null);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [countryId]);

  const levels = useMemo(() => {
    if (!levelIds) return allLevels;
    const order = new Map(levelIds.map((id, i) => [id, i]));
    return allLevels
      .filter((l) => order.has(l.id))
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }, [allLevels, levelIds]);

  return { levels, loading: loading || loadingAll };
};

/**
 * Curricula configured by the SOMA admin for a country (optionally narrowed
 * to a single education level), plus the configured default curriculum.
 */
export const useCurricula = (countryId?: string | null, educationLevel?: string | null) => {
  const [curricula, setCurricula] = useState<Curriculum[]>([]);
  const [defaultCurriculumId, setDefaultCurriculumId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!countryId) { setCurricula([]); setDefaultCurriculumId(null); return; }
    setLoading(true);

    let ids: string[] | null = null;
    if (educationLevel) {
      const { data: avail } = await db
        .from("curriculum_education_levels")
        .select("curriculum_id")
        .eq("education_level", educationLevel);
      ids = ((avail as any[]) || []).map((r) => r.curriculum_id);
    }

    let query = db
      .from("curricula")
      .select("*")
      .eq("country_id", countryId)
      .eq("is_active", true)
      .order("display_order")
      .order("name");
    if (ids) query = query.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);

    const [{ data }, defRes] = await Promise.all([
      query,
      educationLevel
        ? db
            .from("curriculum_defaults")
            .select("curriculum_id")
            .eq("country_id", countryId)
            .eq("education_level", educationLevel)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    setCurricula((data as Curriculum[]) || []);
    setDefaultCurriculumId((defRes as any)?.data?.curriculum_id ?? null);
    setLoading(false);
  }, [countryId, educationLevel]);

  useEffect(() => { void load(); }, [load]);

  return { curricula, defaultCurriculumId, loading, refresh: load };
};

/**
 * Education levels attached (by the SOMA admin) to a specific curriculum,
 * narrowed to the levels enabled for the country. Used by the signup flow
 * where the order is Country -> Curriculum -> Education Level.
 * Falls back to the country levels when a curriculum has no explicit mapping.
 */
export const useCurriculumEducationLevels = (
  countryId?: string | null,
  curriculumId?: string | null,
) => {
  const { levels: countryLevels, loading: loadingCountry } = useCountryEducationLevels(countryId);
  const [curriculumLevels, setCurriculumLevels] = useState<EducationLevelRow[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!curriculumId) { setCurriculumLevels(null); setLoading(false); return; }
    setLoading(true);
    void (async () => {
      const { data } = await db
        .from("curriculum_education_levels")
        .select("education_level, education_levels!inner(id, name, display_order, is_active)")
        .eq("curriculum_id", curriculumId);
      if (!alive) return;
      const rows = ((data as any[]) || [])
        .map((r) => r.education_levels as EducationLevelRow | null)
        .filter((level): level is EducationLevelRow => Boolean(level))
        .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name));
      // No mapping configured for this curriculum yet -> fall back to the
      // country/global catalogue so the dropdown is never empty.
      setCurriculumLevels(rows.length ? rows : null);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [curriculumId]);

  // A curriculum mapping is the authoritative source. Do not intersect it with
  // the country/global active catalogue: that previously hid valid admin-set
  // levels such as Primary and Cambridge Early Years.
  const levels = curriculumLevels ?? countryLevels;

  return { levels, loading: loading || loadingCountry };
};

/** Classes belonging to a curriculum (optionally filtered by education level). */

export const useCurriculumClasses = (curriculumId?: string | null, educationLevel?: string | null) => {
  const [classes, setClasses] = useState<CurriculumClass[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!curriculumId) { setClasses([]); return; }
    setLoading(true);
    let query = db
      .from("curriculum_classes")
      .select("*")
      .eq("curriculum_id", curriculumId)
      .eq("is_active", true)
      .order("display_order");
    if (educationLevel) query = query.eq("education_level", educationLevel);
    const { data } = await query;
    setClasses((data as CurriculumClass[]) || []);
    setLoading(false);
  }, [curriculumId, educationLevel]);

  useEffect(() => { void load(); }, [load]);

  return { classes, loading, refresh: load };
};

/** Subjects for a curriculum class (never mixes curricula). */
export const useCurriculumSubjects = (curriculumClassId?: string | null) => {
  const [subjects, setSubjects] = useState<CurriculumSubject[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!curriculumClassId) { setSubjects([]); return; }
    setLoading(true);
    const { data } = await db
      .from("curriculum_subjects")
      .select("*")
      .eq("curriculum_class_id", curriculumClassId)
      .eq("is_active", true)
      .order("display_order")
      .order("name");
    setSubjects((data as CurriculumSubject[]) || []);
    setLoading(false);
  }, [curriculumClassId]);

  useEffect(() => { void load(); }, [load]);

  return { subjects, loading, refresh: load };
};

/** Curricula configured for a specific school (max 3, admin-controlled). */
export const useSchoolCurricula = (schoolId?: string | null) => {
  const [curricula, setCurricula] = useState<Curriculum[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!schoolId) { setCurricula([]); return; }
    setLoading(true);
    const { data } = await db
      .from("school_curricula")
      .select("curriculum_id, is_primary, curricula:curriculum_id (*)")
      .eq("school_id", schoolId);
    setCurricula(((data as any[]) || []).map((r) => r.curricula).filter(Boolean));
    setLoading(false);
  }, [schoolId]);

  useEffect(() => { void load(); }, [load]);

  return { curricula, loading, refresh: load };
};

/** The signed-in user's country + preferred curriculum. */
export const useMyCurriculumContext = () => {
  const [loading, setLoading] = useState(true);
  const [countryId, setCountryId] = useState<string | null>(null);
  const [curriculumId, setCurriculumId] = useState<string | null>(null);
  const [educationLevel, setEducationLevel] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    const { data } = await db
      .from("profiles")
      .select("country_id, curriculum_id, education_level")
      .eq("id", user.id)
      .maybeSingle();
    setCountryId(data?.country_id ?? null);
    setCurriculumId(data?.curriculum_id ?? null);
    setEducationLevel(data?.education_level ?? null);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = useCallback(async (patch: { country_id?: string | null; curriculum_id?: string | null }) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await db.from("profiles").update(patch).eq("id", user.id);
    if (patch.country_id !== undefined) setCountryId(patch.country_id);
    if (patch.curriculum_id !== undefined) setCurriculumId(patch.curriculum_id);
  }, []);

  return { loading, countryId, curriculumId, educationLevel, save, refresh: load };
};

/**
 * Resolves the curriculum a viewer should see by default:
 * the user's own preference, else the admin default for country + level.
 */
export const useDefaultCurriculum = (countryId?: string | null, educationLevel?: string | null) => {
  const { curriculumId: myCurriculum } = useMyCurriculumContext();
  const { curricula, defaultCurriculumId } = useCurricula(countryId, educationLevel);

  return useMemo(() => {
    const available = new Set(curricula.map((c) => c.id));
    if (myCurriculum && available.has(myCurriculum)) return myCurriculum;
    if (defaultCurriculumId && available.has(defaultCurriculumId)) return defaultCurriculumId;
    return curricula[0]?.id ?? null;
  }, [curricula, defaultCurriculumId, myCurriculum]);
};
