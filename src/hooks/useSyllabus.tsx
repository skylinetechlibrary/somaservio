import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface SyllabusSubject {
  id: string;
  class_level: string;
  name: string;
  display_order: number;
}

export interface SyllabusTheme {
  id: string;
  subject_id: string;
  term: string;
  name: string;
  display_order: number;
}

export interface SyllabusTopic {
  id: string;
  subject_id: string;
  term: string;
  theme_id: string | null;
  name: string;
  display_order: number;
}

/**
 * Subjects for a class.
 *
 * Source of truth is the admin taxonomy: `curriculum_classes` → `curriculum_subjects`
 * (this covers admin-created classes such as "Primary Stage 1"). The legacy
 * `syllabus_subjects` table is merged in for the built-in class levels.
 */
export const useSyllabusSubjects = (classLevel?: string) => {
  const [subjects, setSubjects] = useState<SyllabusSubject[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!classLevel) { setSubjects([]); return; }
    let cancelled = false;
    setLoading(true);

    void (async () => {
      const merged = await fetchSubjectsForClasses([classLevel]);
      if (cancelled) return;
      setSubjects(merged);
      setLoading(false);
    })();

    return () => { cancelled = true; };
  }, [classLevel]);

  return { subjects, loading };
};

/**
 * Global subject resolver shared by library, videos, schools and upload forms.
 * Accepts library class levels and/or admin-created class codes.
 */
export const fetchSubjectsForClasses = async (classIds: string[]): Promise<SyllabusSubject[]> => {
  const ids = Array.from(new Set(classIds.filter(Boolean)));
  if (ids.length === 0) return [];

  const [legacyRes, classRes] = await Promise.all([
    (supabase as any)
      .from("syllabus_subjects")
      .select("id, class_level, name, display_order")
      .in("class_level", ids),
    (supabase as any)
      .from("curriculum_classes")
      .select("id, code, legacy_class_level")
      .eq("is_active", true)
      .or(`code.in.(${ids.join(",")}),legacy_class_level.in.(${ids.join(",")})`),
  ]);

  const out: SyllabusSubject[] = ((legacyRes.data as any[]) || []).map((r) => ({
    id: r.id,
    class_level: r.class_level,
    name: r.name,
    display_order: r.display_order ?? 0,
  }));

  const classRows = (classRes.data as any[]) || [];
  if (classRows.length > 0) {
    const { data: cs } = await (supabase as any)
      .from("curriculum_subjects")
      .select("id, curriculum_class_id, name, syllabus_subject_id, display_order")
      .in("curriculum_class_id", classRows.map((c) => c.id))
      .eq("is_active", true);

    const classById = new Map(classRows.map((c) => [c.id, c]));
    ((cs as any[]) || []).forEach((r) => {
      const cls = classById.get(r.curriculum_class_id);
      out.push({
        id: r.syllabus_subject_id || r.id,
        class_level: (cls?.legacy_class_level || cls?.code || "") as string,
        name: r.name,
        display_order: r.display_order ?? 0,
      });
    });
  }

  const seen = new Set<string>();
  return out
    .filter((s) => {
      const key = s.name.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (a.display_order - b.display_order) || a.name.localeCompare(b.name));
};


export const useSyllabusThemes = (subjectId?: string, term?: string) => {
  const [themes, setThemes] = useState<SyllabusTheme[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!subjectId || !term) { setThemes([]); return; }
    setLoading(true);
    (supabase as any)
      .from("syllabus_themes")
      .select("id, subject_id, term, name, display_order")
      .eq("subject_id", subjectId)
      .eq("term", term)
      .order("display_order")
      .then(({ data }: any) => {
        setThemes((data as SyllabusTheme[]) || []);
        setLoading(false);
      });
  }, [subjectId, term]);

  return { themes, loading, hasThemes: themes.length > 0 };
};

export const useSyllabusTopics = (subjectId?: string, term?: string, themeId?: string | null) => {
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!subjectId) { setTopics([]); return; }
    setLoading(true);
    let query = (supabase as any)
      .from("syllabus_topics")
      .select("id, subject_id, term, theme_id, name, display_order")
      .eq("subject_id", subjectId);

    // No term selected → show every topic in the subject.
    if (term) query = query.eq("term", term);


    if (themeId) {
      query = query.eq("theme_id", themeId);
    } else if (themeId === null) {
      query = query.is("theme_id", null);
    }

    query.order("display_order").then(({ data }: any) => {
      setTopics((data as SyllabusTopic[]) || []);
      setLoading(false);
    });
  }, [subjectId, term, themeId]);

  return { topics, loading };
};
