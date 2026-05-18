import { Link } from 'react-router-dom';
import { School, ChevronRight } from 'lucide-react';
import { useTrendingSchools } from '@/hooks/useSchools';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import SchoolCard from '@/components/schools/SchoolCard';
import { dedupeById, stablePrimitiveKey } from '@/lib/stability';

const TrendingSchoolsSection = () => {
  const { schools, loading } = useTrendingSchools();

  if (loading) {
    return (
      <section className="relative z-10 px-4 mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold">🏫 Trending Schools</h2>
        </div>
        <div className="flex gap-3 overflow-hidden">
          {[1, 2, 3, 4].map(i => (
            <Skeleton key={stablePrimitiveKey('trending-school-skeleton', i)} className="min-w-[220px] h-48 rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  if (schools.length === 0) return null;

  const items = dedupeById(schools).slice(0, 8);

  return (
    <section className="relative z-10 px-4 mb-6 lg:mb-10">
      <div className="flex items-center justify-between mb-3 lg:mb-5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-yellow-500/15 flex items-center justify-center">
            <School className="h-4 w-4 text-yellow-600" />
          </div>
          <h2 className="text-base lg:text-xl font-bold">Trending Schools</h2>
        </div>
        <Button asChild variant="ghost" size="sm" className="text-xs lg:text-sm font-medium">
          <Link to="/schools" className="inline-flex items-center gap-0.5">
            View More <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {/* Mobile: horizontal rail. Tablet: 2-3 cols. Desktop: 4 per row. */}
      <div className="rail-to-grid lg:grid lg:grid-cols-4 flex gap-3 lg:gap-4 overflow-x-auto pb-2 -mx-4 px-4 lg:px-0 lg:mx-0 snap-x snap-mandatory scrollbar-hide">
        {items.map(school => (
          <div key={school.id} className="snap-start shrink-0 w-[220px] lg:w-auto">
            <SchoolCard school={school} compact />
          </div>
        ))}
      </div>
    </section>
  );
};

export default TrendingSchoolsSection;
