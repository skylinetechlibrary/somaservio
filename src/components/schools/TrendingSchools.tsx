import { Skeleton } from '@/components/ui/skeleton';
import { TrendingUp } from 'lucide-react';
import SchoolCard from './SchoolCard';
import { useTrendingSchools } from '@/hooks/useSchools';
import type { SchoolFilters } from './types';
import { dedupeById } from '@/lib/stability';

const TrendingSchools = ({ filters }: { filters?: SchoolFilters }) => {
  const { schools, loading } = useTrendingSchools(filters);

  if (loading) {
    return (
      <section className="py-6">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="h-5 w-5 text-secondary" />
            <h2 className="text-xl font-bold">Trending Schools</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-56 rounded-lg" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (schools.length === 0) return null;

  const items = dedupeById(schools).slice(0, 8);

  return (
    <section className="py-6">
      <div className="container mx-auto px-4">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="h-5 w-5 text-secondary" />
          <h2 className="text-xl font-bold">Trending Schools</h2>
        </div>
        {/* Mobile: horizontal scroll rail. Desktop: 4 full cards per row */}
        <div className="lg:grid lg:grid-cols-4 flex gap-3 lg:gap-4 overflow-x-auto lg:overflow-visible pb-2 -mx-4 px-4 lg:px-0 lg:mx-0 snap-x snap-mandatory lg:snap-none scrollbar-hide">
          {items.slice(0, 4).map((school) => (
            <div key={school.id} className="snap-start shrink-0 w-[280px] sm:w-[320px] lg:w-auto">
              <SchoolCard school={school} compact />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TrendingSchools;
