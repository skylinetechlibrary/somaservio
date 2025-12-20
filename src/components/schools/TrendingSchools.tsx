import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { TrendingUp } from 'lucide-react';
import SchoolCard from './SchoolCard';
import { useTrendingSchools } from '@/hooks/useSchools';

const TrendingSchools = () => {
  const { schools, loading } = useTrendingSchools();

  if (loading) {
    return (
      <section className="py-6">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="h-5 w-5 text-secondary" />
            <h2 className="text-xl font-bold">Trending Schools</h2>
          </div>
          <div className="flex gap-4 overflow-hidden">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="min-w-[200px] h-48 rounded-lg" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (schools.length === 0) {
    return null;
  }

  return (
    <section className="py-6">
      <div className="container mx-auto px-4">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="h-5 w-5 text-secondary" />
          <h2 className="text-xl font-bold">Trending Schools</h2>
        </div>
        <ScrollArea className="w-full whitespace-nowrap">
          <div className="flex gap-4 pb-4">
            {schools.map((school) => (
              <SchoolCard key={school.id} school={school} compact />
            ))}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </section>
  );
};

export default TrendingSchools;
