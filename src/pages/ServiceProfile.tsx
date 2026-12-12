import { useNavigationState } from '@/hooks/useNavigationState';
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import Navigation from "@/components/Navigation";
import StarRating from "@/components/schools/StarRating";
import { PostProductDialog } from "@/components/services/PostProductDialog";
import { toast } from "sonner";
import {
  ArrowLeft,
  BadgeCheck,
  MapPin,
  Phone,
  Mail,
  Globe,
  MessageCircle,
  Clock,
  Calendar,
  Star,
  Bookmark,
  BookmarkCheck,
  Forward as Share2,
  Flag,
  Image as ImageIcon,
  Video,
  Send,
  Building,
  Users,
  AlertCircle,
  Package,
  Plus
} from "lucide-react";
import { fetchPublicProfile } from "@/lib/public-profiles";

interface Provider {
  id: string;
  user_id: string;
  business_name: string;
  slug: string;
  description: string;
  logo_url: string;
  cover_image_url: string;
  district: string;
  address: string;
  phone: string;
  email: string;
  whatsapp: string;
  website: string;
  years_experience: number;
  working_hours: string;
  serves_primary: boolean;
  serves_secondary: boolean;
  is_verified: boolean;
  status: string;
  followers_count: number;
  category: { id: string; name: string };
  subcategory: { id: string; name: string };
}

interface Service {
  id: string;
  name: string;
  description: string;
  price: number;
  price_type: string;
  post_type: string;
  images: string[];
  availability: string;
  delivery_option: string;
  category_label: string;
  target_audience: string;
  location_coverage: string;
  pricing_label: string;
  view_count: number;
}

interface GalleryItem {
  id: string;
  media_type: string;
  url: string;
  title: string;
  description: string;
  event_name: string;
}

interface Review {
  id: string;
  user_id: string;
  content: string;
  is_school_verified: boolean;
  created_at: string;
  profile?: { first_name: string; last_name: string; avatar_url: string };
}

interface SchoolServed {
  id: string;
  school_name: string;
  testimonial: string;
  year_started: number;
  is_verified: boolean;
}

const ServiceProfile = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [schoolsServed, setSchoolsServed] = useState<SchoolServed[]>([]);
  const [loading, setLoading] = useState(true);
  const [avgRating, setAvgRating] = useState(0);
  const [userRating, setUserRating] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followLoading, setFollowLoading] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [showQuoteDialog, setShowQuoteDialog] = useState(false);
  const [showPostDialog, setShowPostDialog] = useState(false);
  const [quoteMessage, setQuoteMessage] = useState("");
  const [quotePhone, setQuotePhone] = useState("");
  const [quoteEmail, setQuoteEmail] = useState("");
  const [quoteSchool, setQuoteSchool] = useState("");
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [activeTab, setActiveTab] = useNavigationState("pages/ServiceProfile.tsx.activeTab", "home");
  const [hasReviewed, setHasReviewed] = useState(false);

  useEffect(() => {
    checkUser();
    if (slug) fetchProvider();
  }, [slug]);

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
  };

  useEffect(() => {
    if (provider) {
      setFollowersCount(provider.followers_count || 0);
      if (user) {
        checkIfSaved(user.id, provider.id);
        fetchUserRating(user.id, provider.id);
        checkIfReviewed(user.id, provider.id);
        checkIfFollowing(user.id, provider.id);
      }
    }
  }, [user, provider]);

  const checkIfFollowing = async (userId: string, providerId: string) => {
    const { data } = await supabase
      .from('provider_followers')
      .select('id')
      .eq('user_id', userId)
      .eq('provider_id', providerId)
      .maybeSingle();
    setIsFollowing(!!data);
  };

  const handleFollow = async () => {
    if (!user) {
      toast.error("Please login to follow providers");
      navigate('/auth');
      return;
    }
    if (!provider) return;

    setFollowLoading(true);
    try {
      if (isFollowing) {
        await supabase
          .from('provider_followers')
          .delete()
          .eq('provider_id', provider.id)
          .eq('user_id', user.id);
        setIsFollowing(false);
        setFollowersCount(prev => Math.max(0, prev - 1));
        toast.success("Unfollowed");
      } else {
        await supabase
          .from('provider_followers')
          .insert({ provider_id: provider.id, user_id: user.id });
        setIsFollowing(true);
        setFollowersCount(prev => prev + 1);
        toast.success("Following!");
      }
    } catch (error) {
      toast.error("Failed to update follow status");
    } finally {
      setFollowLoading(false);
    }
  };

  const fetchProvider = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('service_providers')
        .select(`
          *,
          category:service_categories(*),
          subcategory:service_subcategories(*)
        `)
        .eq('slug', slug)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        toast.error("Provider not found");
        navigate('/services');
        return;
      }

      // Check if provider is approved and active
      if (data.status !== 'approved' || !data.is_active) {
        toast.error("This provider is not available");
        navigate('/services');
        return;
      }

      setProvider(data);

      // Fetch average rating
      const { data: ratingData } = await supabase
        .rpc('get_provider_average_rating', { provider_uuid: data.id });
      setAvgRating(ratingData || 0);

      // Fetch services
      const { data: servicesData } = await supabase
        .from('provider_services')
        .select('*')
        .eq('provider_id', data.id)
        .eq('is_active', true);
      setServices(servicesData || []);

      // Fetch gallery
      const { data: galleryData } = await supabase
        .from('provider_gallery')
        .select('*')
        .eq('provider_id', data.id)
        .order('created_at', { ascending: false });
      setGallery(galleryData || []);

      // Fetch reviews with profiles
      const { data: reviewsData } = await supabase
        .from('provider_reviews')
        .select('*')
        .eq('provider_id', data.id)
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

      if (reviewsData) {
        const reviewsWithProfiles = await Promise.all(
          reviewsData.map(async (review) => {
            const { data: profile } = await fetchPublicProfile(review.user_id);
            return { ...review, profile };
          })
        );
        setReviews(reviewsWithProfiles);
      }

      // Fetch schools served
      const { data: schoolsData } = await supabase
        .from('provider_schools_served')
        .select('*')
        .eq('provider_id', data.id);
      setSchoolsServed(schoolsData || []);

    } catch (error) {
      console.error('Error fetching provider:', error);
      toast.error("Failed to load provider");
    } finally {
      setLoading(false);
    }
  };

  const checkIfSaved = async (userId: string, providerId: string) => {
    const { data } = await supabase
      .from('saved_providers')
      .select('id')
      .eq('user_id', userId)
      .eq('provider_id', providerId)
      .maybeSingle();
    setIsSaved(!!data);
  };

  const fetchUserRating = async (userId: string, providerId: string) => {
    const { data } = await supabase
      .from('provider_ratings')
      .select('rating')
      .eq('user_id', userId)
      .eq('provider_id', providerId)
      .maybeSingle();
    setUserRating(data?.rating || 0);
  };

  const checkIfReviewed = async (userId: string, providerId: string) => {
    const { data } = await supabase
      .from('provider_reviews')
      .select('id')
      .eq('user_id', userId)
      .eq('provider_id', providerId)
      .maybeSingle();
    setHasReviewed(!!data);
  };

  const handleSave = async () => {
    if (!user) {
      toast.error("Please login to save providers");
      navigate('/auth');
      return;
    }
    if (!provider) return;

    try {
      if (isSaved) {
        await supabase
          .from('saved_providers')
          .delete()
          .eq('user_id', user.id)
          .eq('provider_id', provider.id);
        setIsSaved(false);
        toast.success("Removed from saved");
      } else {
        await supabase
          .from('saved_providers')
          .insert({ user_id: user.id, provider_id: provider.id });
        setIsSaved(true);
        toast.success("Saved!");
      }
    } catch (error) {
      toast.error("Failed to update saved status");
    }
  };

  const handleRate = async (rating: number) => {
    if (!user) {
      toast.error("Please login to rate");
      navigate('/auth');
      return;
    }
    if (!provider) return;

    try {
      // Check if user has already rated
      const { data: existingRating } = await supabase
        .from('provider_ratings')
        .select('id')
        .eq('user_id', user.id)
        .eq('provider_id', provider.id)
        .maybeSingle();

      if (existingRating) {
        // Update existing rating
        const { error } = await supabase
          .from('provider_ratings')
          .update({ rating, updated_at: new Date().toISOString() })
          .eq('id', existingRating.id);
        if (error) throw error;
      } else {
        // Insert new rating
        const { error } = await supabase
          .from('provider_ratings')
          .insert({
            user_id: user.id,
            provider_id: provider.id,
            rating
          });
        if (error) throw error;
      }

      setUserRating(rating);
      // Refresh average rating
      const { data: ratingData } = await supabase
        .rpc('get_provider_average_rating', { provider_uuid: provider.id });
      setAvgRating(ratingData || 0);
      toast.success("Rating submitted!");
    } catch (error) {
      console.error('Error rating:', error);
      toast.error("Failed to submit rating");
    }
  };

  const handleSubmitReview = async () => {
    if (!user) {
      toast.error("Please login to review");
      navigate('/auth');
      return;
    }
    if (!provider || !reviewText.trim()) return;

    if (hasReviewed) {
      toast.error("You have already reviewed this provider");
      return;
    }

    setSubmittingReview(true);
    try {
      const { error } = await supabase
        .from('provider_reviews')
        .insert({
          user_id: user.id,
          provider_id: provider.id,
          content: reviewText.trim()
        });

      if (error) throw error;
      
      toast.success("Review submitted!");
      setReviewText("");
      setHasReviewed(true);
      fetchProvider();
    } catch (error: any) {
      if (error.code === '23505') {
        toast.error("You have already reviewed this provider");
        setHasReviewed(true);
      } else {
        toast.error("Failed to submit review");
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSubmitQuote = async () => {
    if (!user) {
      toast.error("Please login to request a quote");
      navigate('/auth');
      return;
    }
    if (!provider || !quoteMessage.trim()) {
      toast.error("Please enter a message");
      return;
    }

    setSubmittingQuote(true);
    try {
      const { error } = await supabase
        .from('provider_quote_requests')
        .insert({
          user_id: user.id,
          provider_id: provider.id,
          message: quoteMessage.trim(),
          contact_phone: quotePhone || null,
          contact_email: quoteEmail || null,
          school_name: quoteSchool || null
        });

      if (error) throw error;
      
      toast.success("Quote request sent! The provider will contact you soon.");
      setShowQuoteDialog(false);
      setQuoteMessage("");
      setQuotePhone("");
      setQuoteEmail("");
      setQuoteSchool("");
    } catch (error) {
      console.error('Error submitting quote:', error);
      toast.error("Failed to send quote request");
    } finally {
      setSubmittingQuote(false);
    }
  };

  const handleWhatsApp = () => {
    if (provider?.whatsapp) {
      const phone = provider.whatsapp.replace(/\D/g, '');
      window.open(`https://wa.me/${phone}?text=Hello, I found your service on SOMA and would like to inquire about your services.`, '_blank');
    } else {
      toast.error("WhatsApp not available. Try requesting a quote instead.");
    }
  };

  const handleCall = () => {
    if (provider?.phone) {
      window.location.href = `tel:${provider.phone}`;
    } else {
      toast.error("Phone number not available");
    }
  };

  const handleEmail = () => {
    if (provider?.email) {
      window.location.href = `mailto:${provider.email}?subject=Inquiry from SOMA`;
    } else {
      toast.error("Email not available");
    }
  };

  const handleMessage = async () => {
    if (!user) {
      toast.error("Please login to send messages");
      navigate('/auth');
      return;
    }
    // Navigate to messages with provider's user ID
    if (provider?.user_id) {
      navigate(`/messages?user=${provider.user_id}`);
    }
  };

  const handleShare = async () => {
    const shareData = {
      title: provider?.business_name,
      text: `Check out ${provider?.business_name} on SOMA - School Services & Supplies`,
      url: window.location.href
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        // User cancelled or share failed
        navigator.clipboard.writeText(window.location.href);
        toast.success("Link copied!");
      }
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied!");
    }
  };

  const hasContactInfo = provider?.phone || provider?.email || provider?.whatsapp;

  if (loading) {
    return (
      <div className="min-h-screen bg-background pb-20">
        <div className="sticky top-0 z-40 bg-background border-b border-border">
          <div className="flex items-center justify-between p-4">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex gap-2">
              <Skeleton className="h-9 w-9" />
              <Skeleton className="h-9 w-9" />
            </div>
          </div>
        </div>
        <div className="p-4 space-y-4">
          <div className="flex gap-4">
            <Skeleton className="h-20 w-20 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 flex-1" />
            <Skeleton className="h-10 flex-1" />
            <Skeleton className="h-10 flex-1" />
          </div>
        </div>
      </div>
    );
  }

  if (!provider) return null;

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background border-b border-border">
        <div className="flex items-center justify-between p-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" onClick={handleShare}>
              <Share2 className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleSave}>
              {isSaved ? (
                <BookmarkCheck className="h-5 w-5 text-primary" />
              ) : (
                <Bookmark className="h-5 w-5" />
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Provider Header */}
      <div className="p-4">
        <div className="flex gap-3">
          <Avatar className="h-16 w-16 rounded-xl flex-shrink-0">
            <AvatarImage src={provider.logo_url} className="object-cover" />
            <AvatarFallback className="rounded-xl bg-primary/10 text-primary text-lg font-bold">
              {provider.business_name.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-lg font-bold truncate">{provider.business_name}</h1>
              {provider.is_verified && (
                <BadgeCheck className="h-5 w-5 text-primary flex-shrink-0" />
              )}
            </div>
            <div className="flex items-center gap-1 text-sm text-muted-foreground mt-0.5">
              <MapPin className="h-3.5 w-3.5" />
              <span className="truncate">{provider.district}</span>
            </div>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <div className="flex items-center gap-1 bg-muted px-2 py-0.5 rounded">
                <Star className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500" />
                <span className="text-sm font-medium">{avgRating.toFixed(1)}</span>
              </div>
              <Badge variant="secondary" className="text-xs">{provider.category?.name}</Badge>
              {provider.subcategory && (
                <Badge variant="outline" className="text-xs">{provider.subcategory.name}</Badge>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex gap-2 mt-4">
          {provider.phone ? (
            <Button className="flex-1 h-9 text-sm" onClick={handleCall}>
              <Phone className="h-4 w-4 mr-1.5" />
              Call
            </Button>
          ) : (
            <Button className="flex-1 h-9 text-sm" variant="outline" disabled>
              <Phone className="h-4 w-4 mr-1.5" />
              No phone
            </Button>
          )}
          
          {provider.whatsapp ? (
            <Button className="flex-1 h-9 text-sm" variant="outline" onClick={handleWhatsApp}>
              <MessageCircle className="h-4 w-4 mr-1.5" />
              WhatsApp
            </Button>
          ) : (
            <Button className="flex-1 h-9 text-sm" variant="outline" onClick={handleMessage}>
              <MessageCircle className="h-4 w-4 mr-1.5" />
              Message
            </Button>
          )}
          
          <Dialog open={showQuoteDialog} onOpenChange={setShowQuoteDialog}>
            <DialogTrigger asChild>
              <Button className="flex-1 h-9 text-sm" variant="secondary">
                <Send className="h-4 w-4 mr-1.5" />
                Quote
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-sm">
              <DialogHeader>
                <DialogTitle>Request Quote</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 mt-3">
                <div>
                  <Label className="text-sm">School Name (optional)</Label>
                  <Input
                    value={quoteSchool}
                    onChange={(e) => setQuoteSchool(e.target.value)}
                    placeholder="Your school name"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm">Message *</Label>
                  <Textarea
                    value={quoteMessage}
                    onChange={(e) => setQuoteMessage(e.target.value)}
                    placeholder="Describe what you need..."
                    rows={3}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm">Phone</Label>
                  <Input
                    value={quotePhone}
                    onChange={(e) => setQuotePhone(e.target.value)}
                    placeholder="+256..."
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm">Email</Label>
                  <Input
                    type="email"
                    value={quoteEmail}
                    onChange={(e) => setQuoteEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="mt-1"
                  />
                </div>
                <Button 
                  className="w-full" 
                  onClick={handleSubmitQuote}
                  disabled={submittingQuote || !quoteMessage.trim()}
                >
                  {submittingQuote ? "Sending..." : "Send Request"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {!hasContactInfo && (
          <div className="mt-3 p-3 bg-muted rounded-lg flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-xs text-muted-foreground">
              This provider prefers in-app messaging. Use the Message button or request a quote to get in touch.
            </p>
          </div>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="px-4">
        <TabsList className="w-full h-9 grid grid-cols-6">
          <TabsTrigger value="home" className="text-[10px] px-1">Home</TabsTrigger>
          <TabsTrigger value="services" className="text-[10px] px-1">Services</TabsTrigger>
          <TabsTrigger value="products" className="text-[10px] px-1">Products</TabsTrigger>
          <TabsTrigger value="schools" className="text-[10px] px-1">Schools</TabsTrigger>
          <TabsTrigger value="gallery" className="text-[10px] px-1">Gallery</TabsTrigger>
          <TabsTrigger value="reviews" className="text-[10px] px-1">Reviews</TabsTrigger>
        </TabsList>

        <TabsContent value="home" className="mt-4 space-y-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">About</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{provider.description || "No description provided."}</p>
            </CardContent>
          </Card>

          {provider.years_experience > 0 && (
            <Card>
              <CardContent className="p-3 flex items-center gap-3">
                <Calendar className="h-5 w-5 text-primary" />
                <span className="text-sm">{provider.years_experience} years of experience</span>
              </CardContent>
            </Card>
          )}

          {provider.working_hours && (
            <Card>
              <CardContent className="p-3 flex items-center gap-3">
                <Clock className="h-5 w-5 text-primary" />
                <span className="text-sm">{provider.working_hours}</span>
              </CardContent>
            </Card>
          )}

          {(provider.serves_primary || provider.serves_secondary) && (
            <Card>
              <CardContent className="p-3 flex items-center gap-3">
                <Users className="h-5 w-5 text-primary" />
                <span className="text-sm">
                  Serves: {[provider.serves_primary && 'Primary', provider.serves_secondary && 'Secondary'].filter(Boolean).join(' & ')} Schools
                </span>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {provider.phone && (
                <button 
                  onClick={handleCall}
                  className="flex items-center gap-3 w-full text-left hover:bg-muted p-2 rounded -m-2"
                >
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-primary">{provider.phone}</span>
                </button>
              )}
              {provider.email && (
                <button 
                  onClick={handleEmail}
                  className="flex items-center gap-3 w-full text-left hover:bg-muted p-2 rounded -m-2"
                >
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-primary">{provider.email}</span>
                </button>
              )}
              {provider.website && (
                <a 
                  href={provider.website.startsWith('http') ? provider.website : `https://${provider.website}`} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 hover:bg-muted p-2 rounded -m-2"
                >
                  <Globe className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-primary truncate">{provider.website}</span>
                </a>
              )}
              {provider.address && (
                <div className="flex items-center gap-3 p-2 -m-2">
                  <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm">{provider.address}</span>
                </div>
              )}
              {!hasContactInfo && !provider.address && (
                <p className="text-sm text-muted-foreground italic">No contact information provided. Use in-app messaging.</p>
              )}
            </CardContent>
          </Card>

          {/* Rate this provider */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Rate this provider</CardTitle>
            </CardHeader>
            <CardContent>
              <StarRating
                rating={userRating}
                onRate={handleRate}
                interactive
              />
              {userRating > 0 && (
                <p className="text-xs text-muted-foreground mt-2">Your rating: {userRating} stars</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="services" className="mt-4 space-y-3">
          {user && provider && user.id === provider.user_id && (
            <Button className="w-full mb-2" onClick={() => setShowPostDialog(true)}>
              <Plus className="h-4 w-4 mr-2" />Post Service
            </Button>
          )}
          {services.filter(s => s.post_type === 'service' || !s.post_type).length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No services listed yet</p>
            </div>
          ) : (
            services.filter(s => s.post_type === 'service' || !s.post_type).map(service => (
              <Card key={service.id} className="cursor-pointer hover:shadow-md transition-all" onClick={() => navigate(`/services/product/${service.id}`)}>
                <CardContent className="p-3">
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-sm">{service.name}</h4>
                      {service.category_label && <Badge variant="outline" className="text-[10px] mt-1">{service.category_label}</Badge>}
                      {service.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{service.description}</p>}
                      {service.target_audience && <p className="text-[10px] text-muted-foreground mt-1">Target: {service.target_audience}</p>}
                    </div>
                    <div className="text-right flex-shrink-0">
                      {service.price ? (
                        <span className="text-sm font-bold text-primary">
                          {service.pricing_label ? `${service.pricing_label} ` : ''}UGX {service.price.toLocaleString()}
                        </span>
                      ) : (
                        <Badge variant="secondary" className="text-xs">Request Price</Badge>
                      )}
                    </div>
                  </div>
                  {service.images && service.images.length > 0 && (
                    <ScrollArea className="w-full mt-2">
                      <div className="flex gap-2">
                        {service.images.map((img: string, i: number) => (
                          <img key={i} src={img} alt="" className="h-16 w-16 object-cover rounded" />
                        ))}
                      </div>
                      <ScrollBar orientation="horizontal" />
                    </ScrollArea>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="products" className="mt-4 space-y-3">
          {user && provider && user.id === provider.user_id && (
            <Button className="w-full mb-2" onClick={() => setShowPostDialog(true)}>
              <Plus className="h-4 w-4 mr-2" />Post Product
            </Button>
          )}
          {services.filter(s => s.post_type === 'product').length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No products listed yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {services.filter(s => s.post_type === 'product').map(product => (
                <Card key={product.id} className="cursor-pointer hover:shadow-md transition-all overflow-hidden" onClick={() => navigate(`/services/product/${product.id}`)}>
                  <div className="aspect-square bg-muted relative">
                    {product.images?.[0] ? (
                      <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="h-8 w-8 text-muted-foreground" />
                      </div>
                    )}
                    <Badge className="absolute top-1.5 right-1.5 text-[10px]" variant={product.availability === 'available' ? 'default' : 'secondary'}>
                      {product.availability === 'available' ? 'In Stock' : product.availability === 'out_of_stock' ? 'Out of Stock' : 'On Request'}
                    </Badge>
                  </div>
                  <CardContent className="p-2">
                    <h4 className="font-medium text-xs line-clamp-2">{product.name}</h4>
                    <p className="text-sm font-bold text-primary mt-1">
                      {product.price ? `UGX ${product.price.toLocaleString()}` : 'Request Price'}
                    </p>
                    {product.location_coverage && (
                      <p className="text-[10px] text-muted-foreground mt-0.5">{product.location_coverage}</p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="schools" className="mt-4 space-y-3">
          {schoolsServed.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Building className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No schools listed yet</p>
            </div>
          ) : (
            schoolsServed.map(school => (
              <Card key={school.id}>
                <CardContent className="p-3">
                  <div className="flex items-center gap-2">
                    <Building className="h-4 w-4 text-primary flex-shrink-0" />
                    <span className="font-medium text-sm">{school.school_name}</span>
                    {school.is_verified && (
                      <BadgeCheck className="h-4 w-4 text-primary" />
                    )}
                  </div>
                  {school.testimonial && (
                    <p className="text-xs text-muted-foreground mt-2 italic">
                      "{school.testimonial}"
                    </p>
                  )}
                  {school.year_started && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Serving since {school.year_started}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="gallery" className="mt-4">
          {gallery.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <ImageIcon className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No gallery items yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {gallery.map(item => (
                <div key={item.id} className="aspect-square relative rounded-lg overflow-hidden">
                  {item.media_type === 'video' ? (
                    <video src={item.url} className="w-full h-full object-cover" />
                  ) : (
                    <img src={item.url} alt={item.title || ''} className="w-full h-full object-cover" />
                  )}
                  {item.event_name && (
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-1.5">
                      <p className="text-white text-[10px] truncate">{item.event_name}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="reviews" className="mt-4 space-y-3">
          {/* Add review */}
          {!hasReviewed ? (
            <Card>
              <CardContent className="p-3">
                <Textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Write a review..."
                  rows={3}
                  className="text-sm"
                />
                <Button 
                  className="mt-2 w-full h-9 text-sm"
                  onClick={handleSubmitReview}
                  disabled={submittingReview || !reviewText.trim()}
                >
                  {submittingReview ? "Submitting..." : "Submit Review"}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-3 text-center">
                <p className="text-sm text-muted-foreground">✓ You've already reviewed this provider</p>
              </CardContent>
            </Card>
          )}

          {reviews.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Star className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No reviews yet. Be the first!</p>
            </div>
          ) : (
            reviews.map(review => (
              <Card key={review.id}>
                <CardContent className="p-3">
                  <div className="flex items-center gap-2">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={review.profile?.avatar_url} />
                      <AvatarFallback className="text-xs">
                        {review.profile?.first_name?.[0] || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="font-medium text-sm truncate">
                          {review.profile?.first_name} {review.profile?.last_name}
                        </span>
                        {review.is_school_verified && (
                          <Badge variant="secondary" className="text-[10px] h-4">School</Badge>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        {new Date(review.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm mt-2">{review.content}</p>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      {provider && (
        <PostProductDialog
          open={showPostDialog}
          onOpenChange={setShowPostDialog}
          providerId={provider.id}
          onSuccess={() => fetchProvider()}
        />
      )}

      <Navigation />
    </div>
  );
};

export default ServiceProfile;