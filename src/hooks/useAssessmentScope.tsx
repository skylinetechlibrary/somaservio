import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  groupByName, matchCurriculumClasses,
  type CurriculumClassLite, type NamedOption, type SchoolClassLite,
} from "@/lib/assessment-scope";

const db = supabase as any;
const STALE = 5 * 60 * 1000;
const uniq = (v: Array<string | null | undefined>) => Array.from(new Set(v.filter((x): x is string => !!x)));

export interface ScopeClass extends SchoolClassLite {
  subject_ids?: string[] | null;
}

/**
 * Dependent curriculum options for teacher assignment/exam forms:
 * class → subjects (admin curriculum + school subjects), then subject + term
 * → themes, then subject + term + theme → topics.
 */
export function useAssessmentScope(opts: {
  schoolId: string | null;
  classes: ScopeClass[];
  subject: string;
  /** "" or "all" for every term, otherwise a syllabus term id such as term_1. */
  term: string;
  theme: string;
}) {
  const { schoolId, classes, subject, term, theme } = opts;

  const base = useQuery({
    queryKey: ["assessment-scope-base", schoolId],
    enabled: !!schoolId,
    staleTime: STALE,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const [sc, cc] = await Promise.all([
        db.from("school_curricula").select("curriculum_id").eq("school_id", schoolId),
        db.from("curriculum_classes").select("id, curriculum_id, code, name, legacy_class_level").eq("is_active", true),
      ]);
      return {
        schoolCurriculumIds: uniq(((sc.data as any[]) || []).map((r) => r.curriculum_id)),
        curriculumClasses: ((cc.data as CurriculumClassLite[]) || []),
      };
    },
  });

  const matched = useMemo(() => {
    if (!base.data) return [] as CurriculumClassLite[];
    const map = new Map<string, CurriculumClassLite>();
    for (const c of classes) {
      for (const m of matchCurriculumClasses(c, base.data.curriculumClasses, base.data.schoolCurriculumIds)) map.set(m.id, m);
    }
    return Array.from(map.values());
  }, [base.data, classes]);

  const curriculumClassIds = matched.map((m) => m.id).sort();
  const legacyLevels = uniq([...matched.map((m) => m.legacy_class_level), ...classes.map((c) => c.class_level)]).sort();
  const schoolSubjectIds = uniq(classes.flatMap((c) => c.subject_ids ?? [])).sort();

  const subjectsQ = useQuery({
    queryKey: ["assessment-scope-subjects", schoolId, curriculumClassIds, legacyLevels, schoolSubjectIds],
    enabled: !!base.data,
    staleTime: STALE,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<NamedOption[]> => {
      const empty = Promise.resolve({ data: [] });
      const [cs, ss, sch] = await Promise.all([
        curriculumClassIds.length
          ? db.from("curriculum_subjects").select("name, syllabus_subject_id, display_order").in("curriculum_class_id", curriculumClassIds).eq("is_active", true)
          : empty,
        legacyLevels.length
          ? db.from("syllabus_subjects").select("id, name, display_order").in("class_level", legacyLevels)
          : empty,
        schoolSubjectIds.length
          ? db.from("school_subjects").select("name, syllabus_subject_id, display_order").in("id", schoolSubjectIds).eq("is_active", true)
          : empty,
      ]);
      return groupByName([
        ...((ss.data as any[]) || []).map((r) => ({ name: r.name, id: r.id, order: r.display_order })),
        ...((cs.data as any[]) || []).map((r) => ({ name: r.name, id: r.syllabus_subject_id, order: r.display_order })),
        ...((sch.data as any[]) || []).map((r) => ({ name: r.name, id: r.syllabus_subject_id, order: r.display_order ?? 999 })),
      ]);
    },
  });

  const subjects = subjectsQ.data ?? [];
  const subjectIds = (subjects.find((s) => s.name === subject)?.ids ?? []).slice().sort();
  const termId = term && term !== "all" ? term : "";

  const themesQ = useQuery({
    queryKey: ["assessment-scope-themes", subjectIds, termId],
    enabled: subjectIds.length > 0,
    staleTime: STALE,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<NamedOption[]> => {
      let q = db.from("syllabus_themes").select("id, name, display_order").in("subject_id", subjectIds);
      if (termId) q = q.eq("term", termId);
      const { data } = await q.order("display_order");
      return groupByName(((data as any[]) || []).map((r) => ({ name: r.name, id: r.id, order: r.display_order })));
    },
  });

  const themes = subjectIds.length ? themesQ.data ?? [] : [];
  const themeIds = (themes.find((t) => t.name === theme)?.ids ?? []).slice().sort();

  const topicsQ = useQuery({
    queryKey: ["assessment-scope-topics", subjectIds, termId, themeIds],
    enabled: subjectIds.length > 0,
    staleTime: STALE,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<NamedOption[]> => {
      let q = db.from("syllabus_topics").select("id, name, display_order").in("subject_id", subjectIds);
      if (termId) q = q.or(`term.eq.${termId},term.is.null`);
      if (themeIds.length) q = q.in("theme_id", themeIds);
      const { data } = await q.order("display_order");
      return groupByName(((data as any[]) || []).map((r) => ({ name: r.name, id: r.id, order: r.display_order })));
    },
  });

  return {
    subjects,
    subjectIds,
    themes,
    themeIds,
    topics: subjectIds.length ? topicsQ.data ?? [] : [],
    loadingSubjects: base.isLoading || subjectsQ.isLoading,
    loadingTopics: subjectIds.length > 0 && (themesQ.isLoading || topicsQ.isLoading),
  };
}
