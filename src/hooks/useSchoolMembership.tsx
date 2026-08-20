import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface SchoolMembership {
  loading: boolean;
  isLearner: boolean;
  isTeacher: boolean;
  hasOwnedSchool: boolean;
  accountType: string | null;
  /** Teachers and learners always get the "My Schools" workspace, even with no membership yet. */
  canAccessMySchools: boolean;
  dashboardPath: string | null; // For learner/teacher: their personal dashboard
}


/**
 * Detects the current user's school-related roles.
 * - Learner: has a row in school_learners
 * - Teacher: has a row in school_teachers
 * - Owner: has an approved row in schools (owner_id)
 */
export const useSchoolMembership = (): SchoolMembership => {
  const [state, setState] = useState<SchoolMembership>({
    loading: true,
    isLearner: false,
    isTeacher: false,
    hasOwnedSchool: false,
    accountType: null,
    canAccessMySchools: false,
    dashboardPath: null,
  });

  useEffect(() => {
    let active = true;

    const check = async (knownUserId?: string) => {
      const userId = knownUserId ?? (await supabase.auth.getSession()).data.session?.user?.id;
      if (!userId) {
        if (active) setState({ loading: false, isLearner: false, isTeacher: false, hasOwnedSchool: false, accountType: null, canAccessMySchools: false, dashboardPath: null });
        return;
      }

      // Each query is isolated so one failure (RLS, missing table, network)
      // never wipes out the whole workspace navigation.
      const safe = async <T,>(p: PromiseLike<{ data: T | null }>): Promise<T | null> => {
        try {
          const { data } = await p;
          return data ?? null;
        } catch (e) {
          console.error("useSchoolMembership query failed", e);
          return null;
        }
      };

      const [learnerRow, teacherRow, employmentRow, ownerRow, profileRow, roleRows] = await Promise.all([
        // Learners may be linked via auth_user_id (learner-auth edge function) or user_id
        safe<any>(supabase.from("school_learners").select("id").or(`auth_user_id.eq.${userId},user_id.eq.${userId}`).limit(1).maybeSingle()),
        safe<any>(supabase.from("school_teachers").select("id").eq("user_id", userId).limit(1).maybeSingle()),
        safe<any>(supabase.from("school_teacher_employments").select("id").eq("user_id", userId).in("status", ["active", "suspended"]).limit(1).maybeSingle()),
        // Include pending/rejected schools so owners still see "My School"
        // (clicking it lands them on the Under Review screen).
        safe<any>(supabase.from("schools").select("id").eq("owner_id", userId).limit(1).maybeSingle()),
        safe<any>((supabase as any).from("profiles").select("account_type").eq("id", userId).maybeSingle()),
        safe<any[]>(supabase.from("user_roles").select("role").eq("user_id", userId)),
      ]);

      if (!active) return;
      const isSchoolAdminRole = (roleRows ?? []).some((r: any) => r.role === "school_admin");
      const accountType: string | null = profileRow?.account_type ?? null;
      // Owner status is true when a school row is visible OR the account is
      // flagged as a school admin / school owner (covers RLS-hidden schools).
      const hasOwnedSchool = !!ownerRow || isSchoolAdminRole || accountType === "school_owner" || accountType === "school_admin";
      const learnerRes = { data: learnerRow };
      const teacherRes = { data: teacherRow };
      const employmentRes = { data: employmentRow };
      // A school owner (school_admin) is never treated as a teacher or learner —
      // their workspace is the School Dashboard, not the staff/learner dashboards.
      const isLearner = !hasOwnedSchool && !!learnerRes.data;
      const isTeacher = !hasOwnedSchool && (!!teacherRes.data || !!employmentRes.data);
      const dashboardPath = isTeacher ? "/teacher-dashboard" : isLearner ? "/learner-portal" : null;
      // Teachers and learners always keep the My Schools workspace, even before
      // they belong to any school (so they can request to join / accept invites).
      const canAccessMySchools =
        !hasOwnedSchool && (isLearner || isTeacher || accountType === "teacher" || accountType === "learner");
      setState({
        loading: false,
        isLearner,
        isTeacher,
        hasOwnedSchool,
        accountType,
        canAccessMySchools,
        dashboardPath,
      });


    };

    void check();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setTimeout(() => void check(session?.user?.id), 0);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return state;
};
