import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { BadgeCheck, Eye, Package, Wrench, Truck, MapPin } from "lucide-react";
import { useNavigate } from "react-router-dom";
import OptimizedImage from "@/components/OptimizedImage";
import { getOptimizedImageUrl } from "@/lib/image-utils";

interface ServiceProductCardProps {
  product: {
    id: string;
    name: string;
    description: string;
    price: number | null;
    price_type: string;
    post_type: string;
    availability: string;
    delivery_option: string;
    images: string[] | null;
    view_count: number;
    provider: {
      id: string;
      slug: string;
      business_name: string;
      logo_url: string;
      is_verified: boolean;
      district: string;
      category: { name: string } | null;
    };
  };
}

export const ServiceProductCard = ({ product }: ServiceProductCardProps) => {
  const navigate = useNavigate();
  
  const formatPrice = (price: number | null, priceType: string) => {
    if (priceType === 'request' || !price) {
      return "Request Price";
    }
    return `UGX ${price.toLocaleString()}`;
  };

  const getAvailabilityBadge = (availability: string) => {
    switch (availability) {
      case 'available':
        return <Badge className="bg-green-500/10 text-green-600 border-green-200 text-[10px]">Available</Badge>;
      case 'out_of_stock':
        return <Badge variant="destructive" className="text-[10px]">Out of Stock</Badge>;
      case 'on_request':
        return <Badge variant="secondary" className="text-[10px]">On Request</Badge>;
      default:
        return null;
    }
  };

  const mainImage = product.images?.[0] || null;

  return (
    <Card 
      className="cursor-pointer hover:shadow-md transition-all hover:border-primary/50 overflow-hidden group"
      onClick={() => navigate(`/services/product/${product.id}`)}
    >
      {/* Image */}
      <div className="relative aspect-[4/3] bg-muted overflow-hidden">
        {mainImage ? (
          <OptimizedImage
            src={getOptimizedImageUrl(mainImage, { width: 480, quality: 70 })}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            {product.post_type === 'product' ? (
              <Package className="h-10 w-10 text-muted-foreground" />
            ) : (
              <Wrench className="h-10 w-10 text-muted-foreground" />
            )}
          </div>
        )}
        
        {/* Type badge */}
        <Badge 
          className="absolute top-2 left-2 text-[10px]"
          variant={product.post_type === 'product' ? 'default' : 'secondary'}
        >
          {product.post_type === 'product' ? 'Product' : 'Service'}
        </Badge>

        {/* Availability badge */}
        <div className="absolute top-2 right-2">
          {getAvailabilityBadge(product.availability)}
        </div>
      </div>

      <CardContent className="p-3">
        {/* Title and Price */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="font-semibold text-sm line-clamp-2 flex-1">{product.name}</h3>
          <span className={`text-sm font-bold flex-shrink-0 ${product.price ? 'text-primary' : 'text-muted-foreground'}`}>
            {formatPrice(product.price, product.price_type)}
          </span>
        </div>

        {/* Description */}
        <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
          {product.description || "No description available"}
        </p>

        {/* Provider info */}
        <div 
          className="flex items-center gap-2 pt-2 border-t border-border"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/services/${product.provider.slug}`);
          }}
        >
          <Avatar className="h-7 w-7 rounded-md">
            <AvatarImage src={product.provider.logo_url} />
            <AvatarFallback className="rounded-md bg-primary/10 text-primary text-[10px] font-semibold">
              {product.provider.business_name.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1">
              <span className="text-xs font-medium truncate hover:underline">
                {product.provider.business_name}
              </span>
              {product.provider.is_verified && (
                <BadgeCheck className="h-3 w-3 text-primary flex-shrink-0" />
              )}
            </div>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <MapPin className="h-2.5 w-2.5" />
              <span className="truncate">{product.provider.district}</span>
            </div>
          </div>
          
          {/* Delivery option */}
          {product.delivery_option === 'delivery' || product.delivery_option === 'both' ? (
            <Truck className="h-3.5 w-3.5 text-muted-foreground" />
          ) : null}
        </div>

        {/* Category */}
        {product.provider.category && (
          <Badge variant="outline" className="text-[10px] h-5 px-1.5 mt-2">
            {product.provider.category.name}
          </Badge>
        )}
      </CardContent>
    </Card>
  );
};
