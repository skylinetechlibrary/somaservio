import { SchoolHero } from '@/components/schools/SchoolHero';
import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSchoolMembership } from '@/hooks/useSchoolMembership';
import { useIsMobile } from '@/hooks/use-mobile';
import { LayoutDashboard } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

import {
  MapPin,
  Heart,
  Bookmark,
  Forward as Share2,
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
  KeyRound,
  GraduationCap,
  Calendar,
  Star,
  Target,
  Lightbulb,
  Play,
  MoreHorizontal,
} from 'lucide-react';
import StarRating from '../StarRating';
import type { School, SchoolAdministration, SchoolReview, SchoolUpdate } from '../types';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { SchoolApplicationDialog } from '../SchoolApplicationDialog';
import VerifiedBadge from '@/components/VerifiedBadge';
import { RequestToJoinButton } from '@/components/schools/RequestToJoinButton';
import SchoolReviewItem from '@/components/schools/SchoolReviewItem';


interface SchoolHomeTabProps {
  school: School;
  administration: SchoolAdministration[];
  reviews: SchoolReview[];
  updates?: SchoolUpdate[];
  isFollowing: boolean;
  isSaved: boolean;
  userRating: number | null;
  currentUserId?: string | null;
  onToggleFollow: () => void;
  onToggleSave: () => void;
  onRate: (rating: number) => void;
  onAddReview: (content: string) => void | Promise<boolean | void>;
}

const SchoolHomeTab = ({
  school,
  administration,
  reviews,
  updates = [],
  isFollowing,
  isSaved,
  userRating,
  currentUserId = null,
  onToggleFollow,
  onToggleSave,
  onRate,
  onAddReview,
}: SchoolHomeTabProps) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { isLearner, isTeacher, dashboardPath } = useSchoolMembership();
  const [reviewContent, setReviewContent] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [showApplyDialog, setShowApplyDialog] = useState(false);
  const [showMoreUpdates, setShowMoreUpdates] = useState(false);
  const [showMoreAdmins, setShowMoreAdmins] = useState(false);
  const [showMoreReviews, setShowMoreReviews] = useState(false);
  const [expandedReview, setExpandedReview] = useState<SchoolReview | null>(null);
  const [expandedUpdate, setExpandedUpdate] = useState<SchoolUpdate | null>(null);

  // ---- Latest Updates: mobile shows 8 (category-diverse), desktop shows 15
  const UPDATES_LIMIT = isMobile ? 8 : 15;
  const visibleUpdates = useMemo(() => {
    if (!isMobile) return updates.slice(0, 15);
    const buckets = new Map<string, SchoolUpdate[]>();
    for (const u of updates) {
      const k = u.update_type || 'other';
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k)!.push(u);
    }
    const picked: SchoolUpdate[] = [];
    const lists = Array.from(buckets.values());
    let round = 0;
    while (picked.length < 8) {
      let added = false;
      for (const list of lists) {
        if (list[round]) {
          picked.push(list[round]);
          added = true;
          if (picked.length >= 8) break;
        }
      }
      if (!added) break;
      round++;
    }
    return picked;
  }, [updates, isMobile]);

  const hiddenUpdates = useMemo(() => {
    const shown = new Set(visibleUpdates.map((u) => u.id));
    return updates.filter((u) => !shown.has(u.id));
  }, [updates, visibleUpdates]);

  // ---- Administration: School Leadership records only
  const leadership = useMemo(
    () => administration.filter((a: any) => (a.category || 'leadership') === 'leadership'),
    [administration]
  );
  const ADMIN_LIMIT = isMobile ? 4 : 6;
  const visibleAdmins = leadership.slice(0, ADMIN_LIMIT);
  const hiddenAdmins = leadership.slice(ADMIN_LIMIT);

  // ---- Reviews
  const REVIEWS_LIMIT = 9;
  const visibleReviews = reviews.slice(0, REVIEWS_LIMIT);
  const hiddenReviews = reviews.slice(REVIEWS_LIMIT);
  const blockedFromReviewing = !!currentUserId && reviews.length > 0 && reviews[0].user_id === currentUserId;


  const categoryLabels: Record<string, string> = {
    nursery: 'Nursery',
    primary: 'Primary',
    secondary: 'Secondary',
    mixed: 'Mixed',
  };

  const curriculumLabels: Record<string, string> = {
    local: 'Local Curriculum (UNEB)',
    cambridge: 'Cambridge International',
    international: 'International Baccalaureate',
    mixed: 'Mixed Curriculum',
  };
  const curriculumLabel = curriculumLabels[school.curriculum as string] || 'Local Curriculum (UNEB)';


  const establishedYear = (school as any).established_year
    ?? (school.created_at ? new Date(school.created_at).getFullYear() : '—');

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/schools/${school.slug}`;
    const shareData = {
      title: school.name,
      text: `Check out ${school.name} on SOMA KONNECT`,
      url: shareUrl,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {/* cancelled */}
    } else {
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast.success('Link copied to clipboard');
      } catch {
        toast.error('Sharing not supported on this device');
      }
    }
  };

  const handleContact = () => {
    if (school.whatsapp) {
      const digits = school.whatsapp.replace(/\D/g, '');
      const msg = encodeURIComponent(`Hello ${school.name}, I would like to make an inquiry.`);
      window.open(`https://wa.me/${digits}?text=${msg}`, '_blank', 'noopener,noreferrer');
    } else if (school.phone) {
      window.location.href = `tel:${school.phone}`;
    } else {
      toast.error('This school has not set up a contact number yet.');
    }
  };

  const handleSubmitReview = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    if (!reviewContent.trim()) {
      toast.error('Please write a review');
      return;
    }
    if (blockedFromReviewing) {
      toast.error('You already submitted the latest review. Please wait until another community member posts a review before submitting another one.');
      return;
    }
    setSubmittingReview(true);
    const ok = await onAddReview(reviewContent);
    if (ok !== false) setReviewContent('');
    setSubmittingReview(false);
  };


  const stats = [
    { icon: GraduationCap, label: 'School Level', value: categoryLabels[school.category] || '—' },
    { icon: Users, label: 'Followers', value: `${school.followers_count || 0}+` },
    { icon: Eye, label: 'Total Views', value: school.view_count || 0 },
    { icon: Star, label: 'Rating', value: `${(school.average_rating || 0).toFixed(1)}/5`, iconClass: 'text-yellow-500 fill-yellow-500' },
    { icon: Calendar, label: 'Established', value: establishedYear },
  ];

  return (
    <div className="bg-muted/30 min-h-screen">
      {/* HERO */}
      <div className="relative">
        <div className="container mx-auto px-4 pt-4">
          <SchoolHero
            badge="Welcome"
            title={school.name}
            message={school.motto ? `"${school.motto}"` : null}
            defaultMessage={`Discover academics, updates, media and everything happening at ${school.name}.`}
            imageUrl={school.cover_image_url}
          />
        </div>

        {/* Identity + actions */}
        <div className="container mx-auto px-4 mt-4">
          <div className="flex flex-row items-center gap-3 sm:gap-4 md:items-end lg:gap-3 xl:gap-4">
            {/* Logo */}
            <div className="w-20 h-20 sm:w-24 sm:h-24 md:w-32 md:h-32 rounded-xl bg-white border-4 border-white shadow-xl overflow-hidden shrink-0">
              {school.logo_url ? (
                <img src={school.logo_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-primary">
                  {school.name.charAt(0)}
                </div>
              )}
            </div>

            {/* Text — total height matches the logo container */}
            <div className="flex-1 min-w-0 h-20 sm:h-24 md:h-32 lg:h-auto lg:min-h-[8rem] xl:h-32 flex flex-col justify-between lg:justify-center lg:gap-1 xl:justify-between xl:gap-0 py-0.5">
              <h1 className="text-base sm:text-xl md:text-3xl lg:text-2xl xl:text-3xl font-bold uppercase tracking-tight flex items-start gap-2 leading-tight truncate lg:whitespace-normal lg:overflow-visible xl:truncate">
                <span className="truncate lg:whitespace-normal lg:overflow-visible xl:truncate">{school.name}</span>
                {school.is_verified && <VerifiedBadge />}
              </h1>

              {/* Location + motto: stacked below md, single line on tablet and split-screen desktop */}
              <div className="min-w-0 md:flex md:items-center md:gap-2 lg:flex lg:items-center lg:gap-2 lg:flex-nowrap xl:block">
                <p className="flex items-center gap-1 text-xs sm:text-sm md:text-base lg:text-sm xl:text-base text-muted-foreground leading-tight truncate lg:overflow-visible lg:whitespace-nowrap xl:truncate">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <span className="truncate lg:overflow-visible lg:whitespace-nowrap xl:truncate">{school.district}{school.address ? `, ${school.address.split(',')[0]}` : ''}</span>
                </p>
                <span className="hidden md:inline xl:hidden text-muted-foreground/50">|</span>
                <p className="italic text-xs sm:text-sm md:text-base lg:text-sm xl:text-base text-muted-foreground leading-tight truncate lg:overflow-visible lg:whitespace-nowrap xl:truncate">
                  {school.motto ? `"${school.motto}"` : ''}
                </p>
              </div>

              {/* Tablet actions — inline under the text, aligned to logo height */}
              <div className="hidden md:flex lg:hidden items-center gap-2 flex-nowrap overflow-hidden">
                <Button size="sm" onClick={onToggleFollow}>
                  <Users className="h-4 w-4 mr-1.5" />
                  {isFollowing ? 'Following' : 'Follow'}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setShowApplyDialog(true)}>
                  <FileText className="h-4 w-4 mr-1.5" />
                  Apply Now
                </Button>
                <Button size="sm" variant="secondary" onClick={handleContact} className="bg-green-600 hover:bg-green-700 text-white">
                  <MessageCircle className="h-4 w-4 mr-1.5" />
                  Contact
                </Button>
                <Button size="sm" variant="secondary" className="px-2.5" onClick={handleShare} aria-label="Share">
                  <Share2 className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="secondary" className="px-2.5" onClick={onToggleSave} aria-label="Save">
                  <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                </Button>
              </div>
            </div>


            {/* Actions (desktop right-aligned; compact between 1024–1280px) */}
            <div className="hidden lg:flex gap-1.5 xl:gap-2 shrink-0 flex-nowrap xl:flex-wrap items-center">
              <Button onClick={onToggleFollow} size="sm" className="px-2.5 text-xs xl:text-sm xl:h-10 xl:px-4 xl:min-w-[120px]">
                <Users className="h-4 w-4 mr-1 xl:mr-1.5" />
                {isFollowing ? 'Following' : 'Follow'}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setShowApplyDialog(true)} className="px-2.5 text-xs xl:text-sm xl:h-10 xl:px-4">
                <FileText className="h-4 w-4 mr-1 xl:mr-1.5" />
                Apply Now
              </Button>
              <Button variant="secondary" size="sm" onClick={handleContact} className="bg-green-600 hover:bg-green-700 text-white px-2.5 text-xs xl:text-sm xl:h-10 xl:px-4">
                <MessageCircle className="h-4 w-4 mr-1 xl:mr-1.5" />
                Contact
              </Button>
              <Button variant="secondary" size="sm" className="px-2 xl:h-10 xl:w-10 xl:px-0" onClick={handleShare} aria-label="Share">
                <Share2 className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="sm" className="px-2 xl:h-10 xl:w-10 xl:px-0" onClick={onToggleSave} aria-label="Save">
                <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
              </Button>
            </div>

          </div>

          {/* Mobile action row */}
          <div className="mt-4 grid grid-cols-4 gap-2 md:hidden">
            <Button onClick={onToggleFollow} size="sm">
              <Users className="h-4 w-4" />
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setShowApplyDialog(true)}>
              <FileText className="h-4 w-4 mr-1" /> Apply
            </Button>
            <Button size="sm" onClick={handleContact} className="bg-green-600 hover:bg-green-700 text-white">
              <MessageCircle className="h-4 w-4" />
            </Button>
            <Button variant="secondary" size="sm" onClick={handleShare}>
              <Share2 className="h-4 w-4" />
            </Button>
          </div>

          {/* Learner join request — only rendered for eligible learner accounts */}
          <div className="mt-3 flex justify-center md:justify-start">
            <RequestToJoinButton schoolId={school.id} schoolName={school.name} className="w-full sm:w-auto" />
          </div>
        </div>


        {/* Stats row */}
        <div className="container mx-auto px-4 mt-4 relative z-10">

          <Card className="shadow-lg">
            <CardContent className="p-3 md:p-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
                {stats.map((s) => (
                  <div key={s.label} className="flex items-center gap-2.5">
                    <s.icon className={`h-5 w-5 md:h-6 md:w-6 shrink-0 ${s.iconClass || 'text-primary'}`} />
                    <div className="min-w-0">
                      <div className="text-base md:text-lg font-bold leading-tight truncate">{s.value}</div>
                      <div className="text-[11px] md:text-xs text-muted-foreground leading-tight">{s.label}</div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* MAIN CONTENT GRID */}
      <div className="container mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-2 space-y-5">
          {/* About + Featured Video */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(school.about || school.description) && (
              <Card>
                <CardContent className="p-5">
                  <h2 className="text-lg font-bold mb-3">About Our School</h2>
                  <p className="text-sm text-muted-foreground whitespace-pre-line line-clamp-6">
                    {school.about || school.description}
                  </p>
                </CardContent>
              </Card>
            )}
            <Card className="overflow-hidden">
              <div className="relative aspect-video bg-black">
                {school.intro_video_url ? (
                  <video
                    src={school.intro_video_url}
                    controls
                    playsInline
                    preload="metadata"
                    controlsList="nodownload"
                    poster={(school as any).intro_video_thumbnail_url || school.cover_image_url || undefined}
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <>
                    {school.cover_image_url ? (
                      <img src={school.cover_image_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-primary/30 to-secondary/30" />
                    )}
                    <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-white">
                      <Play className="h-10 w-10 opacity-70 mb-2" />
                      <div className="text-xs opacity-90">No introduction video yet</div>
                    </div>
                  </>
                )}
                {!school.intro_video_url && (
                  <div className="absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-black/80 to-transparent">
                    <div className="text-white text-sm font-semibold">Welcome to {school.name}</div>
                  </div>
                )}
              </div>
            </Card>

          </div>

          {/* Mission + Vision + Quick Info */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {school.mission && (
              <Card>
                <CardContent className="p-5">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Target className="h-4 w-4 text-primary" />
                    </div>
                    <h3 className="font-bold">Our Mission</h3>
                  </div>
                  <p className="text-sm text-muted-foreground">{school.mission}</p>
                </CardContent>
              </Card>
            )}
            {school.vision && (
              <Card>
                <CardContent className="p-5">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center">
                      <Lightbulb className="h-4 w-4 text-secondary" />
                    </div>
                    <h3 className="font-bold">Our Vision</h3>
                  </div>
                  <p className="text-sm text-muted-foreground">{school.vision}</p>
                </CardContent>
              </Card>
            )}
            <Card>
              <CardContent className="p-5">
                <h3 className="font-bold mb-3">Quick Info</h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-1 text-muted-foreground"><GraduationCap className="h-3 w-3" />Level</div>
                    <div className="font-semibold mt-0.5">{categoryLabels[school.category]}</div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-muted-foreground"><Calendar className="h-3 w-3" />Established</div>
                    <div className="font-semibold mt-0.5">{establishedYear}</div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-muted-foreground"><MapPin className="h-3 w-3" />Location</div>
                    <div className="font-semibold mt-0.5 truncate">{school.district}</div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-muted-foreground"><FileText className="h-3 w-3" />Curriculum</div>
                    <div className="font-semibold mt-0.5">{curriculumLabel}</div>
                  </div>
                  {school.motto && (
                    <div>
                      <div className="flex items-center gap-1 text-muted-foreground"><Star className="h-3 w-3" />Motto</div>
                      <div className="font-semibold mt-0.5 truncate">{school.motto}</div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Latest Updates */}
          {updates.length > 0 && (
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold">Latest Updates</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {visibleUpdates.map((u) => (
                    <UpdateRow key={u.id} u={u} onOpen={() => setExpandedUpdate(u)} />
                  ))}
                </div>
                {hiddenUpdates.length > 0 && (
                  <div className="mt-4 flex justify-center">
                    <button
                      onClick={() => setShowMoreUpdates(true)}
                      className="text-sm text-primary font-medium hover:underline inline-flex items-center gap-1"
                    >
                      View More ({hiddenUpdates.length})
                    </button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Administration (School Leadership) */}
          {leadership.length > 0 && (
            <Card>
              <CardContent className="p-5">
                <h2 className="text-lg font-bold mb-4">Administration</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {visibleAdmins.map((admin) => (
                    <AdminCard key={admin.id} admin={admin} />
                  ))}
                </div>
                {hiddenAdmins.length > 0 && (
                  <div className="mt-4 flex justify-center">
                    <button
                      onClick={() => setShowMoreAdmins(true)}
                      className="text-sm text-primary font-medium hover:underline"
                    >
                      View More ({hiddenAdmins.length})
                    </button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-5">
          {/* Contact & Location */}
          <Card>
            <CardContent className="p-5">
              <h3 className="font-bold mb-3">Contact & Location</h3>
              <div className="space-y-3 text-sm">
                {school.address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                    <span>{school.address}</span>
                  </div>
                )}
                {school.phone && (
                  <a href={`tel:${school.phone}`} className="flex items-center gap-3 text-primary hover:underline">
                    <Phone className="h-4 w-4 text-blue-500 shrink-0" />
                    {school.phone}
                  </a>
                )}
                {school.email && (
                  <a href={`mailto:${school.email}`} className="flex items-center gap-3 text-primary hover:underline break-all">
                    <Mail className="h-4 w-4 text-orange-500 shrink-0" />
                    <span className="truncate">{school.email}</span>
                  </a>
                )}
                {school.website && (
                  <a href={school.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-primary hover:underline">
                    <Globe className="h-4 w-4 text-sky-500 shrink-0" />
                    <span className="truncate">{school.website}</span>
                  </a>
                )}
                {school.whatsapp && (
                  <a
                    href={`https://wa.me/${school.whatsapp.replace(/\D/g, '')}`}
                    target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-3 text-primary hover:underline"
                  >
                    <MessageCircle className="h-4 w-4 text-green-500 shrink-0" />
                    WhatsApp
                  </a>
                )}
                {(isLearner || isTeacher) && dashboardPath ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full mt-2"
                    onClick={() => navigate(dashboardPath)}
                  >
                    <LayoutDashboard className="h-4 w-4 mr-1.5" />
                    My Dashboard
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full mt-2"
                    onClick={() => navigate('/auth')}
                  >
                    <KeyRound className="h-4 w-4 mr-1.5" />
                    Login
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Follow Us */}
          {(school.facebook || school.twitter || school.instagram || school.youtube) && (
            <Card>
              <CardContent className="p-5">
                <h3 className="font-bold mb-3">Follow Us</h3>
                <div className="grid grid-cols-2 gap-2">
                  {school.facebook && (
                    <a href={school.facebook} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-2 p-2.5 rounded-lg border hover:bg-muted transition">
                      <Facebook className="h-5 w-5 text-[#1877F2]" />
                      <span className="text-sm font-medium">Facebook</span>
                    </a>
                  )}
                  {school.youtube && (
                    <a href={school.youtube} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-2 p-2.5 rounded-lg border hover:bg-muted transition">
                      <Youtube className="h-5 w-5 text-[#FF0000]" />
                      <span className="text-sm font-medium">YouTube</span>
                    </a>
                  )}
                  {school.twitter && (
                    <a href={school.twitter} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-2 p-2.5 rounded-lg border hover:bg-muted transition">
                      <Twitter className="h-5 w-5 text-[#1DA1F2]" />
                      <span className="text-sm font-medium">Twitter</span>
                    </a>
                  )}
                  {school.instagram && (
                    <a href={school.instagram} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-2 p-2.5 rounded-lg border hover:bg-muted transition">
                      <Instagram className="h-5 w-5 text-[#E4405F]" />
                      <span className="text-sm font-medium">Instagram</span>
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Rate This School */}
          <Card>
            <CardContent className="p-5">
              <h3 className="font-bold">Rate This School</h3>
              <p className="text-xs text-muted-foreground mb-3">Share your experience</p>
              <div className="flex items-center justify-between gap-3">
                <StarRating rating={userRating || 0} size="lg" interactive onRate={onRate} />
                {userRating && (
                  <span className="text-xs text-muted-foreground shrink-0">Your rating: {userRating}/5</span>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Reviews */}
          <Card>
            <CardContent className="p-5">
              <h3 className="font-bold mb-3">Reviews ({reviews.length})</h3>
              <div className="flex gap-2 mb-2">
                <Textarea
                  placeholder="Write your review..."
                  value={reviewContent}
                  onChange={(e) => setReviewContent(e.target.value)}
                  rows={1}
                  className="min-h-[40px] resize-none"
                />
                <Button
                  type="button"
                  onClick={handleSubmitReview}
                  disabled={submittingReview || blockedFromReviewing}
                  size="sm"
                >
                  Submit
                </Button>
              </div>
              {blockedFromReviewing && (
                <p className="text-[11px] text-muted-foreground mb-3">
                  You already submitted the latest review. Please wait until another community member
                  posts a review before submitting another one.
                </p>
              )}
              {reviews.length > 0 ? (
                <div className="space-y-4">
                  {visibleReviews.map((review) => (
                    <SchoolReviewItem
                      key={review.id}
                      review={review}
                      schoolId={school.id}
                      currentUserId={currentUserId}
                      onOpenProfile={(uid) => navigate(`/profile/${uid}`)}
                      onExpand={() => setExpandedReview(review)}
                    />
                  ))}
                  {hiddenReviews.length > 0 && (
                    <Button variant="ghost" size="sm" className="w-full text-primary"
                      onClick={() => setShowMoreReviews(true)}>
                      View More ({hiddenReviews.length} more)
                    </Button>
                  )}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-4 text-sm">
                  No reviews yet. Be the first to review!
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* View More: Updates */}
      <Dialog open={showMoreUpdates} onOpenChange={setShowMoreUpdates}>
        <DialogContent className="max-w-3xl p-0 max-h-[85vh] flex flex-col">
          <DialogHeader className="px-5 pt-5 pb-3 border-b shrink-0">
            <DialogTitle>More Updates</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {hiddenUpdates.map((u) => (
              <UpdateRow key={u.id} u={u} onOpen={() => { setShowMoreUpdates(false); setExpandedUpdate(u); }} />
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* View More: Administration */}
      <Dialog open={showMoreAdmins} onOpenChange={setShowMoreAdmins}>
        <DialogContent className="max-w-3xl p-0 max-h-[85vh] flex flex-col">
          <DialogHeader className="px-5 pt-5 pb-3 border-b shrink-0">
            <DialogTitle>More Administrators</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {hiddenAdmins.map((a) => <AdminCard key={a.id} admin={a} />)}
          </div>
        </DialogContent>
      </Dialog>

      {/* View More: Reviews */}
      <Dialog open={showMoreReviews} onOpenChange={setShowMoreReviews}>
        <DialogContent className="max-w-2xl p-0 max-h-[85vh] flex flex-col">
          <DialogHeader className="px-5 pt-5 pb-3 border-b shrink-0">
            <DialogTitle>More Reviews</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto p-4 space-y-4">
            {hiddenReviews.map((review) => (
              <SchoolReviewItem
                key={review.id}
                review={review}
                schoolId={school.id}
                currentUserId={currentUserId}
                onOpenProfile={(uid) => navigate(`/profile/${uid}`)}
                onExpand={() => setExpandedReview(review)}
              />
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Full review */}
      <Dialog open={!!expandedReview} onOpenChange={(o) => !o && setExpandedReview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {expandedReview?.user?.first_name} {expandedReview?.user?.last_name}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground whitespace-pre-wrap">
            {expandedReview?.content}
          </p>
        </DialogContent>
      </Dialog>

      {/* Full update */}
      <Dialog open={!!expandedUpdate} onOpenChange={(o) => !o && setExpandedUpdate(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="pr-6">{expandedUpdate?.title}</DialogTitle>
          </DialogHeader>
          {expandedUpdate && (
            <div className="space-y-3">
              {expandedUpdate.image_url && (
                <img
                  src={expandedUpdate.image_url}
                  alt={expandedUpdate.title}
                  className="w-full max-h-80 object-cover rounded-lg"
                />
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {expandedUpdate.update_type && (
                  <Badge variant="secondary" className="capitalize">{expandedUpdate.update_type}</Badge>
                )}
                <span>{format(new Date(expandedUpdate.created_at), 'MMM d, yyyy')}</span>
                {(expandedUpdate as any).event_date && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {format(new Date((expandedUpdate as any).event_date), 'MMM d, yyyy')}
                    {(expandedUpdate as any).event_time ? ` · ${(expandedUpdate as any).event_time}` : ''}
                  </span>
                )}
                {(expandedUpdate as any).event_location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />{(expandedUpdate as any).event_location}
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {expandedUpdate.content}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <SchoolApplicationDialog
        school={school}
        open={showApplyDialog}
        onOpenChange={setShowApplyDialog}
      />
    </div>
  );
};

const UpdateRow = ({ u, onOpen }: { u: SchoolUpdate; onOpen?: () => void }) => (
  <div
    role="button"
    tabIndex={0}
    onClick={onOpen}
    onKeyDown={(e) => { if (e.key === 'Enter') onOpen?.(); }}
    className="group cursor-pointer flex items-center gap-3 p-2 rounded-lg border border-border/60 bg-card hover:shadow-sm hover:border-border transition h-[76px]"
  >
    <div className="w-14 h-14 rounded-md overflow-hidden bg-muted shrink-0">
      {u.image_url ? (
        <img src={u.image_url} alt={u.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition" />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20" />
      )}
    </div>
    <div className="min-w-0 flex-1">
      <h4 className="font-semibold text-sm truncate">{u.title}</h4>
      <p className="text-xs text-muted-foreground truncate">{u.content}</p>
      <p className="text-[11px] text-muted-foreground mt-0.5">{format(new Date(u.created_at), 'MMM d, yyyy')}</p>
    </div>
  </div>
);

const AdminCard = ({ admin }: { admin: SchoolAdministration }) => (
  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
    <Avatar className="h-12 w-12">
      <AvatarImage src={admin.photo_url || undefined} />
      <AvatarFallback>{admin.name.split(' ').map(n => n[0]).join('').toUpperCase()}</AvatarFallback>
    </Avatar>
    <div className="min-w-0">
      <p className="font-medium truncate">{admin.name}</p>
      <p className="text-sm text-muted-foreground truncate">{admin.title || admin.role}</p>
    </div>
  </div>
);





export default SchoolHomeTab;
