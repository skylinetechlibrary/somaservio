import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Star, MapPin, Eye, Share2, Users, Heart } from 'lucide-react';
import OptimizedImage from '@/components/OptimizedImage';
import { getOptimizedImageUrl } from '@/lib/image-utils';
import { useUserLocation } from '@/hooks/useUserLocation';
import { haversineKm, formatDistance, buildMapsUrl } from '@/lib/geolocation';
import type { School } from './types';

interface SchoolCardProps {
  school: School;
  compact?: boolean;
}

const SchoolCard = ({ school, compact = false }: SchoolCardProps) => {
  const { coords } = useUserLocation();
  const distanceKm =
    coords && school.location_lat != null && school.location_lng != null
      ? haversineKm(coords, { lat: school.location_lat, lng: school.location_lng })
      : null;
  const mapsHref = buildMapsUrl(
    { lat: school.location_lat, lng: school.location_lng, address: school.address, name: school.name },
    coords
  );
  const distanceLabel = distanceKm != null ? formatDistance(distanceKm) : '— km away';

  const Stars = ({ size = 'h-3.5 w-3.5' }: { size?: string }) => (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${size} ${star <= Math.round(school.average_rating || 0) ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground/40'}`}
        />
      ))}
    </div>
  );

  const handleShare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/schools/${school.slug}`;
    if (navigator.share) {
      navigator.share({ title: school.name, url }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(url);
    }
  };

  // ───────────── COMPACT (Trending Schools) — LANDSCAPE card, text overlaid on cover ─────────────
  if (compact) {
    return (
      <Link to={`/schools/${school.slug}`} className="block w-full">
        <Card className="relative overflow-hidden bg-black hover:shadow-xl transition-all duration-200 hover:-translate-y-0.5 h-full rounded-2xl aspect-[4/3]">
          {/* Cover image fills entire card */}
          {school.cover_image_url ? (
            <OptimizedImage
              src={getOptimizedImageUrl(school.cover_image_url, { width: 600, quality: 75 })}
              alt={school.name}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-primary/40 to-secondary/40" />
          )}

          {/* Top dark band with school name */}
          <div className="absolute inset-x-0 top-0 px-3 py-2 bg-gradient-to-b from-black/85 via-black/60 to-transparent z-[1]">
            <h3 className="font-bold text-xs sm:text-sm uppercase tracking-tight text-white drop-shadow line-clamp-1 text-center">
              {school.name}
            </h3>
          </div>

          {/* Bottom gradient for legibility */}
          <div className="absolute inset-x-0 bottom-0 h-[60%] bg-gradient-to-t from-black/90 via-black/55 to-transparent pointer-events-none" />

          {/* Heart top-right */}
          <button
            type="button"
            aria-label="Favorite"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
            className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full bg-black/40 backdrop-blur flex items-center justify-center text-white hover:bg-black/60"
          >
            <Heart className="h-3.5 w-3.5" />
          </button>

          {/* Bottom overlay content */}
          <div className="absolute inset-x-0 bottom-0 p-3 z-[1]">
            <a
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center gap-1 text-[11px] sm:text-xs"
            >
              <MapPin className="h-3 w-3 text-red-400 shrink-0" />
              <span className="text-white/95 font-medium">{school.district || 'Uganda'}</span>
              <span className="text-white/60">•</span>
              <span className="text-red-400 font-semibold">{distanceLabel}</span>
            </a>

            {school.tagline && (
              <p className="mt-1 text-center text-[11px] italic text-white/80 line-clamp-1">
                "{school.tagline}"
              </p>
            )}

            <div className="mt-2 flex items-end justify-between gap-2">
              {/* Logo bottom-left */}
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg border-2 border-white bg-white shadow-lg overflow-hidden shrink-0">
                {school.logo_url ? (
                  <OptimizedImage
                    src={getOptimizedImageUrl(school.logo_url, { width: 96, quality: 80 })}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-muted">
                    <span className="text-sm font-bold text-muted-foreground">{school.name.charAt(0)}</span>
                  </div>
                )}
              </div>

              {/* Stars + rating + view */}
              <div className="flex items-center gap-1.5">
                <Stars size="h-3 w-3" />
                <span className="text-[11px] text-white/95 font-medium">
                  {(school.average_rating || 0).toFixed(1)} ({school.ratings_count || 0})
                </span>
                <span className="text-[11px] text-sky-300 font-semibold ml-1">view</span>
              </div>
            </div>
          </div>
        </Card>
      </Link>
    );
  }

  // ───────────── LIST card ─────────────
  // Mobile: horizontal (image left). Desktop (md+): vertical stacked (image top).
  return (
    <Card className="overflow-hidden bg-card card-interactive group rounded-xl">
      <Link to={`/schools/${school.slug}`} className="flex flex-row md:flex-col h-full">
        {/* IMAGE: mobile left, desktop top */}
        <div className="relative w-[38%] sm:w-44 md:w-full md:h-44 shrink-0 bg-muted overflow-hidden">
          {school.cover_image_url ? (
            <OptimizedImage
              src={getOptimizedImageUrl(school.cover_image_url, { width: 480, quality: 72 })}
              alt={school.name}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
              <span className="text-3xl font-bold text-muted-foreground">{school.name.charAt(0)}</span>
            </div>
          )}
          {/* Logo overlay — mobile bottom-right, desktop bottom-left overlapping */}
          <div className="absolute bottom-1.5 right-1.5 md:right-auto md:left-3 md:-bottom-5 w-10 h-10 md:w-12 md:h-12 rounded-full border-2 border-white bg-white shadow-md overflow-hidden">
            {school.logo_url ? (
              <OptimizedImage
                src={getOptimizedImageUrl(school.logo_url, { width: 96, quality: 80 })}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-muted">
                <span className="text-sm font-bold text-muted-foreground">{school.name.charAt(0)}</span>
              </div>
            )}
          </div>
        </div>

        {/* DETAILS: mobile right, desktop below */}
        <div className="flex-1 p-3 md:pt-6 flex flex-col min-w-0">
          <h3 className="font-bold text-sm sm:text-base uppercase line-clamp-1 tracking-tight">{school.name}</h3>

          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="mt-0.5 flex items-center gap-1 text-xs hover:underline"
          >
            <MapPin className="h-3 w-3 text-destructive shrink-0" />
            <span className="text-foreground/80">{school.district || 'Uganda'}</span>
            <span className="text-muted-foreground">•</span>
            <span className="text-destructive font-medium">{distanceLabel}</span>
          </a>

          <div className="mt-1 flex items-center gap-1">
            <Stars size="h-3 w-3" />
            <span className="text-[11px] text-muted-foreground ml-0.5">
              {(school.average_rating || 0).toFixed(1)} ({school.ratings_count || 0})
            </span>
          </div>

          {/* Stats + actions row */}
          <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Eye className="h-3 w-3" />
              {school.view_count || 0}
            </span>
            <span className="flex items-center gap-1">
              <Heart className="h-3 w-3" />
              {school.followers_count || 0}
            </span>
            <button
              onClick={handleShare}
              className="ml-auto inline-flex items-center gap-1 text-primary font-medium hover:underline"
              aria-label="Share school"
            >
              <Share2 className="h-3 w-3" />
              Share
            </button>
            <span className="inline-flex items-center gap-1 text-primary font-medium">
              <Eye className="h-3 w-3" />
              View
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
};

export default SchoolCard;
