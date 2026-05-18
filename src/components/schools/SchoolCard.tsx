import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Star, MapPin, Eye, Share2, ExternalLink } from 'lucide-react';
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

  const DistanceLink = ({ className = '' }: { className?: string }) => (
    <a
      href={mapsHref}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex items-center gap-1 hover:underline ${className}`}
      aria-label={`Open ${school.name} in Google Maps`}
    >
      <MapPin className="h-3 w-3 shrink-0" />
      <span className="truncate">{school.district || 'Uganda'}</span>
      <span aria-hidden="true">•</span>
      <span className="whitespace-nowrap">{formatDistance(distanceKm)}</span>
    </a>
  );

  // Compact version for Trending Schools (hero-style card)
  if (compact) {
    return (
      <Link to={`/schools/${school.slug}`} className="block w-full">
        <Card className="overflow-hidden hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5 h-full">
          <div className="relative aspect-[4/3]">
            {school.cover_image_url ? (
              <OptimizedImage
                src={getOptimizedImageUrl(school.cover_image_url, { width: 480, quality: 72 })}
                alt={school.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary/30 to-secondary/30" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

            {/* Logo at bottom-left */}
            <div className="absolute bottom-2 left-2 w-12 h-12 rounded-lg border-2 border-white bg-white shadow-md overflow-hidden">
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
          </div>

          <div className="p-3">
            <h3 className="font-semibold text-sm line-clamp-1">{school.name}</h3>
            <div className="mt-1 text-xs text-muted-foreground">
              <DistanceLink />
            </div>
            <div className="flex items-center gap-1 mt-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-3 w-3 ${star <= Math.round(school.average_rating || 0) ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground/40'}`}
                />
              ))}
              <span className="text-[11px] text-muted-foreground ml-1">
                {(school.average_rating || 0).toFixed(1)} ({school.ratings_count || 0})
              </span>
            </div>
          </div>
        </Card>
      </Link>
    );
  }

  // Vertical card for All Schools listing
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
    <Card className="overflow-hidden bg-card card-interactive h-full flex flex-col group">
      <Link to={`/schools/${school.slug}`} className="flex flex-col h-full">
        {/* Cover with logo overlay (bottom-left) */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
          {school.cover_image_url ? (
            <OptimizedImage
              src={getOptimizedImageUrl(school.cover_image_url, { width: 640, quality: 72 })}
              alt={school.name}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
              <span className="text-4xl font-bold text-muted-foreground">{school.name.charAt(0)}</span>
            </div>
          )}
          <div className="absolute bottom-2 left-2 w-12 h-12 rounded-lg border-2 border-white bg-white shadow-md overflow-hidden">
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
        </div>

        {/* Details */}
        <div className="flex-1 p-3 flex flex-col bg-gray-950">
          <h3 className="font-semibold text-sm sm:text-base line-clamp-1 text-slate-100 bg-gray-950">{school.name}</h3>
          <div className="text-xs text-destructive mt-0.5">
            <DistanceLink />
          </div>

          <div className="flex items-center gap-1 mt-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`h-3 w-3 ${star <= Math.round(school.average_rating || 0) ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground/40'}`}
              />
            ))}
            <span className="text-[11px] text-muted-foreground ml-1">
              {(school.average_rating || 0).toFixed(1)} ({school.ratings_count || 0})
            </span>
          </div>

          {/* Stats + actions row: [views] [ratings] [share] [view] */}
          <div className="flex items-center gap-3 mt-auto pt-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Eye className="h-3 w-3" />
              {school.view_count || 0}
            </span>
            <span className="flex items-center gap-1">
              <Star className="h-3 w-3" />
              {school.ratings_count || 0}
            </span>
            <button
              onClick={handleShare}
              className="ml-auto inline-flex items-center gap-1 text-primary font-medium hover:underline"
              aria-label="Share school"
            >
              <Share2 className="h-3 w-3" />
              Share
            </button>
            <span className="inline-flex items-center gap-1 text-primary font-medium hover:underline">
              <ExternalLink className="h-3 w-3" />
              View
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
};

export default SchoolCard;
