import { sameClass } from "@/lib/class-labels";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";

export interface TeacherSchoolWorkspace {
  school_id: string;
  school: {
    id: string;
    name: string;
    logo_url: string | null;
    slug: string | null;
    school_code: string | null;
    category: string | null;
    district: string | null;
  } | null;
  /** employment / membership role title */
  role_title: string | null;
  status: string;
  subjects: string[];
  class_names: string[];
  streams: string[];
  teacher_uid: string | null;
  /** legacy school_teachers row id (needed by school_resources.teacher_id) */
  teacher_record_id: string | null;
}

export interface SchoolClassRow {
  id: string;
  name: string;
  level: string | null;
  stream: string | null;
  streams: string[] | null;
  subject_ids: string[] | null;
  class_level?: string | null;
  curriculum_id?: string | null;
  curriculum_class_id?: string | null;
  /** The teacher responsible for this class, if any. */
  class_teacher_id?: string | null;
}

interface TeacherContextValue {
  loading: boolean;
  userId: string | null;
  profile: { first_name: string | null; last_name: string | null; avatar_url: string | null } | null;
  fullName: string;
  workspaces: TeacherSchoolWorkspace[];
  /** null = Personal Profile workspace */
  activeSchoolId: string | null;
  setActiveSchoolId: (id: string | null) => void;
  workspace: TeacherSchoolWorkspace | null;
  classes: SchoolClassRow[];
  /** classes of the active school assigned to this teacher (falls back to all) */
  myClasses: SchoolClassRow[];
  subjects: string[];
  refresh: () => Promise<void>;
}

const STORAGE_KEY = "soma_teacher_active_school";

const TeacherContext = createContext<TeacherContextValue | null>(null);

const uniq = (values: Array<string | null | undefined>) =>
  Array.from(new Set(values.map((v) => v?.trim()).filter((v): v is string => !!v)));

export const TeacherProvider = ({
  children,
  initialSchoolId,
}: {
  children: ReactNode;
  initialSchoolId?: string | null;
}) => {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<TeacherContextValue["profile"]>(null);
  const [workspaces, setWorkspaces] = useState<TeacherSchoolWorkspace[]>([]);
  const [classes, setClasses] = useState<SchoolClassRow[]>([]);
  const [activeSchoolId, setActiveSchoolIdState] = useState<string | null>(
    initialSchoolId ?? (typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null),
  );

  const setActiveSchoolId = useCallback((id: string | null) => {
    setActiveSchoolIdState(id);
    try {
      if (id) localStorage.setItem(STORAGE_KEY, id);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth?.user?.id ?? null;
    setUserId(uid);
    if (!uid) {
      setWorkspaces([]);
      setLoading(false);
      return;
    }

    const [profileRes, employmentRes, teacherRes] = await Promise.all([
      supabase.from("profiles").select("first_name, last_name, avatar_url").eq("id", uid).maybeSingle(),
      supabase
        .from("school_teacher_employments")
        .select("school_id, status, role_title, subjects, class_names, streams, schools:school_id(id,name,logo_url,slug,school_code,category,district)")
        .eq("user_id", uid)
        .in("status", ["active", "suspended"]),
      supabase
        .from("school_teachers")
        .select("id, school_id, status, subjects, class_names, teacher_uid, display_title, schools:school_id(id,name,logo_url,slug,school_code,category,district)")
        .eq("user_id", uid),
    ]);

    setProfile((profileRes.data as any) ?? null);

    const map = new Map<string, TeacherSchoolWorkspace>();

    for (const row of ((employmentRes.data as any[]) || [])) {
      map.set(row.school_id, {
        school_id: row.school_id,
        school: row.schools ?? null,
        role_title: row.role_title ?? "Teacher",
        status: row.status,
        subjects: uniq(row.subjects || []),
        class_names: uniq(row.class_names || []),
        streams: uniq(row.streams || []),
        teacher_uid: null,
        teacher_record_id: null,
      });
    }

    for (const row of ((teacherRes.data as any[]) || [])) {
      if (row.status && !["active", "suspended"].includes(row.status)) continue;
      const existing = map.get(row.school_id);
      if (existing) {
        map.set(row.school_id, {
          ...existing,
          subjects: uniq([...existing.subjects, ...(row.subjects || [])]),
          class_names: uniq([...existing.class_names, ...(row.class_names || [])]),
          teacher_uid: row.teacher_uid ?? existing.teacher_uid,
          teacher_record_id: row.id,
          role_title: existing.role_title || row.display_title || "Teacher",
        });
      } else {
        map.set(row.school_id, {
          school_id: row.school_id,
          school: row.schools ?? null,
          role_title: row.display_title || "Teacher",
          status: row.status || "active",
          subjects: uniq(row.subjects || []),
          class_names: uniq(row.class_names || []),
          streams: [],
          teacher_uid: row.teacher_uid ?? null,
          teacher_record_id: row.id,
        });
      }
    }

    const list = Array.from(map.values()).sort((a, b) =>
      (a.school?.name || "").localeCompare(b.school?.name || ""),
    );
    setWorkspaces(list);

    setActiveSchoolIdState((current) => {
      if (current === null) return null;
      if (list.some((w) => w.school_id === current)) return current;
      return list[0]?.school_id ?? null;
    });

    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Load classes of the active school
  useEffect(() => {
    let active = true;
    if (!activeSchoolId) {
      setClasses([]);
      return;
    }
    void (async () => {
      const { data } = await supabase
        .from("school_classes")
        .select("id, name, level, stream, streams, subject_ids, class_level, curriculum_id, curriculum_class_id, class_teacher_id")
        .eq("school_id", activeSchoolId)
        .order("name");
      if (active) setClasses((data as any[]) || []);
    })();
    return () => {
      active = false;
    };
  }, [activeSchoolId]);

  const workspace = useMemo(
    () => workspaces.find((w) => w.school_id === activeSchoolId) ?? null,
    [workspaces, activeSchoolId],
  );

  const myClasses = useMemo(() => {
    if (!workspace) return [];
    // Classes this teacher teaches, plus classes where they are the class teacher.
    // "Primary 1", "P1" and "Primary One" are the same class.
    const mine = classes.filter(
      (c) => (userId && c.class_teacher_id === userId) || workspace.class_names.some((n) => sameClass(n, c.name)),
    );
    if (mine.length === 0 && workspace.class_names.length === 0) return classes;
    return mine;
  }, [classes, workspace, userId]);

  const fullName = useMemo(() => {
    const n = `${profile?.first_name ?? ""} ${profile?.last_name ?? ""}`.trim();
    return n || "Teacher";
  }, [profile]);

  const value: TeacherContextValue = {
    loading,
    userId,
    profile,
    fullName,
    workspaces,
    activeSchoolId,
    setActiveSchoolId,
    workspace,
    classes,
    myClasses,
    subjects: workspace?.subjects ?? [],
    refresh: load,
  };

  return <TeacherContext.Provider value={value}>{children}</TeacherContext.Provider>;
};

export const useTeacherContext = () => {
  const ctx = useContext(TeacherContext);
  if (!ctx) throw new Error("useTeacherContext must be used inside TeacherProvider");
  return ctx;
};
