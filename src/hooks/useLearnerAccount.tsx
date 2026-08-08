import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface LearnerAccountState {
  loading: boolean;
  userId: string | null;
  /** profiles.account_type === 'learner' */
  isLearnerAccount: boolean;
  /** Platform-admin granted creator capability (schools cannot grant this) */
  hasCreatorCapability: boolean;
  /** Mirrors the backend can_upload_content() rule */
  canUpload: boolean;
}

const initial: LearnerAccountState = {
  loading: true,
  userId: null,
  isLearnerAccount: false,
  hasCreatorCapability: false,
  canUpload: true,
};

/**
 * Learner identity + upload capability.
 * This is a UI convenience only — uploads are enforced by RLS
 * (public.can_upload_content) regardless of what the UI shows.
 */
export const useLearnerAccount = (): LearnerAccountState => {
  const [state, setState] = useState<LearnerAccountState>(initial);

  useEffect(() => {
    let active = true;

    const check = async (knownUserId?: string) => {
      const userId = knownUserId ?? (await supabase.auth.getSession()).data.session?.user?.id ?? null;
      if (!active) return;
      if (!userId) {
        setState({ ...initial, loading: false });
        return;
      }

      const [profileRes, capRes, enrollRes] = await Promise.all([
        supabase.from("profiles").select("account_type").eq("id", userId).maybeSingle(),
        (supabase as any)
          .from("platform_capabilities")
          .select("capability")
          .eq("user_id", userId)
          .eq("capability", "creator")
          .maybeSingle(),
        (supabase as any)
          .from("school_learners")
          .select("id")
          .or(`auth_user_id.eq.${userId},user_id.eq.${userId}`)
          .in("status", ["active", "suspended"])
          .limit(1)
          .maybeSingle(),
      ]);

      if (!active) return;
      const isLearnerAccount =
        (profileRes.data as any)?.account_type === "learner" || !!enrollRes?.data;
      const hasCreatorCapability = !!capRes?.data;

      setState({
        loading: false,
        userId,
        isLearnerAccount,
        hasCreatorCapability,
        canUpload: hasCreatorCapability || !isLearnerAccount,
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

export default useLearnerAccount;
