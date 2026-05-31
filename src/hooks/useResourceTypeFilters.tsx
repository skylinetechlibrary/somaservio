import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface ResourceTypeFilterOption {
  id: string;
  resource_type: string;
  filter_key: string;
  option_id: string;
  option_name: string;
  display_order: number;
  applies_to_classes: string[] | null;
  active: boolean;
}

/**
 * Returns admin-managed filter options for a given resource type + filter key
 * (e.g. resource_type="past_papers", filter_key="paper_category"),
 * optionally restricted to options that apply to at least one of the provided classes
 * (an option with applies_to_classes=NULL applies to ALL classes).
 */
export const useResourceTypeFilters = (
  resourceType: string | null | undefined,
  filterKey: string,
  classLevels?: string[] | null,
) => {
  const [options, setOptions] = useState<ResourceTypeFilterOption[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!resourceType) {
      setOptions([]);
      return;
    }
    setLoading(true);
    (async () => {
      const { data, error } = await (supabase as any)
        .from("resource_type_filters")
        .select("*")
        .eq("resource_type", resourceType)
        .eq("filter_key", filterKey)
        .eq("active", true)
        .order("display_order");
      if (cancelled) return;
      if (error) {
        console.error("Failed to load resource type filters:", error);
        setOptions([]);
      } else {
        let rows = (data || []) as ResourceTypeFilterOption[];
        if (classLevels && classLevels.length > 0) {
          rows = rows.filter(
            (r) =>
              !r.applies_to_classes ||
              r.applies_to_classes.length === 0 ||
              r.applies_to_classes.some((c) => classLevels.includes(c)),
          );
        }
        setOptions(rows);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [resourceType, filterKey, (classLevels || []).join("|")]);

  return { options, loading };
};
