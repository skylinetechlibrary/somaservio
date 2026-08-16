import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "./useUserRole";

export interface StudioChannel {
  id: string;
  type: "personal" | "school" | "exam_board" | "provider" | "teacher";
  name: string;
  refId?: string;
  /** For teacher channels, the school they teach at. */
  schoolId?: string;
  avatar?: string | null;
}


export function useStudioAccess() {
  const { role, loading: roleLoading } = useUserRole();
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [channels, setChannels] = useState<StudioChannel[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { if (!cancel) { setAllowed(false); setLoading(false); } return; }
      setUserId(user.id);

      const out: StudioChannel[] = [{
        id: `personal:${user.id}`,
        type: "personal",
        name: user.user_metadata?.first_name ? `${user.user_metadata.first_name}` : (user.email ?? "My Channel"),
        refId: user.id,
        avatar: user.user_metadata?.avatar_url ?? null,
      }];

      const [schoolsRes, providerRes, examRes, teacherRes, employmentRes, videosRes, resourcesRes] = await Promise.all([
        supabase.from("schools").select("id,name,logo_url,status").eq("owner_id", user.id),
        supabase.from("service_providers").select("id,business_name,logo_url,status").eq("user_id", user.id),
        supabase.from("exam_boards").select("id,board_name,logo_url").eq("user_id", user.id),
        supabase.from("school_teachers").select("id,school_id,schools:schools!school_teachers_school_id_fkey(id,name,logo_url,status)").eq("user_id", user.id),
        supabase
          .from("school_teacher_employments")
          .select("id,school_id,schools:school_id(id,name,logo_url,status)")
          .eq("user_id", user.id)
          .eq("status", "active"),
        supabase.from("videos").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("resources").select("id", { count: "exact", head: true }).or(`uploader_id.eq.${user.id},uploaded_by_user_id.eq.${user.id}`),
      ]);

      // Verified independent creators always get Studio access.
      const { data: profileRow } = await supabase
        .from("profiles")
        .select("account_type, is_verified")
        .eq("id", user.id)
        .maybeSingle();
      const isVerifiedCreator =
        (profileRow as any)?.account_type === "creator" && !!(profileRow as any)?.is_verified;

      (schoolsRes.data || []).filter((s: any) => s.status === "approved").forEach((s: any) =>
        out.push({ id: `school:${s.id}`, type: "school", name: s.name, refId: s.id, avatar: s.logo_url }));
      (providerRes.data || []).filter((p: any) => p.status === "approved").forEach((p: any) =>
        out.push({ id: `provider:${p.id}`, type: "provider", name: p.business_name, refId: p.id, avatar: p.logo_url }));
      (examRes.data || []).forEach((e: any) =>
        out.push({ id: `exam:${e.id}`, type: "exam_board", name: e.board_name, refId: e.id, avatar: e.logo_url }));
      (teacherRes.data || []).forEach((t: any) => {
        const sch = t.schools;
        if (!sch || sch.status !== "approved") return;
        // Avoid duplicate if user already owns the school.
        if (out.some((c) => c.type === "school" && c.refId === sch.id)) return;
        out.push({ id: `teacher:${t.id}`, type: "teacher", name: `Teacher · ${sch.name}`, refId: user.id, schoolId: sch.id, avatar: sch.logo_url });
      });
      // SOMA teacher accounts employed through an invitation get the same workspace.
      (employmentRes.data || []).forEach((e: any) => {
        const sch = e.schools;
        if (!sch || sch.status !== "approved") return;
        if (out.some((c) => (c.type === "school" && c.refId === sch.id) || (c.type === "teacher" && c.schoolId === sch.id))) return;
        out.push({ id: `teacher:emp:${e.id}`, type: "teacher", name: `Teacher · ${sch.name}`, refId: user.id, schoolId: sch.id, avatar: sch.logo_url });
      });

      const isAdmin = role === "admin";
      const isExam = role === "exam_board";
      const isTeacher = (teacherRes.data || []).length > 0 || (employmentRes.data || []).length > 0;
      const hasContent = (videosRes.count || 0) > 0 || (resourcesRes.count || 0) > 0;
      const ok = isAdmin || isExam || isTeacher || isVerifiedCreator || hasContent || out.length > 1;


      if (!cancel) { setChannels(out); setAllowed(ok); setLoading(false); }
    })();
    return () => { cancel = true; };
  }, [role, roleLoading]);

  return { loading: loading || roleLoading, allowed, channels, userId, role };
}
