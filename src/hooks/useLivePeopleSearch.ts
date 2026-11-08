import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { filterPeople, LIVE_SEARCH_MIN_CHARS, type SearchablePerson } from "@/lib/live-people-search";

type Options = {
  rpc: "search_soma_users" | "search_soma_learners";
  schoolId: string;
  query: string;
  enabled?: boolean;
  /** Short pause so fast typing doesn't send one request per letter. */
  delayMs?: number;
};

/**
 * Search-as-you-type for existing SOMA accounts. Results narrow instantly
 * from what is already loaded, then the server answer for the latest text
 * replaces them. Older, slower answers are discarded.
 */
export function useLivePeopleSearch<T extends SearchablePerson>({
  rpc,
  schoolId,
  query,
  enabled = true,
  delayMs = 120,
}: Options) {
  const [results, setResults] = useState<T[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchedFor, setSearchedFor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const cacheRef = useRef(new Map<string, T[]>());
  const seqRef = useRef(0);

  useEffect(() => {
    cacheRef.current.clear();
  }, [schoolId, rpc]);

  useEffect(() => {
    const q = query.trim();
    const key = q.toLowerCase();
    const seq = ++seqRef.current;

    if (!enabled || q.length < LIVE_SEARCH_MIN_CHARS) {
      setResults([]);
      setSearching(false);
      setSearchedFor("");
      setError(null);
      return;
    }

    const cached = cacheRef.current.get(key);
    if (cached) {
      setResults(cached);
      setSearching(false);
      setSearchedFor(q);
      setError(null);
      return;
    }

    // Instant feedback: narrow the best already-known list for this text.
    let base: T[] | undefined;
    for (let i = key.length - 1; i >= LIVE_SEARCH_MIN_CHARS && !base; i--) {
      base = cacheRef.current.get(key.slice(0, i));
    }
    setResults((prev) => filterPeople(base ?? prev, q));
    setSearching(true);

    const timer = window.setTimeout(async () => {
      const { data, error: rpcError } = await (supabase as any).rpc(rpc, { _school_id: schoolId, _q: q });
      if (seq !== seqRef.current) return; // a newer keystroke owns the list
      setSearching(false);
      setSearchedFor(q);
      if (rpcError) {
        setError(rpcError.message);
        return;
      }
      const rows = (data || []) as T[];
      cacheRef.current.set(key, rows);
      setError(null);
      setResults(rows);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [query, schoolId, rpc, enabled, delayMs]);

  const reset = () => {
    seqRef.current++;
    setResults([]);
    setSearching(false);
    setSearchedFor("");
    setError(null);
  };

  return { results, searching, searchedFor, error, reset };
}
