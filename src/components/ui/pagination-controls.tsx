import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PaginationControlsProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  siblingCount?: number;
  className?: string;
  totalItems?: number;
  pageSize?: number;
}

function getPageRange(current: number, total: number, siblings: number): (number | "ellipsis")[] {
  const totalNumbers = siblings * 2 + 5; // first, last, current, 2*siblings, 2 ellipsis slots
  if (total <= totalNumbers) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const left = Math.max(current - siblings, 2);
  const right = Math.min(current + siblings, total - 1);
  const showLeftEllipsis = left > 2;
  const showRightEllipsis = right < total - 1;

  const pages: (number | "ellipsis")[] = [1];
  if (showLeftEllipsis) pages.push("ellipsis");
  else for (let i = 2; i < left; i++) pages.push(i);
  for (let i = left; i <= right; i++) pages.push(i);
  if (showRightEllipsis) pages.push("ellipsis");
  else for (let i = right + 1; i < total; i++) pages.push(i);
  pages.push(total);
  return pages;
}

export function PaginationControls({
  page,
  totalPages,
  onPageChange,
  siblingCount = 1,
  className,
  totalItems,
  pageSize,
}: PaginationControlsProps) {
  if (totalPages <= 1) return null;
  const pages = getPageRange(page, totalPages, siblingCount);
  const go = (p: number) => {
    const next = Math.min(Math.max(1, p), totalPages);
    if (next !== page) onPageChange(next);
  };

  return (
    <nav
      className={cn(
        "flex flex-col items-center justify-center gap-2 pt-4",
        className
      )}
      aria-label="Pagination"
    >
      {/* Controls stay centred on every breakpoint; the summary sits beneath. */}
      <div className="flex items-center gap-1">

        <Button
          variant="outline"
          size="sm"
          onClick={() => go(page - 1)}
          disabled={page === 1}
          aria-label="Previous page"
          className="h-8 px-2 sm:px-3"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline ml-1">Prev</span>
        </Button>
        <div className="flex items-center gap-1">
          {pages.map((p, idx) =>
            p === "ellipsis" ? (
              <span
                key={`e-${idx}`}
                className="h-8 w-8 inline-flex items-center justify-center text-muted-foreground"
                aria-hidden
              >
                <MoreHorizontal className="h-4 w-4" />
              </span>
            ) : (
              <Button
                key={p}
                variant={p === page ? "default" : "outline"}
                size="sm"
                onClick={() => go(p)}
                aria-current={p === page ? "page" : undefined}
                aria-label={`Page ${p}`}
                className="h-8 min-w-8 px-2 tabular-nums"
              >
                {p}
              </Button>
            )
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => go(page + 1)}
          disabled={page === totalPages}
          aria-label="Next page"
          className="h-8 px-2 sm:px-3"
        >
          <span className="hidden sm:inline mr-1">Next</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      {typeof totalItems === "number" && typeof pageSize === "number" && (
        <p className="text-xs text-muted-foreground tabular-nums">
          Showing {(page - 1) * pageSize + 1}
          {"–"}
          {Math.min(page * pageSize, totalItems)} of {totalItems}
        </p>
      )}
    </nav>

  );
}

export default PaginationControls;
