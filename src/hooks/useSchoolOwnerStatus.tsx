import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface OwnedSchoolLite {
  id: string;
  name: string;
  slug: string | null;
  status: string;
  category: string | null;
  rejection_reason?: string | null;
}

interface SchoolOwnerStatus {
  loading: boolean;
  hasApprovedSchool: boolean;
  hasPendingSchool: boolean;
  hasRejectedSchool: boolean;
  /** True when the user owns a school that is not yet approved. Used to gate uploads. */
  isBlockedByPendingSchool: boolean;
  pendingSchool: OwnedSchoolLite | null;
  approvedSchool: OwnedSchoolLite | null;
  schools: OwnedSchoolLite[];
}

const DEFAULT: SchoolOwnerStatus = {
  loading: true,
  hasApprovedSchool: false,
  hasPendingSchool: false,
  hasRejectedSchool: false,
  isBlockedByPendingSchool: false,
  pendingSchool: null,
  approvedSchool: null,
  schools: [],
};

/**
 * Detects whether the signed-in user owns any school and its status.
 * - Pending/rejected owners can browse the platform (level-scoped) but
 *   cannot upload content anywhere until at least one school is approved.
 */
export const useSchoolOwnerStatus = (): SchoolOwnerStatus => {
  const [state, setState] = useState<SchoolOwnerStatus>(DEFAULT);

  useEffect(() => {
    let active = true;

    const fetchStatus = async (userId?: string) => {
      const uid = userId ?? (await supabase.auth.getSession()).data.session?.user?.id;
      if (!uid) {
        if (active) setState({ ...DEFAULT, loading: false });
        return;
      }
      const { data } = await supabase
        .from("schools")
        .select("id, name, slug, status, category, rejection_reason")
        .eq("owner_id", uid);
      if (!active) return;
      const schools = (data ?? []) as OwnedSchoolLite[];
      const approved = schools.find((s) => s.status === "approved") ?? null;
      const pending = schools.find((s) => s.status === "pending") ?? null;
      const rejected = schools.find((s) => s.status === "rejected") ?? null;
      setState({
        loading: false,
        schools,
        hasApprovedSchool: !!approved,
        hasPendingSchool: !!pending,
        hasRejectedSchool: !!rejected,
        // Only block if they own school(s) but none is approved yet.
        isBlockedByPendingSchool: schools.length > 0 && !approved,
        pendingSchool: pending ?? rejected,
        approvedSchool: approved,
      });
    };

    void fetchStatus();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setTimeout(() => void fetchStatus(session?.user?.id), 0);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return state;
};
