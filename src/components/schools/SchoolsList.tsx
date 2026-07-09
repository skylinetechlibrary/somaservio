import { useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { GraduationCap } from 'lucide-react';
import SchoolCard from './SchoolCard';
import { dedupeById } from '@/lib/stability';
import PaginationControls from '@/components/ui/pagination-controls';
import { usePagination, PUBLIC_PAGE_SIZE } from '@/hooks/usePagination';
import type { School } from './types';

interface SchoolsListProps {
  schools: School[];
  loading: boolean;
  pageSize?: number;
}

const SchoolsList = ({ schools, loading, pageSize = PUBLIC_PAGE_SIZE }: SchoolsListProps) => {
  const unique = useMemo(() => dedupeById(schools), [schools]);
  const { page, setPage, totalPages, pageItems, total } = usePagination(unique, {
    pageSize,
    resetKey: unique.length,
  });

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={`school-skel-${i}`} className="h-32 rounded-xl" />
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

  return (
    <div className="space-y-4">
      <div className="card-grid-stable grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4">
        {pageItems.map((school) => (
          <SchoolCard key={school.id} school={school} />
        ))}
      </div>
      <PaginationControls
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        totalItems={total}
        pageSize={pageSize}
      />
    </div>
  );
};

export default SchoolsList;
