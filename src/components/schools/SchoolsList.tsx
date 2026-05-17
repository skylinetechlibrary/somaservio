import { useMemo, useState, useEffect } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, GraduationCap } from 'lucide-react';
import SchoolCard from './SchoolCard';
import { dedupeById } from '@/lib/stability';
import type { School } from './types';

interface SchoolsListProps {
  schools: School[];
  loading: boolean;
  pageSize?: number;
}

const SchoolsList = ({ schools, loading, pageSize = 15 }: SchoolsListProps) => {
  const [page, setPage] = useState(1);
  const unique = useMemo(() => dedupeById(schools), [schools]);
  const totalPages = Math.max(1, Math.ceil(unique.length / pageSize));

  // Reset to first page if filters shrink the list
  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);

  const start = (page - 1) * pageSize;
  const pageItems = unique.slice(start, start + pageSize);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={`school-skel-${i}`} className="h-56 rounded-lg" />
        ))}
      </div>
    );
  }

  if (unique.length === 0) {
    return (
      <div className="text-center py-16">
        <GraduationCap className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-xl font-semibold mb-2">No schools found</h3>
        <p className="text-muted-foreground">Try adjusting your filters or search terms</p>
      </div>
    );
  }

  const goto = (p: number) => {
    setPage(Math.min(Math.max(1, p), totalPages));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
        {pageItems.map((school) => (
          <SchoolCard key={school.id} school={school} />
        ))}
      </div>

      {totalPages > 1 && (
        <nav
          className="flex items-center justify-center gap-2 pt-2"
          aria-label="Schools pagination"
        >
          <Button
            variant="outline"
            size="sm"
            onClick={() => goto(page - 1)}
            disabled={page === 1}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline ml-1">Prev</span>
          </Button>
          <span className="text-sm text-muted-foreground tabular-nums px-2">
            Page <span className="font-semibold text-foreground">{page}</span> of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => goto(page + 1)}
            disabled={page === totalPages}
            aria-label="Next page"
          >
            <span className="hidden sm:inline mr-1">Next</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </nav>
      )}
    </div>
  );
};

export default SchoolsList;
