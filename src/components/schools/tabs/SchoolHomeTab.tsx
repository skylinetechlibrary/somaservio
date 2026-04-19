import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  MapPin, 
  Star, 
  Heart, 
  Bookmark, 
  Share2, 
  Users, 
  Phone, 
  Mail, 
  Globe, 
  Facebook, 
  Twitter, 
  Instagram, 
  Youtube,
  MessageCircle,
  Eye,
  FileText,
  KeyRound
} from 'lucide-react';
import StarRating from '../StarRating';
import type { School, SchoolAdministration, SchoolReview } from '../types';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { SchoolApplicationDialog } from '../SchoolApplicationDialog';

interface SchoolHomeTabProps {
  school: School;
  administration: SchoolAdministration[];
  reviews: SchoolReview[];
  isFollowing: boolean;
  isSaved: boolean;
  userRating: number | null;
  onToggleFollow: () => void;
  onToggleSave: () => void;
  onRate: (rating: number) => void;
  onAddReview: (content: string) => void;
}

const SchoolHomeTab = ({
  school,
  administration,
  reviews,
  isFollowing,
  isSaved,
  userRating,
  onToggleFollow,
  onToggleSave,
  onRate,
  onAddReview,
}: SchoolHomeTabProps) => {
  const navigate = useNavigate();
  const [reviewContent, setReviewContent] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [showApplyDialog, setShowApplyDialog] = useState(false);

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

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: school.name,
          text: `Check out ${school.name} on SOMA`,
          url: window.location.href,
        });
      } catch (err) {
        console.log('Share cancelled');
      }
    } else {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied to clipboard');
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewContent.trim()) {
      toast.error('Please write a review');
      return;
    }
    setSubmittingReview(true);
    await onAddReview(reviewContent);
    setReviewContent('');
    setSubmittingReview(false);
  };

  return (
    <div>
      {/* Hero Section */}
      <div className="relative">
        <div className="h-48 sm:h-64 md:h-80 relative overflow-hidden">
          {school.cover_image_url ? (
            <img
              src={school.cover_image_url}
              alt={school.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary/30 to-secondary/30" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
          
          {/* Overlay Content */}
          <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 text-white">
            <div className="flex items-end gap-4">
              {school.logo_url ? (
                <img
                  src={school.logo_url}
                  alt={`${school.name} logo`}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg border-4 border-white object-cover bg-white"
                />
              ) : (
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg border-4 border-white bg-white flex items-center justify-center">
                  <span className="text-2xl font-bold text-primary">
                    {school.name.charAt(0)}
                  </span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold line-clamp-2">
                  {school.name}
                </h1>
                <p className="text-sm sm:text-base opacity-90 flex items-center gap-1 mt-1">
                  <MapPin className="h-4 w-4" />
                  {school.district}
                </p>
                {school.motto && (
                  <p className="text-xs sm:text-sm italic opacity-80 mt-1">"{school.motto}"</p>
                )}
                <div className="flex items-center gap-2 mt-2">
                  <StarRating rating={school.average_rating || 0} size="sm" showValue />
                  <span className="text-xs opacity-80">({school.ratings_count || 0} ratings)</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 p-4 border-b border-border flex-wrap">
          <Button
            variant={isFollowing ? 'secondary' : 'default'}
            size="sm"
            onClick={onToggleFollow}
            className="flex-1"
          >
            <Users className="h-4 w-4 mr-1" />
            {isFollowing ? 'Following' : 'Follow'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => setShowApplyDialog(true)}
          >
            <FileText className="h-4 w-4 mr-1" />
            Apply
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="flex-1"
            onClick={() => navigate('/school-access')}
          >
            <KeyRound className="h-4 w-4 mr-1" />
            Login
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1"
          >
            <Eye className="h-4 w-4" />
            <span className="text-xs">{school.view_count || 0}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onToggleSave}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
          </Button>
          <Button variant="outline" size="sm" onClick={handleShare}>
            <Share2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6 space-y-6">
        {/* Badges */}
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{categoryLabels[school.category]}</Badge>
          <Badge variant="outline">{curriculumLabels[school.curriculum]}</Badge>
          {school.is_verified && (
            <Badge className="bg-green-500 text-white">Verified</Badge>
          )}
          <Badge variant="outline">
            <Users className="h-3 w-3 mr-1" />
            {school.followers_count || 0} followers
          </Badge>
        </div>

        {/* About */}
        {(school.about || school.description) && (
          <Card>
            <CardHeader>
              <CardTitle>About Our School</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground whitespace-pre-line">
                {school.about || school.description}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Mission & Vision */}
        {(school.mission || school.vision) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {school.mission && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Our Mission</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{school.mission}</p>
                </CardContent>
              </Card>
            )}
            {school.vision && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Our Vision</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{school.vision}</p>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Administration */}
        {administration.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Administration</CardTitle>
              <CardDescription>Meet our leadership team</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {administration.map((admin) => (
                  <div key={admin.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={admin.photo_url || undefined} />
                      <AvatarFallback>
                        {admin.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{admin.name}</p>
                      <p className="text-sm text-muted-foreground">{admin.title || admin.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Contact & Location */}
        <Card>
          <CardHeader>
            <CardTitle>Contact & Location</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {school.address && (
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-red-500 mt-0.5" />
                <p className="text-sm">{school.address}</p>
              </div>
            )}
            {school.phone && (
              <div className="flex items-center gap-3">
                <Phone className="h-5 w-5 text-blue-500" />
                <a href={`tel:${school.phone}`} className="text-sm text-primary hover:underline">
                  {school.phone}
                </a>
              </div>
            )}
            {school.email && (
              <div className="flex items-center gap-3">
                <Mail className="h-5 w-5 text-orange-500" />
                <a href={`mailto:${school.email}`} className="text-sm text-primary hover:underline">
                  {school.email}
                </a>
              </div>
            )}
            {school.website && (
              <div className="flex items-center gap-3">
                <Globe className="h-5 w-5 text-sky-500" />
                <a 
                  href={school.website} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline"
                >
                  {school.website}
                </a>
              </div>
            )}
            {school.whatsapp && (
              <div className="flex items-center gap-3">
                <MessageCircle className="h-5 w-5 text-green-500" />
                <a 
                  href={`https://wa.me/${school.whatsapp.replace(/\D/g, '')}`}
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline"
                >
                  WhatsApp
                </a>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Social Media */}
        {(school.facebook || school.twitter || school.instagram || school.youtube) && (
          <Card>
            <CardHeader>
              <CardTitle>Follow Us</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-3">
                {school.facebook && (
                  <a href={school.facebook} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="icon" className="hover:bg-blue-50 dark:hover:bg-blue-950">
                      <Facebook className="h-5 w-5 text-[#1877F2]" />
                    </Button>
                  </a>
                )}
                {school.twitter && (
                  <a href={school.twitter} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="icon" className="hover:bg-sky-50 dark:hover:bg-sky-950">
                      <Twitter className="h-5 w-5 text-[#1DA1F2]" />
                    </Button>
                  </a>
                )}
                {school.instagram && (
                  <a href={school.instagram} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="icon" className="hover:bg-pink-50 dark:hover:bg-pink-950">
                      <Instagram className="h-5 w-5 text-[#E4405F]" />
                    </Button>
                  </a>
                )}
                {school.youtube && (
                  <a href={school.youtube} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="icon" className="hover:bg-red-50 dark:hover:bg-red-950">
                      <Youtube className="h-5 w-5 text-[#FF0000]" />
                    </Button>
                  </a>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Rate School */}
        <Card>
          <CardHeader>
            <CardTitle>Rate This School</CardTitle>
            <CardDescription>Share your experience</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <StarRating
                rating={userRating || 0}
                size="lg"
                interactive
                onRate={onRate}
              />
              {userRating && (
                <span className="text-sm text-muted-foreground">
                  Your rating: {userRating}/5
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Reviews */}
        <Card>
          <CardHeader>
            <CardTitle>Reviews</CardTitle>
            <CardDescription>What people say about this school</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Add Review */}
            <div className="space-y-3">
              <Textarea
                placeholder="Write your review..."
                value={reviewContent}
                onChange={(e) => setReviewContent(e.target.value)}
                rows={3}
              />
              <Button 
                onClick={handleSubmitReview} 
                disabled={submittingReview}
                size="sm"
              >
                Submit Review
              </Button>
            </div>

            {/* Reviews List */}
            {reviews.length > 0 ? (
              <div className="space-y-4 pt-4 border-t border-border">
                {(showAllReviews ? reviews : reviews.slice(0, 3)).map((review) => (
                  <div key={review.id} className="flex gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={review.user?.avatar_url || undefined} />
                      <AvatarFallback>
                        {(review.user?.first_name?.[0] || 'U').toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm">
                          {review.user?.first_name} {review.user?.last_name}
                        </p>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(review.created_at), 'MMM d, yyyy')}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {review.content}
                      </p>
                    </div>
                  </div>
                ))}
                {reviews.length > 3 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-primary"
                    onClick={() => setShowAllReviews((v) => !v)}
                  >
                    {showAllReviews ? 'Show Less' : `View More (${reviews.length - 3} more)`}
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-4">
                No reviews yet. Be the first to review!
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Application Dialog */}
      <SchoolApplicationDialog 
        school={school} 
        open={showApplyDialog} 
        onOpenChange={setShowApplyDialog} 
      />
    </div>
  );
};

export default SchoolHomeTab;
