import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface LearnerEnrollment {
  id: string;
  full_name: string;
  learner_uid: string | null;
  class_id: string | null;
  class_name: string | null;
  stream: string | null;
  level: string | null;
  school_id: string;
  /** physical = attends the school; online = studies online with it (class-scoped access). */
  learning_mode: "physical" | "online";
  school: {
    id: string;
    name: string;
    logo_url: string | null;
    school_code: string | null;
    category: string | null;
  } | null;
}

export interface SchoolClassRow {
  id: string;
  name: string;
  level: string | null;
  streams: string[] | null;
  subject_ids: string[] | null;
}

export interface SchoolSubjectRow {
  id: string;
  name: string;
}

export interface LearnerPreferences {
  additional_class_ids: string[];
  additional_subjects: string[];
}

interface LearnerContextValue {
  loading: boolean;
  userId: string | null;
  enrollments: LearnerEnrollment[];
  activeSchoolId: string | null;
  setActiveSchoolId: (id: string) => void;
  enrollment: LearnerEnrollment | null;
  classes: SchoolClassRow[];
  subjects: SchoolSubjectRow[];
  /** Subject names for the learner's own class (falls back to all school subjects) */
  mySubjects: string[];
  adminUserIds: string[];
  preferences: LearnerPreferences;
  savePreferences: (prefs: LearnerPreferences) => Promise<void>;
  refresh: () => Promise<void>;
}

const STORAGE_KEY = "soma_learner_active_school";

const LearnerContext = createContext<LearnerContextValue | null>(null);

export const LearnerProvider = ({ children, initialSchoolId }: { children: ReactNode; initialSchoolId?: string | null }) => {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [enrollments, setEnrollments] = useState<LearnerEnrollment[]>([]);
  const [activeSchoolId, setActiveSchoolIdState] = useState<string | null>(
    initialSchoolId || (typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null),
  );
  const [classes, setClasses] = useState<SchoolClassRow[]>([]);
  const [subjects, setSubjects] = useState<SchoolSubjectRow[]>([]);
  const [adminUserIds, setAdminUserIds] = useState<string[]>([]);
  const [preferences, setPreferences] = useState<LearnerPreferences>({
    additional_class_ids: [],
    additional_subjects: [],
  });

  const setActiveSchoolId = useCallback((id: string) => {
    setActiveSchoolIdState(id);
    try { localStorage.setItem(STORAGE_KEY, id); } catch { /* ignore */ }
  }, []);

  const loadEnrollments = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    setUserId(user.id);

    const [enrollRes, prefRes] = await Promise.all([
      supabase
        .from("school_learners")
        .select("id, full_name, learner_uid, class_id, class_name, stream, level, school_id, learning_mode, schools:school_id (id, name, logo_url, school_code, category)")
        .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
        .eq("status", "active"),
      (supabase as any).from("learner_preferences").select("additional_class_ids, additional_subjects").eq("user_id", user.id).maybeSingle(),
    ]);

    const rows: LearnerEnrollment[] = ((enrollRes.data as any[]) || []).map((r) => ({
      id: r.id,
      full_name: r.full_name,
      learner_uid: r.learner_uid,
      class_id: r.class_id,
      class_name: r.class_name,
      stream: r.stream,
      level: r.level,
      school_id: r.school_id,
      learning_mode: r.learning_mode === "online" ? "online" : "physical",
      school: r.schools ?? null,
    }));
    setEnrollments(rows);

    if (prefRes?.data) {
      setPreferences({
        additional_class_ids: prefRes.data.additional_class_ids || [],
        additional_subjects: prefRes.data.additional_subjects || [],
      });
    }

    setActiveSchoolIdState((current) => {
      if (current && rows.some((r) => r.school_id === current)) return current;
      return rows[0]?.school_id ?? null;
    });
    setLoading(false);
  }, []);

  useEffect(() => { void loadEnrollments(); }, [loadEnrollments]);

  // School-scoped metadata
  useEffect(() => {
    if (!activeSchoolId) { setClasses([]); setSubjects([]); setAdminUserIds([]); return; }
    let active = true;
    (async () => {
      const [classRes, subjectRes, adminRes] = await Promise.all([
        supabase.from("school_classes").select("id, name, level, streams, subject_ids").eq("school_id", activeSchoolId).order("name"),
        supabase.from("school_subjects").select("id, name").eq("school_id", activeSchoolId).eq("is_active", true).order("display_order"),
        (supabase as any).rpc("school_admin_user_ids", { _school_id: activeSchoolId }),
      ]);
      if (!active) return;
      setClasses((classRes.data as any[]) || []);
      setSubjects((subjectRes.data as any[]) || []);
      setAdminUserIds(((adminRes?.data as any[]) || []).map((r: any) => (typeof r === "string" ? r : r.user_id)).filter(Boolean));
    })();
    return () => { active = false; };
  }, [activeSchoolId]);

  const enrollment = useMemo(
    () => enrollments.find((e) => e.school_id === activeSchoolId) ?? null,
    [enrollments, activeSchoolId],
  );

  const mySubjects = useMemo(() => {
    const byId = new Map(subjects.map((s) => [s.id, s.name]));
    const myClass = classes.find((c) => c.id === enrollment?.class_id || c.name === enrollment?.class_name);
    const fromClass = (myClass?.subject_ids || []).map((id) => byId.get(id)).filter(Boolean) as string[];
    const base = fromClass.length ? fromClass : subjects.map((s) => s.name);
    return Array.from(new Set([...base, ...preferences.additional_subjects]));
  }, [subjects, classes, enrollment, preferences.additional_subjects]);

  const savePreferences = useCallback(async (prefs: LearnerPreferences) => {
    if (!userId) return;
    await (supabase as any)
      .from("learner_preferences")
      .upsert({ user_id: userId, ...prefs }, { onConflict: "user_id" });
    setPreferences(prefs);
  }, [userId]);

  const value: LearnerContextValue = {
    loading,
    userId,
    enrollments,
    activeSchoolId,
    setActiveSchoolId,
    enrollment,
    classes,
    subjects,
    mySubjects,
    adminUserIds,
    preferences,
    savePreferences,
    refresh: loadEnrollments,
  };

  return <LearnerContext.Provider value={value}>{children}</LearnerContext.Provider>;
};

export const useLearnerContext = () => {
  const ctx = useContext(LearnerContext);
  if (!ctx) throw new Error("useLearnerContext must be used inside a LearnerProvider");
  return ctx;
};
