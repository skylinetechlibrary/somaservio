import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { paginate } from "@/lib/paginate";
import { useNavigationState } from '@/hooks/useNavigationState';
import { useNavigationReset } from '@/hooks/useNavigationReset';

/** Paged slice of a list; returns to page 1 whenever `resetKey` changes. */
export function usePagedItems<T>(items: T[], pageSize: number, resetKey: unknown = null, stateKey = 'portal.page') {
  const [page, setPage] = useNavigationState(stateKey, 1);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  useNavigationReset(() => setPage(1), [typeof resetKey === 'number' ? 'list' : resetKey]);
  const result = useMemo(() => paginate(items, page, pageSize), [items, page, pageSize]);
  const goTo = (next: number) => {
    setPage(next);
    anchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return { ...result, goTo, anchorRef };
}

interface Props {
  page: number;
  totalPages: number;
  total: number;
  from: number;
  to: number;
  onChange: (page: number) => void;
  label?: string;
}

export const PortalPagination = ({ page, totalPages, total, from, to, onChange, label = "items" }: Props) => {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs text-muted-foreground">
        {from}–{to} of {total} {label}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          className="h-8 rounded-lg px-2.5"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden min-[360px]:inline">Prev</span>
        </Button>
        <span className="min-w-[4.5rem] text-center text-xs font-medium">
          Page {page} of {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="h-8 rounded-lg px-2.5"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          aria-label="Next page"
        >
          <span className="hidden min-[360px]:inline">Next</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  );
};

export default PortalPagination;
