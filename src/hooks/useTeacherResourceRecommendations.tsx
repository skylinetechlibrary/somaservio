import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { rankResources, type RecoCandidate } from "@/lib/teacher-resource-reco";

export interface RecommendedResource extends RecoCandidate {
  resource_type: string | null;
  thumbnail_path: string | null;
  file_path: string | null;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
  source_name: string | null;
  reason: string;
  score: number;
}

const SELECT = "id, title, subject, class_level, resource_type, thumbnail_path, download_count, uploader_id, file_path, file_type, file_size, created_at, source_name";

/**
 * Library resources for the teacher, ranked by subjects they teach, the
 * classes they teach and what they recently saved or downloaded. Library
 * level isolation still applies through the database's access rules.
 */
export function useTeacherResourceRecommendations() {
  const { userId, subjects, myClasses, activeSchoolId } = useTeacherContext();
  const classNames = myClasses.map((c) => c.name).filter(Boolean);

  return useQuery({
    queryKey: ["teacher-resource-reco", userId, activeSchoolId, subjects.join("|"), classNames.join("|")],
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<RecommendedResource[]> => {
      const [saved, downloads] = await Promise.all([
        supabase.from("saved_resources").select("resource_id").eq("user_id", userId!).order("created_at", { ascending: false }).limit(40),
        supabase.from("downloads").select("resource_id").eq("user_id", userId!).order("downloaded_at", { ascending: false }).limit(40),
      ]);
      const seenIds = new Set<string>(
        [...((saved.data as any[]) || []), ...((downloads.data as any[]) || [])].map((r) => r.resource_id).filter(Boolean),
      );

      let activitySubjects: string[] = [];
      if (seenIds.size > 0) {
        const { data } = await supabase.from("resources").select("subject").in("id", Array.from(seenIds).slice(0, 80));
        activitySubjects = Array.from(new Set(((data as any[]) || []).map((r) => r.subject).filter(Boolean)));
      }

      const focusSubjects = Array.from(new Set([...subjects, ...activitySubjects])).slice(0, 20);
      const [focused, popular] = await Promise.all([
        focusSubjects.length
          ? supabase
              .from("resources")
              .select(SELECT)
              .eq("public_library", true)
              .eq("status", "approved")
              .in("subject", focusSubjects)
              .order("download_count", { ascending: false })
              .limit(80)
          : Promise.resolve({ data: [] } as any),
        supabase
          .from("resources")
          .select(SELECT)
          .eq("public_library", true)
          .eq("status", "approved")
          .order("download_count", { ascending: false })
          .limit(30),
      ]);

      const byId = new Map<string, any>();
      for (const r of [...(((focused as any).data as any[]) || []), ...((popular.data as any[]) || [])]) byId.set(r.id, r);
      const candidates = Array.from(byId.values()).map((r) => ({ ...r, owner_id: r.uploader_id }));

      return rankResources(candidates, { userId, subjects, classes: classNames, activitySubjects, seenIds }, 12) as RecommendedResource[];
    },
  });
}
