import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Star, MapPin, Eye, Share2, Users } from 'lucide-react';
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

  // ───────────── COMPACT (Trending Schools) — text overlaid ON cover image ─────────────
  if (compact) {
    return (
      <Link to={`/schools/${school.slug}`} className="block w-full">
        <Card className="relative overflow-hidden bg-black hover:shadow-xl transition-all duration-200 hover:-translate-y-0.5 h-full rounded-2xl aspect-[4/5]">
          {/* Cover image fills the whole card */}
          {school.cover_image_url ? (
            <OptimizedImage
              src={getOptimizedImageUrl(school.cover_image_url, { width: 600, quality: 75 })}
              alt={school.name}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-primary/40 to-secondary/40" />
          )}

          {/* Bottom gradient for text legibility */}
          <div className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-black/90 via-black/60 to-transparent pointer-events-none" />

          {/* Heart top-right */}
          <button
            type="button"
            aria-label="Favorite"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
            className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-black/40 backdrop-blur flex items-center justify-center text-white hover:bg-black/60"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </button>

          {/* Overlay content - all text directly on image */}
          <div className="absolute inset-x-0 bottom-0 p-3 flex items-end gap-2 z-[1]">
            {/* Logo */}
            <div className="w-11 h-11 rounded-xl border-2 border-white bg-white shadow-lg overflow-hidden shrink-0">
              {school.logo_url ? (
                <OptimizedImage
                  src={getOptimizedImageUrl(school.logo_url, { width: 96, quality: 80 })}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-muted">
                  <span className="text-base font-bold text-muted-foreground">{school.name.charAt(0)}</span>
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-sm uppercase line-clamp-1 tracking-tight text-white drop-shadow">{school.name}</h3>

              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="mt-0.5 flex items-center gap-1 text-[11px]"
              >
                <MapPin className="h-3 w-3 text-red-400 shrink-0" />
                <span className="text-white/90">{school.district || 'Uganda'}</span>
                <span className="text-white/60">•</span>
                <span className="text-red-400 font-medium">{distanceLabel}</span>
              </a>

              <div className="mt-0.5 flex items-center gap-1">
                <Stars size="h-3 w-3" />
                <span className="text-[11px] text-white/90 ml-1">
                  {(school.average_rating || 0).toFixed(1)} ({school.ratings_count || 0})
                </span>
              </div>
            </div>
          </div>
        </Card>
      </Link>
    );
  }

  // ───────────── LIST (All Schools) — horizontal layout per image 1 ─────────────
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

  return (
    <Card className="overflow-hidden bg-card card-interactive group rounded-xl">
      <Link to={`/schools/${school.slug}`} className="flex flex-row h-full">
        {/* Image left (~38% width on mobile, fixed ratio) */}
        <div className="relative w-[38%] sm:w-44 shrink-0 bg-muted overflow-hidden">
          {school.cover_image_url ? (
            <OptimizedImage
              src={getOptimizedImageUrl(school.cover_image_url, { width: 320, quality: 72 })}
              alt={school.name}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
              <span className="text-3xl font-bold text-muted-foreground">{school.name.charAt(0)}</span>
            </div>
          )}
          {/* Logo overlay at bottom-right of image */}
          <div className="absolute bottom-1.5 right-1.5 w-10 h-10 rounded-full border-2 border-white bg-white shadow-md overflow-hidden">
            {school.logo_url ? (
              <OptimizedImage
                src={getOptimizedImageUrl(school.logo_url, { width: 80, quality: 80 })}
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

        {/* Details right */}
        <div className="flex-1 p-3 flex flex-col min-w-0">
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
              {(school.average_rating || 0).toFixed(1)}
            </span>
          </div>

          {/* Stats + actions row */}
          <div className="flex items-center gap-3 mt-1 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              {school.followers_count || 0}
            </span>
            <span className="flex items-center gap-1">
              <Eye className="h-3 w-3" />
              {school.view_count || 0}
            </span>
            <span className="ml-auto text-primary font-medium">view</span>
            <button
              onClick={handleShare}
              className="inline-flex items-center gap-1 text-primary font-medium hover:underline"
              aria-label="Share school"
            >
              <Share2 className="h-3 w-3" />
              share
            </button>
          </div>

          {/* Type badges */}
          {(school.boarding_type || school.gender_type) && (
            <div className="flex flex-wrap gap-1 mt-2">
              {school.boarding_type && (
                <Badge variant="secondary" className="bg-sky-100 text-sky-700 hover:bg-sky-100 text-[10px] px-2 py-0 h-5 font-medium rounded-md">
                  {school.boarding_type}
                </Badge>
              )}
              {school.gender_type && (
                <Badge
                  variant="secondary"
                  className={`text-[10px] px-2 py-0 h-5 font-medium rounded-md ${
                    school.gender_type === 'Girls Only'
                      ? 'bg-pink-100 text-pink-700 hover:bg-pink-100'
                      : school.gender_type === 'Boys Only'
                        ? 'bg-blue-100 text-blue-700 hover:bg-blue-100'
                        : 'bg-violet-100 text-violet-700 hover:bg-violet-100'
                  }`}
                >
                  {school.gender_type}
                </Badge>
              )}
            </div>
          )}
        </div>
      </Link>
    </Card>
  );
};

export default SchoolCard;
