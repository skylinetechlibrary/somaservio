import { Link } from 'react-router-dom';
import { School, ChevronRight, MapPin, Star, Eye } from 'lucide-react';
import { useTrendingSchools } from '@/hooks/useSchools';
import { Skeleton } from '@/components/ui/skeleton';
import OptimizedImage from '@/components/OptimizedImage';
import { getOptimizedImageUrl } from '@/lib/image-utils';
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
          {[1, 2, 3].map(i => (
            <Skeleton key={stablePrimitiveKey('trending-school-skeleton', i)} className="min-w-[220px] h-40 rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  if (schools.length === 0) return null;

  return (
    <section className="relative z-10 px-4 mb-6 lg:mb-10">
      <div className="flex items-center justify-between mb-3 lg:mb-5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-yellow-500/15 flex items-center justify-center">
            <School className="h-4 w-4 text-yellow-600" />
          </div>
          <h2 className="text-base lg:text-xl font-bold">Trending Schools</h2>
        </div>
        <Link to="/schools" className="flex items-center gap-0.5 text-xs lg:text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
          View All <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="rail-to-grid lg:grid-cols-4 flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 lg:px-0 snap-x snap-mandatory scrollbar-hide">
        {dedupeById(schools).slice(0, 8).map(school => (
          <Link key={school.id} to={`/schools/${school.slug}`} className="snap-start shrink-0 w-[220px] lg:w-auto">
            <div className="rounded-2xl border border-border/50 overflow-hidden bg-card shadow-sm hover:shadow-md transition-all duration-200 active:scale-[0.98] card-interactive h-full">
              <div className="relative h-28 lg:h-36">
                {school.cover_image_url ? (
                  <OptimizedImage
                    src={getOptimizedImageUrl(school.cover_image_url, { width: 440, quality: 70 })}
                    alt={school.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-yellow-500/20 to-accent/20 flex items-center justify-center">
                    <School className="h-10 w-10 text-muted-foreground/30" />
                  </div>
                )}
                {/* Logo overlay */}
                {school.logo_url && (
                  <div className="absolute bottom-2 left-2 w-10 h-10 rounded-lg border-2 border-card bg-card overflow-hidden shadow-sm">
                    <OptimizedImage
                      src={getOptimizedImageUrl(school.logo_url, { width: 80, quality: 75 })}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
              <div className="p-2.5 lg:p-3">
                <p className="text-[11px] lg:text-[13px] font-semibold leading-snug line-clamp-1 mb-1">{school.name}</p>
                <div className="flex items-center gap-1 text-[10px] lg:text-[11px] text-muted-foreground mb-1">
                  <MapPin className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate">{school.district || 'Uganda'}</span>
                </div>
                <div className="flex items-center gap-2 text-[10px] lg:text-[11px] text-muted-foreground">
                  {school.average_rating ? (
                    <span className="flex items-center gap-0.5">
                      <Star className="h-2.5 w-2.5 text-yellow-500 fill-yellow-500" />
                      {school.average_rating.toFixed(1)}
                    </span>
                  ) : null}
                  <span className="flex items-center gap-0.5">
                    <Eye className="h-2.5 w-2.5" />{school.view_count || 0}
                  </span>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

export default TrendingSchoolsSection;
