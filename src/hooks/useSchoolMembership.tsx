import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface SchoolMembership {
  loading: boolean;
  isLearner: boolean;
  isTeacher: boolean;
  hasOwnedSchool: boolean;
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
    dashboardPath: null,
  });

  useEffect(() => {
    let active = true;

    const check = async (knownUserId?: string) => {
      const userId = knownUserId ?? (await supabase.auth.getSession()).data.session?.user?.id;
      if (!userId) {
        if (active) setState({ loading: false, isLearner: false, isTeacher: false, hasOwnedSchool: false, dashboardPath: null });
        return;
      }

      const [learnerRes, teacherRes, ownerRes] = await Promise.all([
        // Learners may be linked via auth_user_id (learner-auth edge function) or user_id
        supabase.from("school_learners").select("id").or(`auth_user_id.eq.${userId},user_id.eq.${userId}`).limit(1).maybeSingle(),
        supabase.from("school_teachers").select("id").eq("user_id", userId).limit(1).maybeSingle(),
        // Include pending/rejected schools so owners still see "My School"
        // (clicking it lands them on the Under Review screen).
        supabase.from("schools").select("id").eq("owner_id", userId).limit(1).maybeSingle(),
      ]);

      if (!active) return;
      const isLearner = !!learnerRes.data;
      const isTeacher = !!teacherRes.data;
      const dashboardPath = isTeacher ? "/teacher-dashboard" : isLearner ? "/learner-portal" : null;
      setState({
        loading: false,
        isLearner,
        isTeacher,
        hasOwnedSchool: !!ownerRes.data,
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
