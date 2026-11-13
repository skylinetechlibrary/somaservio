import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { parseAssignments, type OtherTeacherAssignments } from '@/lib/teacher-class-assignments';
import { fetchPublicProfiles } from "@/lib/public-profiles";

const LIVE_EMPLOYMENT = ['active', 'suspended', 'pending', 'pending_invite'];

const fullName = (first?: string | null, last?: string | null) => [first, last].filter(Boolean).join(' ').trim();

/**
 * What every other teacher and pending teacher invitation of the school already teaches,
 * so forms can grey out clashing subjects. The database re-checks on save.
 */
export const useOtherTeacherAssignments = (schoolId?: string | null, refreshKey: unknown = 0) => {
  const [others, setOthers] = useState<OtherTeacherAssignments[]>([]);

  useEffect(() => {
    if (!schoolId) return;
    let cancelled = false;
    void (async () => {
      const [empRes, legacyRes, invRes] = await Promise.all([
        (supabase.from('school_teacher_employments') as any)
          .select('id, user_id, status, class_assignments')
          .eq('school_id', schoolId)
          .in('status', LIVE_EMPLOYMENT),
        (supabase.from('school_teachers') as any)
          .select('id, user_id, full_name, status, class_assignments')
          .eq('school_id', schoolId)
          .eq('status', 'active'),
        supabase
          .from('organization_invitations')
          .select('id, email, first_name, last_name, metadata, expires_at')
          .eq('org_type', 'school')
          .eq('org_id', schoolId)
          .eq('role', 'teacher')
          .eq('status', 'pending'),
      ]);
      const employments = ((empRes.data as any[]) ?? []).filter((e) => parseAssignments(e.class_assignments).length > 0);
      const invitations = ((invRes.data as any[]) ?? []).filter(
        (i) => new Date(i.expires_at).getTime() > Date.now() && parseAssignments(i.metadata?.class_assignments).length > 0,
      );
      const ids = Array.from(new Set([
        ...employments.map((e) => e.user_id),
        ...invitations.map((i) => i.metadata?.target_user_id),
      ].filter(Boolean))) as string[];
      const { data: profiles } = ids.length
        ? await fetchPublicProfiles(ids)
        : { data: [] as any[] };
      if (cancelled) return;
      const byId = new Map(((profiles as any[]) ?? []).map((p) => [p.id, p]));
      const profileName = (id?: string | null) => {
        const p = id ? byId.get(id) : null;
        return p ? fullName(p.first_name, p.last_name) || p.email || '' : '';
      };
      setOthers([
        ...employments.map((e) => ({
          key: `emp:${e.id}`,
          user_id: e.user_id,
          who: profileName(e.user_id) || 'another teacher',
          assignments: parseAssignments(e.class_assignments),
        })),
        ...((legacyRes.data as any[]) ?? [])
          .filter((t) => parseAssignments(t.class_assignments).length > 0)
          .map((t) => ({
            key: `st:${t.id}`,
            user_id: t.user_id,
            who: t.full_name || 'another teacher',
            assignments: parseAssignments(t.class_assignments),
          })),
        ...invitations.map((i) => ({
          key: `inv:${i.id}`,
          user_id: i.metadata?.target_user_id ?? null,
          who: `${fullName(i.first_name, i.last_name) || profileName(i.metadata?.target_user_id) || i.email || 'a teacher'} (invitation pending)`,
          assignments: parseAssignments(i.metadata?.class_assignments),
        })),
      ]);
    })();
    return () => { cancelled = true; };
  }, [schoolId, refreshKey]);

  return others;
};
