import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type CommunicationType = "announcement" | "advert" | "alert";
export type CommunicationPriority = "high" | "normal" | "low";

export interface PlatformCommunication {
  id: string;
  message: string;
  link_url: string | null;
  type: CommunicationType;
  priority: CommunicationPriority;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
}

const CACHE_KEY = "platform_communications_cache";
const PRIORITY_RANK: Record<CommunicationPriority, number> = { high: 0, normal: 1, low: 2 };

const sortAndFilter = (rows: PlatformCommunication[]): PlatformCommunication[] => {
  const now = Date.now();
  return rows
    .filter((r) => {
      if (!r.is_active) return false;
      if (r.starts_at && new Date(r.starts_at).getTime() > now) return false;
      if (r.ends_at && new Date(r.ends_at).getTime() < now) return false;
      return true;
    })
    .sort((a, b) => {
      const p = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (p !== 0) return p;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
};

export const usePlatformCommunications = () => {
  const [items, setItems] = useState<PlatformCommunication[]>(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) return sortAndFilter(JSON.parse(cached));
    } catch {}
    return [];
  });

  useEffect(() => {
    let mounted = true;

    const fetchData = async () => {
      const { data, error } = await (supabase as any)
        .from("platform_communications")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      if (error || !mounted) return;
      const filtered = sortAndFilter(data || []);
      setItems(filtered);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(data || []));
      } catch {}
    };

    fetchData();

    const channel = (supabase as any)
      .channel("platform-communications-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "platform_communications" },
        () => fetchData()
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, []);

  return items;
};
