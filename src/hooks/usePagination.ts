import { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigationState } from './useNavigationState';
import { useNavigationReset } from './useNavigationReset';

export const PUBLIC_PAGE_SIZE = 20;
export const ADMIN_PAGE_SIZE = 25;
export const MANAGEMENT_PAGE_SIZE = 25;

interface UsePaginationOptions {
  stateKey?: string;
  pageSize?: number;
  /**
   * When this value changes (e.g. filters or search query), page resets to 1.
   * Pass a serializable value; it is stringified internally.
   */
  resetKey?: unknown;
  /** Scroll to top of window on page change. Default true. */
  scrollToTop?: boolean;
}

export function usePagination<T = unknown>(
  items: T[] | undefined | null,
  options: UsePaginationOptions = {}
) {
  const { pageSize = PUBLIC_PAGE_SIZE, resetKey, scrollToTop = true } = options;
  const [page, setPageInternal] = useNavigationState(options.stateKey ?? 'pagination.page', 1);

  const key = useMemo(() => {
    try { return typeof resetKey === 'number' ? 'list' : JSON.stringify(resetKey ?? null).replace(/:\d+("?)$/, '$1'); } catch { return String(resetKey); }
  }, [resetKey]);

  // Reset to page 1 when filters/search change
  useNavigationReset(() => {
    setPageInternal(1);
  }, [key]);

  const list = items || [];
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Clamp page if list shrinks
  useEffect(() => {
    if (total > 0 && page > totalPages) setPageInternal(totalPages);
  }, [page, totalPages, total]);

  const setPage = useCallback((p: number) => {
    setPageInternal(Math.min(Math.max(1, p), totalPages));
    if (scrollToTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [totalPages, scrollToTop]);

  const from = (page - 1) * pageSize;
  const to = from + pageSize;
  const pageItems = list.slice(from, to) as T[];

  return { page, setPage, totalPages, total, pageSize, from, to, pageItems };
}

/**
 * For server-side pagination: returns range indices for Supabase .range(from, to).
 */
export function useServerPagination(options: UsePaginationOptions & { total: number }) {
  const { pageSize = PUBLIC_PAGE_SIZE, resetKey, total, scrollToTop = true } = options;
  const [page, setPageInternal] = useNavigationState(options.stateKey ?? 'server-pagination.page', 1);

  const key = useMemo(() => {
    try { return typeof resetKey === 'number' ? 'list' : JSON.stringify(resetKey ?? null).replace(/:\d+("?)$/, '$1'); } catch { return String(resetKey); }
  }, [resetKey]);

  useNavigationReset(() => { setPageInternal(1); }, [key]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    if (total > 0 && page > totalPages) setPageInternal(totalPages);
  }, [page, totalPages, total]);

  const setPage = useCallback((p: number) => {
    setPageInternal(Math.min(Math.max(1, p), totalPages));
    if (scrollToTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [totalPages, scrollToTop]);

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  return { page, setPage, totalPages, from, to, pageSize };
}
