import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserLevel, matchesUserLevel } from "@/hooks/useUserLevel";
import { fetchPublicProfile } from "@/lib/public-profiles";

export function useProfileExtraContent(ownerId?: string, viewerId?: string, publicOnly = false) {
  const { level, loading } = useUserLevel();
  return useQuery({
    queryKey: ["profile-extra-content", ownerId, viewerId, level, publicOnly],
    enabled: !!ownerId && !!viewerId && !loading,
    staleTime: 5 * 60 * 1000, gcTime: 10 * 60 * 1000, refetchOnWindowFocus: false,
    queryFn: async () => {
      const db = supabase as any;
      let coursesQuery = db.from("courses").select("*").eq("owner_id", ownerId).is("school_id", null);
      let listingsQuery = db.from("provider_services").select("*,provider:service_providers!inner(*,category:service_categories(name))").eq("provider.user_id", ownerId);
      if (publicOnly || ownerId !== viewerId) {
        coursesQuery = coursesQuery.eq("status", "published");
        listingsQuery = listingsQuery.eq("is_active", true).eq("provider.status", "approved").eq("provider.is_active", true);
      }
      const [jobsResult, coursesResult, listingsResult] = await Promise.all([
        db.from("jobs").select("*").eq("user_id", ownerId).order("created_at", { ascending: false }),
        coursesQuery.order("created_at", { ascending: false }),
        listingsQuery.order("created_at", { ascending: false }),
      ]);
      for (const result of [jobsResult, coursesResult, listingsResult]) if (result.error) throw result.error;
      const listings = (listingsResult.data || []).filter((row: any) => matchesUserLevel(row, level));
      const ownerProfile = (coursesResult.data || []).length ? (await fetchPublicProfile(ownerId)).data : null;
      const courses = (coursesResult.data || []).map((row: any) => ({ ...row, owner: ownerProfile }));
      return {
        jobs: (jobsResult.data || []).filter((row: any) => matchesUserLevel({ education_level: row.class_level }, level)),
        courses: courses.filter((row: any) => matchesUserLevel(row, level)),
        goods: listings.filter((row: any) => row.post_type === "product"),
        services: listings.filter((row: any) => row.post_type === "service"),
      };
    },
  });
}