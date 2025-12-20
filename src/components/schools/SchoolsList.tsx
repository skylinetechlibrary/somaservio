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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} className="h-72 rounded-lg" />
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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {schools.map((school) => (
        <SchoolCard key={school.id} school={school} />
      ))}
    </div>
  );
};

export default SchoolsList;
