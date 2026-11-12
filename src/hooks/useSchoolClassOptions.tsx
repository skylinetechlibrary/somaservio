import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { classStreams } from '@/lib/school-assignments';

export type SchoolClassRow = {
  id: string;
  name: string;
  level: string | null;
  streams: string[] | null;
  subject_ids: string[] | null;
  class_teacher_id?: string | null;
};

export type SchoolSubjectRow = { id: string; name: string };

/** Loads the school's own classes (with streams) and subjects for invitation forms. */
export const useSchoolClassOptions = (schoolId?: string | null) => {
  const [classes, setClasses] = useState<SchoolClassRow[]>([]);
  const [subjects, setSubjects] = useState<SchoolSubjectRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!schoolId) return;
    let cancelled = false;
    setLoading(true);

    void (async () => {
      const [classRes, subjectRes] = await Promise.all([
        supabase
          .from('school_classes')
          .select('id, name, level, streams, subject_ids, class_teacher_id')
          .eq('school_id', schoolId)
          .order('name'),
        supabase
          .from('school_subjects')
          .select('id, name')
          .eq('school_id', schoolId)
          .eq('is_active', true)
          .order('display_order'),
      ]);

      if (cancelled) return;
      setClasses(((classRes.data as SchoolClassRow[] | null) ?? []));
      setSubjects(((subjectRes.data as SchoolSubjectRow[] | null) ?? []));
      setLoading(false);
    })();

    return () => { cancelled = true; };
  }, [schoolId]);

  const streamsFor = (classNames: string[]) => Array.from(new Set(
    classes
      .filter((c) => classNames.includes(c.name))
      .flatMap((c) => classStreams(c)),
  ));

  const subjectsFor = (classNames: string[]) => {
    const ids = new Set(
      classes
        .filter((c) => classNames.includes(c.name))
        .flatMap((c) => c.subject_ids ?? []),
    );
    const scoped = subjects.filter((s) => ids.has(s.id));
    return scoped.length > 0 ? scoped : subjects;
  };

  return { classes, subjects, loading, streamsFor, subjectsFor };
};

export default useSchoolClassOptions;
