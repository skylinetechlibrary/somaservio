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
import Navigation from "@/components/Navigation";
import StarRating from "@/components/schools/StarRating";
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
  Share2,
  Flag,
  Image as ImageIcon,
  Video,
  Send,
  Building,
  Users
} from "lucide-react";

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
  category: { id: string; name: string };
  subcategory: { id: string; name: string };
}

interface Service {
  id: string;
  name: string;
  description: string;
  price: number;
  price_type: string;
  images: string[];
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
  const [reviewText, setReviewText] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [showQuoteDialog, setShowQuoteDialog] = useState(false);
  const [quoteMessage, setQuoteMessage] = useState("");
  const [quotePhone, setQuotePhone] = useState("");
  const [quoteEmail, setQuoteEmail] = useState("");
  const [quoteSchool, setQuoteSchool] = useState("");
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [activeTab, setActiveTab] = useState("home");

  useEffect(() => {
    checkUser();
    if (slug) fetchProvider();
  }, [slug]);

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
    if (user && provider) {
      checkIfSaved(user.id, provider.id);
      fetchUserRating(user.id, provider.id);
    }
  };

  useEffect(() => {
    if (user && provider) {
      checkIfSaved(user.id, provider.id);
      fetchUserRating(user.id, provider.id);
    }
  }, [user, provider]);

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
            const { data: profile } = await supabase
              .from('profiles')
              .select('first_name, last_name, avatar_url')
              .eq('id', review.user_id)
              .maybeSingle();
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

  const handleSave = async () => {
    if (!user) {
      toast.error("Please login to save providers");
      return;
    }
    if (!provider) return;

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
  };

  const handleRate = async (rating: number) => {
    if (!user) {
      toast.error("Please login to rate");
      return;
    }
    if (!provider) return;

    const { error } = await supabase
      .from('provider_ratings')
      .upsert({
        user_id: user.id,
        provider_id: provider.id,
        rating
      }, { onConflict: 'provider_id,user_id' });

    if (!error) {
      setUserRating(rating);
      // Refresh average rating
      const { data: ratingData } = await supabase
        .rpc('get_provider_average_rating', { provider_uuid: provider.id });
      setAvgRating(ratingData || 0);
      toast.success("Rating submitted!");
    }
  };

  const handleSubmitReview = async () => {
    if (!user) {
      toast.error("Please login to review");
      return;
    }
    if (!provider || !reviewText.trim()) return;

    setSubmittingReview(true);
    const { error } = await supabase
      .from('provider_reviews')
      .insert({
        user_id: user.id,
        provider_id: provider.id,
        content: reviewText.trim()
      });

    if (!error) {
      toast.success("Review submitted!");
      setReviewText("");
      fetchProvider();
    } else {
      toast.error("Failed to submit review");
    }
    setSubmittingReview(false);
  };

  const handleSubmitQuote = async () => {
    if (!user) {
      toast.error("Please login to request a quote");
      return;
    }
    if (!provider || !quoteMessage.trim()) return;

    setSubmittingQuote(true);
    const { error } = await supabase
      .from('provider_quote_requests')
      .insert({
        user_id: user.id,
        provider_id: provider.id,
        message: quoteMessage.trim(),
        contact_phone: quotePhone,
        contact_email: quoteEmail,
        school_name: quoteSchool
      });

    if (!error) {
      toast.success("Quote request sent!");
      setShowQuoteDialog(false);
      setQuoteMessage("");
      setQuotePhone("");
      setQuoteEmail("");
      setQuoteSchool("");
    } else {
      toast.error("Failed to send quote request");
    }
    setSubmittingQuote(false);
  };

  const handleWhatsApp = () => {
    if (provider?.whatsapp) {
      window.open(`https://wa.me/${provider.whatsapp.replace(/\D/g, '')}`, '_blank');
    }
  };

  const handleCall = () => {
    if (provider?.phone) {
      window.open(`tel:${provider.phone}`, '_self');
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: provider?.business_name,
        url: window.location.href
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied!");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!provider) return null;

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background border-b border-border">
        <div className="flex items-center justify-between p-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex gap-2">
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
        <div className="flex gap-4">
          <Avatar className="h-20 w-20 rounded-xl">
            <AvatarImage src={provider.logo_url} />
            <AvatarFallback className="rounded-xl bg-primary/10 text-primary text-xl font-bold">
              {provider.business_name.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold">{provider.business_name}</h1>
              {provider.is_verified && (
                <BadgeCheck className="h-5 w-5 text-primary" />
              )}
            </div>
            <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
              <MapPin className="h-4 w-4" />
              <span>{provider.district}</span>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <div className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" />
                <span className="font-medium">{avgRating.toFixed(1)}</span>
              </div>
              <Badge variant="secondary">{provider.category?.name}</Badge>
              {provider.subcategory && (
                <Badge variant="outline">{provider.subcategory.name}</Badge>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex gap-2 mt-4">
          <Button className="flex-1" onClick={handleCall}>
            <Phone className="h-4 w-4 mr-2" />
            Call
          </Button>
          <Button className="flex-1" variant="outline" onClick={handleWhatsApp}>
            <MessageCircle className="h-4 w-4 mr-2" />
            WhatsApp
          </Button>
          <Dialog open={showQuoteDialog} onOpenChange={setShowQuoteDialog}>
            <DialogTrigger asChild>
              <Button className="flex-1" variant="secondary">
                <Send className="h-4 w-4 mr-2" />
                Quote
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Request Quote</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <Label>School Name (optional)</Label>
                  <Input
                    value={quoteSchool}
                    onChange={(e) => setQuoteSchool(e.target.value)}
                    placeholder="Your school name"
                  />
                </div>
                <div>
                  <Label>Message *</Label>
                  <Textarea
                    value={quoteMessage}
                    onChange={(e) => setQuoteMessage(e.target.value)}
                    placeholder="Describe what you need..."
                    rows={3}
                  />
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input
                    value={quotePhone}
                    onChange={(e) => setQuotePhone(e.target.value)}
                    placeholder="+256..."
                  />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={quoteEmail}
                    onChange={(e) => setQuoteEmail(e.target.value)}
                    placeholder="email@example.com"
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
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="px-4">
        <TabsList className="w-full">
          <TabsTrigger value="home" className="flex-1">Home</TabsTrigger>
          <TabsTrigger value="services" className="flex-1">Services</TabsTrigger>
          <TabsTrigger value="schools" className="flex-1">Schools</TabsTrigger>
          <TabsTrigger value="gallery" className="flex-1">Gallery</TabsTrigger>
          <TabsTrigger value="reviews" className="flex-1">Reviews</TabsTrigger>
        </TabsList>

        <TabsContent value="home" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">About</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{provider.description}</p>
            </CardContent>
          </Card>

          {provider.years_experience > 0 && (
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <Calendar className="h-5 w-5 text-primary" />
                <span>{provider.years_experience} years of experience</span>
              </CardContent>
            </Card>
          )}

          {provider.working_hours && (
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <Clock className="h-5 w-5 text-primary" />
                <span>{provider.working_hours}</span>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {provider.phone && (
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{provider.phone}</span>
                </div>
              )}
              {provider.email && (
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{provider.email}</span>
                </div>
              )}
              {provider.website && (
                <div className="flex items-center gap-3">
                  <Globe className="h-4 w-4 text-muted-foreground" />
                  <a href={provider.website} target="_blank" className="text-sm text-primary hover:underline">
                    {provider.website}
                  </a>
                </div>
              )}
              {provider.address && (
                <div className="flex items-center gap-3">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{provider.address}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Rate this provider */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Rate this provider</CardTitle>
            </CardHeader>
            <CardContent>
              <StarRating
                rating={userRating}
                onRate={handleRate}
                interactive
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="services" className="mt-4 space-y-4">
          {services.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No services listed yet
            </div>
          ) : (
            services.map(service => (
              <Card key={service.id}>
                <CardContent className="p-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-medium">{service.name}</h4>
                      {service.description && (
                        <p className="text-sm text-muted-foreground mt-1">{service.description}</p>
                      )}
                    </div>
                    {service.price && (
                      <Badge variant="secondary">
                        UGX {service.price.toLocaleString()}
                        {service.price_type === 'per_item' && '/item'}
                      </Badge>
                    )}
                  </div>
                  {service.images && service.images.length > 0 && (
                    <ScrollArea className="w-full mt-3">
                      <div className="flex gap-2">
                        {service.images.map((img, i) => (
                          <img key={i} src={img} alt="" className="h-20 w-20 object-cover rounded" />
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

        <TabsContent value="schools" className="mt-4 space-y-4">
          {schoolsServed.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No schools listed yet
            </div>
          ) : (
            schoolsServed.map(school => (
              <Card key={school.id}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2">
                    <Building className="h-4 w-4 text-primary" />
                    <span className="font-medium">{school.school_name}</span>
                    {school.is_verified && (
                      <BadgeCheck className="h-4 w-4 text-primary" />
                    )}
                  </div>
                  {school.testimonial && (
                    <p className="text-sm text-muted-foreground mt-2 italic">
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
              No gallery items yet
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {gallery.map(item => (
                <div key={item.id} className="aspect-square relative rounded-lg overflow-hidden">
                  {item.media_type === 'video' ? (
                    <video src={item.url} className="w-full h-full object-cover" />
                  ) : (
                    <img src={item.url} alt={item.title || ''} className="w-full h-full object-cover" />
                  )}
                  {item.event_name && (
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                      <p className="text-white text-xs truncate">{item.event_name}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="reviews" className="mt-4 space-y-4">
          {/* Add review */}
          <Card>
            <CardContent className="p-4">
              <Textarea
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Write a review..."
                rows={3}
              />
              <Button 
                className="mt-2 w-full"
                onClick={handleSubmitReview}
                disabled={submittingReview || !reviewText.trim()}
              >
                Submit Review
              </Button>
            </CardContent>
          </Card>

          {reviews.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No reviews yet. Be the first!
            </div>
          ) : (
            reviews.map(review => (
              <Card key={review.id}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={review.profile?.avatar_url} />
                      <AvatarFallback>
                        {review.profile?.first_name?.[0] || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="flex items-center gap-1">
                        <span className="font-medium text-sm">
                          {review.profile?.first_name} {review.profile?.last_name}
                        </span>
                        {review.is_school_verified && (
                          <Badge variant="secondary" className="text-xs">School</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(review.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm mt-3">{review.content}</p>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      <Navigation />
    </div>
  );
};

export default ServiceProfile;
