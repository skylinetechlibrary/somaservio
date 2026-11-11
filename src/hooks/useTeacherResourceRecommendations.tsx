import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { pickResourceRecommendations, type RecoCandidate, type ResourceRecoMode } from "@/lib/teacher-resource-reco";

export interface RecommendedResource extends RecoCandidate {
  resource_type: string | null;
  thumbnail_path: string | null;
  file_path: string | null;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
  source_name: string | null;
  uploader_id?: string | null;
  like_count?: number | null;
  preview_count?: number | null;
  share_count?: number | null;
  is_free?: boolean | null;
  price?: number | null;
  reason: string;
  score: number;
}

const SELECT = "id, title, subject, class_level, resource_type, thumbnail_path, download_count, uploader_id, file_path, file_type, file_size, created_at, source_name, uploaded_by_user_id, like_count, preview_count, share_count, is_free, price";

const libraryQuery = () =>
  supabase.from("resources").select(SELECT).eq("public_library", true).eq("status", "approved");

/**
 * Library resources for the teacher, filtered like the Videos page
 * recommendations: For you (subjects taught, classes and recent activity),
 * My subjects, Following, Teachers and Discover. Library level isolation
 * still applies through the database's access rules.
 */
export function useTeacherResourceRecommendations(mode: ResourceRecoMode = "for_you", enabled = true) {
  const { userId, subjects, myClasses, activeSchoolId, workspaces } = useTeacherContext();
  const classNames = myClasses.map((c) => c.name).filter(Boolean);
  const schoolIds = activeSchoolId ? [activeSchoolId] : workspaces.map((w) => w.school_id);

  return useQuery({
    queryKey: ["teacher-resource-reco", mode, userId, activeSchoolId, subjects.join("|"), classNames.join("|")],
    enabled: !!userId && enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<RecommendedResource[]> => {
      const [saved, downloads] = await Promise.all([
        supabase.from("saved_resources").select("resource_id").eq("user_id", userId!).order("created_at", { ascending: false }).limit(40),
        supabase.from("downloads").select("resource_id").eq("user_id", userId!).order("downloaded_at", { ascending: false }).limit(40),
      ]);
      const seenIds = new Set<string>(
        [...((saved.data as any[]) || []), ...((downloads.data as any[]) || [])].map((r) => r.resource_id).filter(Boolean),
      );

      let activitySubjects: string[] = [];
      if (seenIds.size > 0 && (mode === "for_you" || mode === "subjects")) {
        const { data } = await supabase.from("resources").select("subject").in("id", Array.from(seenIds).slice(0, 80));
        activitySubjects = Array.from(new Set(((data as any[]) || []).map((r) => r.subject).filter(Boolean)));
      }

      const following = new Set<string>();
      const teachers = new Set<string>();
      let rows: any[] = [];

      if (mode === "following") {
        const { data } = await supabase.from("followers").select("following_id").eq("follower_id", userId!).limit(500);
        ((data as any[]) || []).forEach((r) => r.following_id && following.add(r.following_id));
        if (following.size) {
          const { data: res } = await libraryQuery().in("uploader_id", Array.from(following).slice(0, 200)).order("created_at", { ascending: false }).limit(80);
          rows = (res as any[]) || [];
        }
      } else if (mode === "teachers") {
        if (schoolIds.length) {
          const { data } = await supabase
            .from("school_teacher_employments")
            .select("user_id")
            .in("school_id", schoolIds)
            .eq("status", "active")
            .limit(500);
          ((data as any[]) || []).forEach((r) => r.user_id && r.user_id !== userId && teachers.add(r.user_id));
        }
        if (teachers.size) {
          const { data: res } = await libraryQuery().in("uploader_id", Array.from(teachers).slice(0, 200)).order("created_at", { ascending: false }).limit(80);
          rows = (res as any[]) || [];
        }
      } else if (mode === "discovery") {
        const { data: res } = await libraryQuery().order("created_at", { ascending: false }).limit(80);
        rows = (res as any[]) || [];
      } else {
        const focusSubjects = Array.from(new Set([...subjects, ...(mode === "for_you" ? activitySubjects : [])])).slice(0, 20);
        const [focused, popular] = await Promise.all([
          focusSubjects.length
            ? libraryQuery().in("subject", focusSubjects).order("download_count", { ascending: false }).limit(80)
            : Promise.resolve({ data: [] } as any),
          mode === "for_you"
            ? libraryQuery().order("download_count", { ascending: false }).limit(30)
            : Promise.resolve({ data: [] } as any),
        ]);
        const byId = new Map<string, any>();
        for (const r of [...(((focused as any).data as any[]) || []), ...((((popular as any).data) as any[]) || [])]) byId.set(r.id, r);
        rows = Array.from(byId.values());
      }

      const candidates = rows.map((r) => ({ ...r, owner_id: r.uploader_id }));
      return pickResourceRecommendations(
        candidates,
        { userId, subjects, classes: classNames, activitySubjects, seenIds },
        mode,
        { following, teachers },
        18,
      ) as RecommendedResource[];
    },
  });
}
