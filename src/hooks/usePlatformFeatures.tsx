import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isFeatureEnabled, pathAllowedByFeatures } from "@/lib/platform-features";

const db = supabase as any;

export interface PlatformFeature {
  key: string;
  enabled: boolean;
  label: string | null;
  description: string | null;
  depends_on: string[];
  updated_at: string;
}

type PlatformFeaturesResult = UseQueryResult<PlatformFeature[], Error>;
const PlatformFeaturesContext = createContext<PlatformFeaturesResult | null>(null);

/** One query and one realtime subscription for every feature consumer. */
export const PlatformFeaturesProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["platform-features"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await db.from("platform_features").select("*").order("key");
      if (error) throw error;
      return (data || []) as PlatformFeature[];
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel(`platform-features-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "platform_features" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["platform-features"] });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "platform_features" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["platform-features"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return <PlatformFeaturesContext.Provider value={query}>{children}</PlatformFeaturesContext.Provider>;
};

/** The existing platform_features table remains the single source of truth. */
export const usePlatformFeatures = () => {
  const context = useContext(PlatformFeaturesContext);
  if (!context) throw new Error("usePlatformFeatures must be used within PlatformFeaturesProvider");
  return context;
};

export const useFeatureEnabled = (key: string) => {
  const { data, isLoading } = usePlatformFeatures();
  return { enabled: isFeatureEnabled(data ?? [], key), loading: isLoading };
};

export const useFeaturesEnabled = (keys: string[]) => {
  const { data, isLoading } = usePlatformFeatures();
  return {
    enabled: keys.every((key) => isFeatureEnabled(data ?? [], key)),
    loading: isLoading,
  };
};

export const useCoursesEnabled = () => useFeatureEnabled("courses");

/** Navigation and shared shortcuts use the same dependency-aware route map. */
export const useFeatureAllowsPath = () => {
  const { data } = usePlatformFeatures();
  return (path: string) => pathAllowedByFeatures(data ?? [], path);
};

/** Admin-only: flip a switch. Dependency choices and feature data stay intact. */
export const useSetPlatformFeature = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, enabled }: { key: string; enabled: boolean }) => {
      const { data: auth } = await supabase.auth.getUser();
      const { error } = await db
        .from("platform_features")
        .update({ enabled, updated_by: auth?.user?.id ?? null })
        .eq("key", key);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["platform-features"] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
  });
};
