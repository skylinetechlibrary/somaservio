import { useState, useEffect } from "react";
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
import { toast } from "sonner";
import {
  ArrowLeft,
  BadgeCheck,
  MapPin,
  Phone,
  Mail,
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

  useEffect(() => {
    checkUser();
    if (productId) fetchProduct();
  }, [productId]);

  useEffect(() => {
    if (user && product) {
      checkIfFollowing();
    }
  }, [user, product]);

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

      // Increment view count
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

  const handleContact = (type: 'call' | 'email' | 'whatsapp' | 'message') => {
    if (!product) return;

    switch (type) {
      case 'call':
        if (product.provider.phone) {
          window.location.href = `tel:${product.provider.phone}`;
        } else {
          toast.error("Phone not available");
        }
        break;
      case 'email':
        if (product.provider.email) {
          window.location.href = `mailto:${product.provider.email}?subject=Inquiry about ${product.name}`;
        } else {
          toast.error("Email not available");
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

      {/* Image Gallery */}
      <div className="relative aspect-[4/3] bg-muted">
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
            <h1 className="text-xl font-bold">{product.name}</h1>
            <Badge variant={product.availability === 'available' ? 'default' : 'secondary'}>
              {product.availability === 'available' ? 'Available' : 
               product.availability === 'out_of_stock' ? 'Out of Stock' : 'On Request'}
            </Badge>
          </div>
          <p className="text-2xl font-bold text-primary mt-1">
            {formatPrice(product.price, product.price_type)}
          </p>
          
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
                className="h-14 w-14 rounded-xl cursor-pointer"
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
                  <span className="font-semibold hover:underline">{product.provider.business_name}</span>
                  {product.provider.is_verified && (
                    <BadgeCheck className="h-4 w-4 text-primary" />
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{product.provider.district}</span>
                </div>
                <div className="flex items-center gap-1 text-sm text-muted-foreground mt-0.5">
                  <Users className="h-3.5 w-3.5" />
                  <span>{product.provider.followers_count || 0} followers</span>
                </div>
              </div>
              <Button
                variant={isFollowing ? "outline" : "default"}
                size="sm"
                onClick={handleFollow}
                disabled={followLoading}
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
            </div>

            {/* Category */}
            {product.provider.category && (
              <Badge variant="outline" className="mt-3">
                {product.provider.category.name}
              </Badge>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Fixed Bottom Actions */}
      <div className="fixed bottom-16 left-0 right-0 bg-background border-t border-border p-3">
        <div className="flex gap-2 max-w-lg mx-auto">
          <Button variant="outline" size="icon" onClick={() => handleContact('call')}>
            <Phone className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => handleContact('message')}>
            <MessageCircle className="h-4 w-4" />
          </Button>
          <Button 
            className="flex-1" 
            onClick={product.price_type === 'request' ? handleRequestPrice : () => handleContact('whatsapp')}
          >
            {product.price_type === 'request' ? 'Request Price' : 'Contact Provider'}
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
