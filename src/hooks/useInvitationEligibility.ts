import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Server-side invitation eligibility for a list of existing SOMA accounts.
 * Returns user_id → reason for every account the school may NOT invite in
 * this role; accounts missing from the map can be invited. The database
 * enforces the same rules again when the invitation is created and accepted.
 */
export function useInvitationEligibility(schoolId: string, role: "learner" | "teacher", userIds: string[]) {
  const [blocked, setBlocked] = useState<Record<string, string>>({});
  const key = Array.from(new Set(userIds)).sort().join(",");

  useEffect(() => {
    if (!schoolId || !key) {
      setBlocked({});
      return;
    }
    let cancelled = false;
    void (supabase as any)
      .rpc("school_invitation_eligibility", { _school_id: schoolId, _role: role, _user_ids: key.split(",") })
      .then(({ data, error }: { data: { user_id: string; reason: string | null }[] | null; error: unknown }) => {
        if (cancelled || error) return;
        const map: Record<string, string> = {};
        (data || []).forEach((r) => {
          if (r.reason) map[r.user_id] = r.reason;
        });
        setBlocked(map);
      });
    return () => {
      cancelled = true;
    };
  }, [schoolId, role, key]);

  return blocked;
}
