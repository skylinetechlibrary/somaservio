import { useState, useEffect, useRef, TouchEvent as ReactTouchEvent } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import Navigation from "@/components/Navigation";
import { ServiceProductCard } from "@/components/services/ServiceProductCard";
import { toast } from "sonner";
import {
  ArrowLeft,
  BadgeCheck,
  MapPin,
  Phone,
  MessageCircle,
  Share2,
  UserPlus,
  UserMinus,
  Package,
  Wrench,
  Truck,
  Store,
  ChevronLeft,
  ChevronRight,
  Users
} from "lucide-react";

// Simple WhatsApp icon
const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);

interface ProductDetail {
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
  created_at: string;
  provider: {
    id: string;
    user_id: string;
    slug: string;
    business_name: string;
    logo_url: string;
    is_verified: boolean;
    district: string;
    phone: string;
    email: string;
    whatsapp: string;
    followers_count: number;
    category: { name: string } | null;
  };
}

const ServiceDetail = () => {
  const { productId } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [showQuoteDialog, setShowQuoteDialog] = useState(false);
  const [quoteMessage, setQuoteMessage] = useState("");
  const [quotePhone, setQuotePhone] = useState("");
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [otherListings, setOtherListings] = useState<any[]>([]);
  const isOwner = user && product && user.id === product.provider.user_id;

  // Swipe handling
  const touchStartX = useRef(0);
  const touchEndX = useRef(0);

  const handleTouchStart = (e: ReactTouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e: ReactTouchEvent) => {
    touchEndX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    const diff = touchStartX.current - touchEndX.current;
    const images = product?.images || [];
    if (images.length <= 1) return;
    if (Math.abs(diff) > 50) {
      if (diff > 0) {
        setCurrentImageIndex(prev => prev === images.length - 1 ? 0 : prev + 1);
      } else {
        setCurrentImageIndex(prev => prev === 0 ? images.length - 1 : prev - 1);
      }
    }
  };

  useEffect(() => {
    checkUser();
    if (productId) fetchProduct();
  }, [productId]);

  useEffect(() => {
    if (user && product) {
      checkIfFollowing();
    }
  }, [user, product]);

  useEffect(() => {
    if (product) fetchOtherListings();
  }, [product]);

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
  };

  const fetchProduct = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('provider_services')
        .select(`
          *,
          provider:service_providers(
            id,
            user_id,
            slug,
            business_name,
            logo_url,
            is_verified,
            district,
            phone,
            email,
            whatsapp,
            followers_count,
            category:service_categories(name)
          )
        `)
        .eq('id', productId)
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        toast.error("Product not found");
        navigate('/services');
        return;
      }

      await supabase
        .from('provider_services')
        .update({ view_count: (data.view_count || 0) + 1 })
        .eq('id', productId);

      setProduct(data as unknown as ProductDetail);
    } catch (error) {
      console.error('Error fetching product:', error);
      toast.error("Failed to load product");
    } finally {
      setLoading(false);
    }
  };

  const fetchOtherListings = async () => {
    if (!product) return;
    const { data } = await supabase
      .from('provider_services')
      .select(`
        *,
        provider:service_providers(
          id, slug, business_name, logo_url, is_verified, district,
          category:service_categories(name)
        )
      `)
      .eq('provider_id', product.provider.id)
      .eq('is_active', true)
      .neq('id', product.id)
      .limit(10);
    setOtherListings(data || []);
  };

  const checkIfFollowing = async () => {
    if (!user || !product) return;
    const { data } = await supabase
      .from('provider_followers')
      .select('id')
      .eq('provider_id', product.provider.id)
      .eq('user_id', user.id)
      .maybeSingle();
    setIsFollowing(!!data);
  };

  const handleFollow = async () => {
    if (!user) {
      toast.error("Please login to follow providers");
      navigate('/auth');
      return;
    }
    if (!product) return;

    setFollowLoading(true);
    try {
      if (isFollowing) {
        await supabase
          .from('provider_followers')
          .delete()
          .eq('provider_id', product.provider.id)
          .eq('user_id', user.id);
        setIsFollowing(false);
        toast.success("Unfollowed");
      } else {
        await supabase
          .from('provider_followers')
          .insert({ provider_id: product.provider.id, user_id: user.id });
        setIsFollowing(true);
        toast.success("Following!");
      }
    } catch (error) {
      toast.error("Failed to update follow status");
    } finally {
      setFollowLoading(false);
    }
  };

  const handleRequestPrice = async () => {
    if (!user) {
      toast.error("Please login to request price");
      navigate('/auth');
      return;
    }
    setShowQuoteDialog(true);
  };

  const handleSubmitQuote = async () => {
    if (!product || !quoteMessage.trim()) {
      toast.error("Please enter a message");
      return;
    }

    setSubmittingQuote(true);
    try {
      const { error } = await supabase
        .from('provider_quote_requests')
        .insert({
          user_id: user.id,
          provider_id: product.provider.id,
          service_id: product.id,
          message: quoteMessage.trim(),
          contact_phone: quotePhone || null
        });

      if (error) throw error;
      
      toast.success("Price request sent!");
      setShowQuoteDialog(false);
      setQuoteMessage("");
      setQuotePhone("");
    } catch (error) {
      toast.error("Failed to send request");
    } finally {
      setSubmittingQuote(false);
    }
  };

  const handleContact = (type: 'call' | 'whatsapp' | 'message') => {
    if (!product) return;

    switch (type) {
      case 'call':
        if (product.provider.phone) {
          window.location.href = `tel:${product.provider.phone}`;
        } else {
          toast.error("Phone not available");
        }
        break;
      case 'whatsapp':
        if (product.provider.whatsapp) {
          const phone = product.provider.whatsapp.replace(/\D/g, '');
          window.open(`https://wa.me/${phone}?text=Hi, I'm interested in: ${product.name}`, '_blank');
        } else {
          toast.error("WhatsApp not available");
        }
        break;
      case 'message':
        if (!user) {
          toast.error("Please login to send messages");
          navigate('/auth');
          return;
        }
        navigate(`/messages?user=${product.provider.user_id}`);
        break;
    }
  };

  const handleShare = async () => {
    const shareData = {
      title: product?.name,
      text: `Check out ${product?.name} on SOMA`,
      url: window.location.href
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        navigator.clipboard.writeText(window.location.href);
        toast.success("Link copied!");
      }
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied!");
    }
  };

  const formatPrice = (price: number | null, priceType: string) => {
    if (priceType === 'request' || !price) {
      return "Request Price";
    }
    return `UGX ${price.toLocaleString()}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background pb-20">
        <div className="sticky top-0 z-40 bg-background border-b border-border p-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </div>
        <div className="space-y-4 p-4">
          <Skeleton className="w-full aspect-[4/3] rounded-xl" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background pb-20 flex items-center justify-center">
        <p className="text-muted-foreground">Product not found</p>
      </div>
    );
  }

  const images = product.images || [];

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border">
        <div className="flex items-center justify-between p-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={handleShare}>
            <Share2 className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Provider Card - appears once at top */}
      <div className="px-3 py-2">
        <div className="flex items-center gap-3">
          <Avatar 
            className="h-11 w-11 rounded-xl cursor-pointer flex-shrink-0"
            onClick={() => navigate(`/services/${product.provider.slug}`)}
          >
            <AvatarImage src={product.provider.logo_url} />
            <AvatarFallback className="rounded-xl bg-primary/10 text-primary font-semibold text-sm">
              {product.provider.business_name.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div 
              className="flex items-center gap-1 cursor-pointer"
              onClick={() => navigate(`/services/${product.provider.slug}`)}
            >
              <span className="font-semibold text-sm hover:underline whitespace-nowrap truncate">{product.provider.business_name}</span>
              {product.provider.is_verified && (
                <BadgeCheck className="h-4 w-4 text-primary flex-shrink-0" />
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-0.5 whitespace-nowrap">
                <MapPin className="h-3 w-3 flex-shrink-0" />
                {product.provider.district}
              </span>
              <span className="text-muted-foreground/50">·</span>
              <span className="flex items-center gap-0.5 whitespace-nowrap">
                <Users className="h-3 w-3 flex-shrink-0" />
                {product.provider.followers_count || 0}
              </span>
            </div>
          </div>
          {isOwner ? (
            <Badge variant="secondary" className="text-xs px-3 py-1 flex-shrink-0">You</Badge>
          ) : (
            <Button
              variant={isFollowing ? "outline" : "default"}
              size="sm"
              onClick={handleFollow}
              disabled={followLoading}
              className="flex-shrink-0 h-8 text-xs"
            >
              {isFollowing ? (
                <><UserMinus className="h-3.5 w-3.5 mr-1" />Following</>
              ) : (
                <><UserPlus className="h-3.5 w-3.5 mr-1" />Follow</>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Image Gallery with swipe - full width */}
      <div
        className="relative w-full aspect-[4/3] bg-muted"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {images.length > 0 ? (
          <>
            <img 
              src={images[currentImageIndex]} 
              alt={product.name}
              className="w-full h-full object-contain"
            />
            {images.length > 1 && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute left-2 top-1/2 -translate-y-1/2 bg-background/80"
                  onClick={() => setCurrentImageIndex(prev => prev === 0 ? images.length - 1 : prev - 1)}
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-2 top-1/2 -translate-y-1/2 bg-background/80"
                  onClick={() => setCurrentImageIndex(prev => prev === images.length - 1 ? 0 : prev + 1)}
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                  {images.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setCurrentImageIndex(i)}
                      className={`w-2 h-2 rounded-full transition-colors ${i === currentImageIndex ? 'bg-primary' : 'bg-muted-foreground/50'}`}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            {product.post_type === 'product' ? (
              <Package className="h-16 w-16 text-muted-foreground" />
            ) : (
              <Wrench className="h-16 w-16 text-muted-foreground" />
            )}
          </div>
        )}

        {/* Type badge */}
        <Badge 
          className="absolute top-3 left-3"
          variant={product.post_type === 'product' ? 'default' : 'secondary'}
        >
          {product.post_type === 'product' ? 'Product' : 'Service'}
        </Badge>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        {/* Title and Price */}
        <div>
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-lg font-bold">{product.name}</h1>
            <Badge variant={product.availability === 'available' ? 'default' : 'secondary'} className="text-[10px] flex-shrink-0">
              {product.availability === 'available' ? 'Available' : 
               product.availability === 'out_of_stock' ? 'Out of Stock' : 'On Request'}
            </Badge>
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <p className="text-lg font-bold text-primary">
              {formatPrice(product.price, product.price_type)}
            </p>
            <span className="text-[11px] text-muted-foreground font-medium">
              {product.price_type === 'negotiable' ? 'Negotiable' : product.price_type === 'request' ? '' : 'Fixed Price'}
            </span>
          </div>
          
          {/* Delivery info */}
          <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
            {product.delivery_option === 'delivery' || product.delivery_option === 'both' ? (
              <div className="flex items-center gap-1">
                <Truck className="h-4 w-4" />
                <span>Delivery available</span>
              </div>
            ) : null}
            {product.delivery_option === 'on_site' || product.delivery_option === 'both' ? (
              <div className="flex items-center gap-1">
                <Store className="h-4 w-4" />
                <span>On-site pickup</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Description */}
        <div>
          <h2 className="font-semibold mb-2">Description</h2>
          <p className="text-muted-foreground text-sm whitespace-pre-wrap">
            {product.description}
          </p>
        </div>

        {/* Provider Card */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Avatar 
                className="h-14 w-14 rounded-xl cursor-pointer flex-shrink-0"
                onClick={() => navigate(`/services/${product.provider.slug}`)}
              >
                <AvatarImage src={product.provider.logo_url} />
                <AvatarFallback className="rounded-xl bg-primary/10 text-primary font-semibold">
                  {product.provider.business_name.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div 
                  className="flex items-center gap-1 cursor-pointer"
                  onClick={() => navigate(`/services/${product.provider.slug}`)}
                >
                  <span className="font-semibold hover:underline whitespace-nowrap truncate">{product.provider.business_name}</span>
                  {product.provider.is_verified && (
                    <BadgeCheck className="h-4 w-4 text-primary flex-shrink-0" />
                  )}
                </div>
                {/* Location and followers on one line */}
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="flex items-center gap-0.5 whitespace-nowrap">
                    <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
                    {product.provider.district}
                  </span>
                  <span className="text-muted-foreground/50">·</span>
                  <span className="flex items-center gap-0.5 whitespace-nowrap">
                    <Users className="h-3.5 w-3.5 flex-shrink-0" />
                    {product.provider.followers_count || 0} followers
                  </span>
                </div>
              </div>
              {/* Follow / You button */}
              {isOwner ? (
                <Badge variant="secondary" className="text-xs px-3 py-1 flex-shrink-0">You</Badge>
              ) : (
                <Button
                  variant={isFollowing ? "outline" : "default"}
                  size="sm"
                  onClick={handleFollow}
                  disabled={followLoading}
                  className="flex-shrink-0"
                >
                  {isFollowing ? (
                    <>
                      <UserMinus className="h-4 w-4 mr-1" />
                      Following
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4 mr-1" />
                      Follow
                    </>
                  )}
                </Button>
              )}
            </div>

            {/* Category */}
            {product.provider.category && (
              <Badge variant="outline" className="mt-3">
                {product.provider.category.name}
              </Badge>
            )}
          </CardContent>
        </Card>

        {/* Other listings from same provider */}
        {otherListings.length > 0 && (
          <div>
            <h2 className="font-semibold mb-3">More from {product.provider.business_name}</h2>
            <div className="grid grid-cols-2 gap-3">
              {otherListings.map((item) => (
                <ServiceProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Fixed Bottom Actions - Call, Chat, WhatsApp */}
      <div className="fixed bottom-16 left-0 right-0 bg-background border-t border-border p-3">
        <div className="flex gap-2 max-w-lg mx-auto">
          <Button variant="outline" size="sm" className="flex-1" onClick={() => handleContact('call')}>
            <Phone className="h-4 w-4 mr-1.5" />
            Call
          </Button>
          <Button variant="outline" size="sm" className="flex-1" onClick={() => handleContact('message')}>
            <MessageCircle className="h-4 w-4 mr-1.5" />
            Chat
          </Button>
          <Button 
            size="sm"
            className="flex-1"
            onClick={product.price_type === 'request' ? handleRequestPrice : () => handleContact('whatsapp')}
          >
            {product.price_type === 'request' ? (
              <>Request Price</>
            ) : (
              <>
                <WhatsAppIcon className="h-4 w-4 mr-1.5" />
                WhatsApp
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Quote Dialog */}
      <Dialog open={showQuoteDialog} onOpenChange={setShowQuoteDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Request Price</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-sm">Your Message *</Label>
              <Textarea
                value={quoteMessage}
                onChange={(e) => setQuoteMessage(e.target.value)}
                placeholder="I'm interested in this product/service..."
                rows={3}
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-sm">Phone (optional)</Label>
              <Input
                value={quotePhone}
                onChange={(e) => setQuotePhone(e.target.value)}
                placeholder="+256..."
                className="mt-1"
              />
            </div>
            <Button 
              className="w-full" 
              onClick={handleSubmitQuote}
              disabled={submittingQuote || !quoteMessage.trim()}
            >
              Send Request
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Navigation />
    </div>
  );
};

export default ServiceDetail;
