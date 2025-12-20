import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Star, MapPin, GraduationCap, Users } from 'lucide-react';
import type { School } from './types';

interface SchoolCardProps {
  school: School;
  compact?: boolean;
}

const SchoolCard = ({ school, compact = false }: SchoolCardProps) => {
  const categoryLabels = {
    nursery: 'Nursery',
    primary: 'Primary',
    secondary: 'Secondary',
    mixed: 'Mixed',
  };

  const curriculumLabels = {
    local: 'Local',
    cambridge: 'Cambridge',
    international: 'International',
    mixed: 'Mixed',
  };

  if (compact) {
    return (
      <Link to={`/schools/${school.slug}`} className="block min-w-[200px] max-w-[220px]">
        <Card className="overflow-hidden hover:shadow-lg transition-shadow h-full">
          <div className="relative h-28">
            {school.cover_image_url ? (
              <img
                src={school.cover_image_url}
                alt={school.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                <GraduationCap className="h-10 w-10 text-muted-foreground" />
              </div>
            )}
            {school.logo_url && (
              <img
                src={school.logo_url}
                alt={`${school.name} logo`}
                className="absolute -bottom-4 left-3 w-10 h-10 rounded-full border-2 border-background object-cover bg-background"
              />
            )}
          </div>
          <CardContent className="pt-6 pb-3 px-3">
            <h3 className="font-semibold text-sm line-clamp-1">{school.name}</h3>
            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
              <MapPin className="h-3 w-3" />
              {school.district}
            </p>
            <div className="flex items-center gap-1 mt-2">
              <Star className="h-3 w-3 fill-secondary text-secondary" />
              <span className="text-xs font-medium">{school.average_rating || 0}</span>
            </div>
          </CardContent>
        </Card>
      </Link>
    );
  }

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <div className="relative h-36 sm:h-44">
        {school.cover_image_url ? (
          <img
            src={school.cover_image_url}
            alt={school.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
            <GraduationCap className="h-16 w-16 text-muted-foreground" />
          </div>
        )}
        {school.logo_url && (
          <img
            src={school.logo_url}
            alt={`${school.name} logo`}
            className="absolute -bottom-6 left-4 w-14 h-14 rounded-full border-3 border-background object-cover bg-background shadow-md"
          />
        )}
        {school.is_verified && (
          <Badge className="absolute top-2 right-2 bg-green-500 text-white text-xs">
            Verified
          </Badge>
        )}
      </div>
      <CardContent className="pt-8 pb-4">
        <div className="flex justify-between items-start mb-2">
          <h3 className="font-bold text-lg line-clamp-1">{school.name}</h3>
          <div className="flex items-center gap-1">
            <Star className="h-4 w-4 fill-secondary text-secondary" />
            <span className="text-sm font-medium">{school.average_rating || 0}</span>
            <span className="text-xs text-muted-foreground">({school.ratings_count || 0})</span>
          </div>
        </div>
        
        <p className="text-sm text-muted-foreground flex items-center gap-1 mb-3">
          <MapPin className="h-4 w-4" />
          {school.district}
        </p>

        <div className="flex flex-wrap gap-2 mb-4">
          <Badge variant="secondary" className="text-xs">
            {categoryLabels[school.category]}
          </Badge>
          <Badge variant="outline" className="text-xs">
            {curriculumLabels[school.curriculum]}
          </Badge>
          {school.followers_count ? (
            <Badge variant="outline" className="text-xs">
              <Users className="h-3 w-3 mr-1" />
              {school.followers_count} followers
            </Badge>
          ) : null}
        </div>

        <Link to={`/schools/${school.slug}`}>
          <Button className="w-full" size="sm">
            View School
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
};

export default SchoolCard;
