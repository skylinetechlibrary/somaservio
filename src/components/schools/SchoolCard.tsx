import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Star, MapPin, Users, Eye, Share2 } from 'lucide-react';
import type { School } from './types';

interface SchoolCardProps {
  school: School;
  compact?: boolean;
}

const SchoolCard = ({ school, compact = false }: SchoolCardProps) => {
  // Compact version for Trending Schools (hero-style card)
  if (compact) {
    return (
      <Link to={`/schools/${school.slug}`} className="block min-w-[280px] max-w-[320px]">
        <Card className="overflow-hidden hover:shadow-lg transition-shadow h-full relative">
          {/* Cover Image Background */}
          <div className="relative h-48">
            {school.cover_image_url ? (
              <img
                src={school.cover_image_url}
                alt={school.name}
                className="w-full h-full object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary/30 to-secondary/30" />
            )}
            
            {/* Overlay gradient for text readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
            
            {/* School Name at top */}
            <div className="absolute top-3 left-0 right-0 text-center">
              <h3 className="text-white font-bold text-lg uppercase tracking-wide px-2 line-clamp-2">
                {school.name}
              </h3>
            </div>
            
            {/* Bottom content */}
            <div className="absolute bottom-0 left-0 right-0 p-3">
              <div className="flex items-end justify-between">
                {/* Logo - Square with rounded corners */}
                <div className="flex items-end gap-3">
                  {school.logo_url ? (
                    <img
                      src={school.logo_url}
                      alt={`${school.name} logo`}
                      className="w-14 h-14 rounded-lg border-2 border-white object-cover bg-white shadow-md"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg border-2 border-white bg-muted flex items-center justify-center shadow-md">
                      <span className="text-xl font-bold text-muted-foreground">
                        {school.name.charAt(0)}
                      </span>
                    </div>
                  )}
                  
                  <div className="text-white space-y-0.5">
                    <p className="text-sm flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {school.district}
                    </p>
                    {school.motto && (
                      <p className="text-xs italic opacity-90">"{school.motto}"</p>
                    )}
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-3 w-3 ${
                            star <= (school.average_rating || 0)
                              ? 'fill-yellow-400 text-yellow-400'
                              : 'text-gray-400'
                          }`}
                        />
                      ))}
                      <span className="text-xs ml-1">
                        {school.average_rating || 0} ({school.ratings_count || 0} ratings)
                      </span>
                    </div>
                  </div>
                </div>
                
                {/* View link */}
                <span className="text-primary font-medium text-sm hover:underline">
                  view
                </span>
              </div>
            </div>
          </div>
        </Card>
      </Link>
    );
  }

  // List view for All Schools section (horizontal card)
  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow bg-card">
      <Link to={`/schools/${school.slug}`} className="flex">
        {/* Left: School Image (square) */}
        <div className="w-28 h-28 sm:w-36 sm:h-36 flex-shrink-0">
          {school.cover_image_url ? (
            <img
              src={school.cover_image_url}
              alt={school.name}
              className="w-full h-full object-cover"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
              <span className="text-3xl font-bold text-muted-foreground">
                {school.name.charAt(0)}
              </span>
            </div>
          )}
        </div>
        
        {/* Right: Details */}
        <div className="flex-1 p-3 flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-base line-clamp-1">{school.name}</h3>
            <p className="text-sm text-destructive flex items-center gap-1 mt-0.5">
              <MapPin className="h-3 w-3" />
              {school.district}
            </p>
            
            {/* Star Rating */}
            <div className="flex items-center gap-1 mt-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-3 w-3 ${
                    star <= (school.average_rating || 0)
                      ? 'fill-yellow-400 text-yellow-400'
                      : 'text-muted-foreground'
                  }`}
                />
              ))}
              <span className="text-xs text-muted-foreground ml-1">
                {school.average_rating || 0}
              </span>
            </div>
          </div>
          
          {/* Stats row */}
          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Users className="h-3 w-3" />
              <span>{school.followers_count || 0}</span>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Eye className="h-3 w-3" />
              <span>{school.view_count || 0}</span>
            </div>
            <button 
              onClick={(e) => {
                e.preventDefault();
                navigator.share?.({ 
                  title: school.name, 
                  url: `/schools/${school.slug}` 
                });
              }}
              className="ml-auto text-primary text-xs font-medium flex items-center gap-1 hover:underline"
            >
              <Share2 className="h-3 w-3" />
              share
            </button>
          </div>
        </div>
      </Link>
    </Card>
  );
};

export default SchoolCard;
