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

export const useSyllabusSubjects = (classLevel?: string) => {
  const [subjects, setSubjects] = useState<SyllabusSubject[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!classLevel) { setSubjects([]); return; }
    setLoading(true);
    (supabase as any)
      .from("syllabus_subjects")
      .select("id, class_level, name, display_order")
      .eq("class_level", classLevel)
      .order("display_order")
      .then(({ data }: any) => {
        setSubjects((data as SyllabusSubject[]) || []);
        setLoading(false);
      });
  }, [classLevel]);

  return { subjects, loading };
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
