import { Skeleton } from '@/components/ui/skeleton';
import { GraduationCap } from 'lucide-react';
import SchoolCard from './SchoolCard';
import type { School } from './types';

interface SchoolsListProps {
  schools: School[];
  loading: boolean;
}

const SchoolsList = ({ schools, loading }: SchoolsListProps) => {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} className="h-32 rounded-lg md:h-56" />
        ))}
      </div>
    );
  }

  if (schools.length === 0) {
    return (
      <div className="text-center py-16">
        <GraduationCap className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-xl font-semibold mb-2">No schools found</h3>
        <p className="text-muted-foreground">
          Try adjusting your filters or search terms
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {schools.map((school) => (
        <SchoolCard key={school.id} school={school} />
      ))}
    </div>
  );
};

export default SchoolsList;
