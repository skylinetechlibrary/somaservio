import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Star, MapPin, BadgeCheck } from "lucide-react";

interface ServiceProviderCardProps {
  provider: {
    id: string;
    business_name: string;
    slug: string;
    description: string;
    logo_url: string;
    district: string;
    is_verified: boolean;
    category?: { name: string; slug: string };
    subcategory?: { name: string };
    avg_rating?: number;
  };
  onClick: () => void;
}

export const ServiceProviderCard = ({ provider, onClick }: ServiceProviderCardProps) => {
  return (
    <Card 
      className="cursor-pointer hover:shadow-md transition-all hover:border-primary/50 overflow-hidden"
      onClick={onClick}
    >
      <CardContent className="p-3">
        <div className="flex gap-3">
          <Avatar className="h-12 w-12 rounded-lg flex-shrink-0">
            <AvatarImage src={provider.logo_url} alt={provider.business_name} className="object-cover" />
            <AvatarFallback className="rounded-lg bg-primary/10 text-primary font-semibold text-sm">
              {provider.business_name.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-1">
              <div className="flex items-center gap-1 min-w-0 flex-1">
                <h3 className="font-semibold text-sm truncate">{provider.business_name}</h3>
                {provider.is_verified && (
                  <BadgeCheck className="h-4 w-4 text-primary flex-shrink-0" />
                )}
              </div>
              {provider.avg_rating !== undefined && provider.avg_rating > 0 && (
                <div className="flex items-center gap-0.5 text-xs flex-shrink-0 bg-muted px-1.5 py-0.5 rounded">
                  <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
                  <span className="font-medium">{provider.avg_rating.toFixed(1)}</span>
                </div>
              )}
            </div>
            
            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
              <MapPin className="h-3 w-3 flex-shrink-0" />
              <span className="truncate">{provider.district}</span>
            </div>

            <p className="text-xs text-muted-foreground line-clamp-2 mt-1.5">
              {provider.description || "No description available"}
            </p>

            <div className="flex flex-wrap gap-1 mt-2">
              {provider.category && (
                <Badge variant="secondary" className="text-[10px] h-5 px-1.5">
                  {provider.category.name}
                </Badge>
              )}
              {provider.subcategory && (
                <Badge variant="outline" className="text-[10px] h-5 px-1.5">
                  {provider.subcategory.name}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};