import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as any;

export interface PlatformFeature {
  key: string;
  enabled: boolean;
  label: string | null;
  description: string | null;
  updated_at: string;
}

/**
 * Centralised platform feature switches (single source of truth).
 * Backed by `public.platform_features`; defaults to enabled when a key is missing
 * so a network hiccup never hides a working module.
 */
export const usePlatformFeatures = () =>
  useQuery({
    queryKey: ["platform-features"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await db.from("platform_features").select("*").order("key");
      if (error) throw error;
      return (data || []) as PlatformFeature[];
    },
  });

/** Returns `{ enabled, loading }` for a single feature key. */
export const useFeatureEnabled = (key: string) => {
  const { data, isLoading } = usePlatformFeatures();
  const row = data?.find((f) => f.key === key);
  return { enabled: row ? row.enabled : true, loading: isLoading };
};

export const useCoursesEnabled = () => useFeatureEnabled("courses");

/** Maps a route prefix to the platform feature that controls it. */
export const FEATURE_BY_PATH: Record<string, string> = {
  "/library": "library",
  "/courses": "courses",
  "/my-learning": "courses",
  "/schools": "schools",
  "/my-schools": "schools",
  "/school-dashboard": "schools",
  "/register-school": "schools",
  "/videos": "videos",
  "/anthems": "anthems",
  "/ai-tutor": "ai_tutor",
  "/messages": "messages",
  "/exams": "exams",
  "/exam-board": "exams",
  "/services": "services",
  "/provider-dashboard": "services",
  "/jobs": "jobs",
  "/saved-jobs": "jobs",
  "/my-applications": "jobs",
  "/job-seekers": "job_seekers",
  "/job-seeker-profile": "job_seekers",
  "/live-now": "live",
  "/go-live": "live",
  "/studio": "studio",
  "/creator": "studio",
};

/**
 * Returns a predicate that tells whether a navigation path is currently
 * allowed by the SOMA Admin platform feature switches.
 */
export const useFeatureAllowsPath = () => {
  const { data } = usePlatformFeatures();
  return (path: string) => {
    const key = FEATURE_BY_PATH[path];
    if (!key) return true;
    const row = data?.find((f) => f.key === key);
    return row ? row.enabled : true;
  };
};


/** Admin-only: flip a platform feature on or off. Never touches feature data. */
export const useSetPlatformFeature = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, enabled }: { key: string; enabled: boolean }) => {
      const { data: auth } = await supabase.auth.getUser();
      const { error } = await db
        .from("platform_features")
        .update({ enabled, updated_by: auth?.user?.id ?? null })
        .eq("key", key);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["platform-features"] });
      qc.invalidateQueries({ queryKey: ["courses"] });
    },
  });
};
