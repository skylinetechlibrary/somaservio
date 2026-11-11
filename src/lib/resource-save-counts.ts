import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Library save totals come from a counts-only RPC (saved_resources rows stay
 * private to their owner). Cards on the same screen share one batched request.
 */
const cache = new Map<string, number>();
let pending = new Set<string>();
let waiters: Array<() => void> = [];
let timer: ReturnType<typeof setTimeout> | null = null;

async function flush() {
  const ids = Array.from(pending);
  const done = waiters;
  pending = new Set();
  waiters = [];
  timer = null;
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    try {
      const { data } = await (supabase as any).rpc("get_resource_save_counts", { _ids: chunk });
      chunk.forEach((id) => cache.set(id, 0));
      for (const row of (data as Array<{ resource_id: string; save_count: number }>) || []) {
        cache.set(row.resource_id, Number(row.save_count) || 0);
      }
    } catch {
      /* leave uncached; the card keeps showing what it has */
    }
  }
  done.forEach((fn) => fn());
}

function loadSaveCount(id: string): Promise<number | undefined> {
  if (cache.has(id)) return Promise.resolve(cache.get(id));
  pending.add(id);
  if (!timer) timer = setTimeout(() => void flush(), 30);
  return new Promise((resolve) => waiters.push(() => resolve(cache.get(id))));
}

/** Applies a save/unsave to the shared total so other cards for the same resource agree. */
export function bumpSaveCount(id: string, delta: number) {
  cache.set(id, Math.max(0, (cache.get(id) ?? 0) + delta));
}

export function useResourceSaveCount(id: string, enabled: boolean) {
  const [count, setCount] = useState<number>(() => cache.get(id) ?? 0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void loadSaveCount(id).then((n) => { if (active && n !== undefined) setCount(n); });
    return () => { active = false; };
  }, [id, enabled]);
  return [count, setCount] as const;
}
