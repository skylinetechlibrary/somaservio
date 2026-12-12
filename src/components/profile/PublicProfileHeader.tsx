import { useState } from "react";
import { ChevronRight, Copy, Facebook, Info, Instagram, Linkedin, MessageCircle, MessageSquare, MoreVertical, Music, Forward as Share2, Twitter, UserMinus, UserPlus, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import OptimizedImage from "@/components/OptimizedImage";
import VerifiedBadge from "@/components/VerifiedBadge";
import { getOptimizedImageUrl } from "@/lib/image-utils";
import { toast } from "sonner";

interface PublicProfileHeaderProps {
  profile: {
    id: string; first_name: string; last_name: string; email?: string; username?: string;
    avatar_url?: string; banner_url?: string; bio?: string; is_verified?: boolean;
    created_at?: string; title_at_workplace?: string; school_or_workplace?: string;
    youtube?: string; tiktok?: string; facebook?: string; whatsapp?: string;
    linkedin?: string; instagram?: string; twitter?: string;
  };
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  onFollow: () => void;
  onMessage: () => void;
  onConnections: (direction: "followers" | "following") => void;
  followPending?: boolean;
  isSelf?: boolean;
}

export default function PublicProfileHeader({ profile, followersCount, followingCount, isFollowing, onFollow, onMessage, onConnections, followPending, isSelf }: PublicProfileHeaderProps) {
  const [aboutOpen, setAboutOpen] = useState(false);
  const fullName = `${profile.first_name || ""} ${profile.last_name || ""}`.trim();
  const socialLinks = [
    { name: "YouTube", href: profile.youtube, Icon: Youtube, tone: "profile-social-youtube" },
    { name: "TikTok", href: profile.tiktok, Icon: Music, tone: "text-foreground" },
    { name: "Facebook", href: profile.facebook, Icon: Facebook, tone: "profile-social-facebook" },
    { name: "WhatsApp", href: profile.whatsapp ? (profile.whatsapp.startsWith("http") ? profile.whatsapp : `https://wa.me/${profile.whatsapp.replace(/[^0-9]/g, "")}`) : undefined, Icon: MessageSquare, tone: "profile-social-whatsapp" },
    { name: "LinkedIn", href: profile.linkedin, Icon: Linkedin, tone: "profile-social-linkedin" },
    { name: "Instagram", href: profile.instagram, Icon: Instagram, tone: "profile-social-instagram" },
    { name: "Twitter", href: profile.twitter, Icon: Twitter, tone: "profile-social-facebook" },
  ].filter((link) => link.href?.trim());

  const shareProfile = async () => {
    const url = `https://somakonnect.com/profile/${profile.id}`;
    try {
      if (navigator.share) await navigator.share({ title: fullName, text: profile.bio || fullName, url });
      else { await navigator.clipboard.writeText(url); toast.success("Profile link copied"); }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) toast.error("Unable to share profile");
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://somakonnect.com/profile/${profile.id}`);
      toast.success("Profile link copied");
    } catch {
      toast.error("Unable to copy profile link");
    }
  };

  return (
    <section aria-label="Public profile" className="mb-5 min-w-0 rounded-lg bg-card p-2 text-card-foreground shadow-sm sm:p-3">
      <div className="relative h-32 overflow-hidden rounded-md bg-muted sm:h-44 lg:h-64">
        {profile.banner_url && <OptimizedImage src={getOptimizedImageUrl(profile.banner_url, { width: 1600, quality: 80 })} alt={`${fullName}'s cover`} className="h-full w-full object-cover" />}
      </div>
      <div className="px-2 pb-2 sm:px-4 sm:pb-3 lg:px-5">
        <div className="relative flex min-w-0 items-start gap-3 sm:gap-5 lg:gap-5">
          <div className="relative -mt-7 h-[88px] w-[88px] shrink-0 overflow-hidden rounded-full border-4 border-card bg-muted shadow-lg sm:-mt-10 sm:h-32 sm:w-32 lg:-mt-16 lg:h-48 lg:w-48 lg:border-[6px]">
            {profile.avatar_url ? <OptimizedImage src={getOptimizedImageUrl(profile.avatar_url, { width: 400, quality: 85 })} alt={fullName} className="h-full w-full object-cover" fallback={<span className="flex h-full items-center justify-center text-2xl font-semibold">{profile.first_name?.[0]}{profile.last_name?.[0]}</span>} /> : <span className="flex h-full items-center justify-center text-2xl font-semibold">{profile.first_name?.[0]}{profile.last_name?.[0]}</span>}
          </div>
          <div className="min-w-0 flex-1 pt-3 pr-8 sm:pt-4 lg:pr-0">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <h2 className="min-w-0 truncate text-lg font-bold sm:text-2xl lg:text-4xl" title={fullName}>{fullName}</h2>
              <VerifiedBadge isVerified={profile.is_verified} />
            </div>
            {(profile.username || profile.email) && <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground sm:text-base lg:text-xl">@{profile.username || profile.email?.split("@")[0]}</p>}
            <div className="mt-3 hidden flex-wrap items-center gap-x-3 gap-y-2 text-sm sm:flex lg:mt-4 lg:text-base">
              <Button variant="ghost" className="h-auto gap-1 rounded-none p-0 text-inherit" onClick={() => onConnections("followers")}><strong>{followersCount}</strong> <span className="text-muted-foreground">Followers</span></Button>
              <Button variant="ghost" className="h-auto gap-1 rounded-none border-l py-0 pl-2 pr-0 text-inherit" onClick={() => onConnections("following")}><strong>{followingCount}</strong> <span className="text-muted-foreground">Following</span></Button>
              <Button variant="link" className="h-auto gap-1 p-0" onClick={() => setAboutOpen(true)}><Info />About<ChevronRight /></Button>
              <div className="hidden items-center gap-2 lg:flex">
                {!isSelf && <Button disabled={followPending} onClick={onFollow} variant={isFollowing ? "outline" : "default"} className="h-10 px-4">{isFollowing ? <UserMinus /> : <UserPlus />}{isFollowing ? "Unfollow" : "Follow"}</Button>}
                {(isFollowing || followersCount > 0) && <Button variant="outline" onClick={onMessage} className="h-10 px-4"><MessageCircle />Message</Button>}
              </div>
            </div>
          </div>
          {socialLinks.length > 0 && <div className="hidden min-w-0 shrink-0 flex-wrap items-center gap-2 border-l pl-4 pt-1 lg:mt-14 lg:flex lg:max-w-[30%]">
            <h3 className="w-full text-lg font-bold">Social Profiles</h3>
            {socialLinks.map(({ name, href, Icon, tone }) => <Button key={name} asChild variant="outline" size="icon" className={`h-10 w-10 rounded-lg bg-muted/30 ${tone}`}><a href={href} target="_blank" rel="noopener noreferrer" aria-label={name} title={name}><Icon /></a></Button>)}
          </div>}
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="absolute right-0 top-2 h-8 w-8 shrink-0" aria-label="Profile options"><MoreVertical /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setAboutOpen(true)}><Info className="mr-2 h-4 w-4" />About</DropdownMenuItem>
              <DropdownMenuItem onClick={shareProfile}><Share2 className="mr-2 h-4 w-4" />Share this profile</DropdownMenuItem>
              <DropdownMenuItem onClick={copyLink}><Copy className="mr-2 h-4 w-4" />Copy profile link</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="mx-auto mt-3 flex w-fit max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-[11px] sm:hidden">
          <Button variant="ghost" className="h-auto gap-1 rounded-none p-0 text-inherit" onClick={() => onConnections("followers")}><strong>{followersCount}</strong> <span className="text-muted-foreground">Followers</span></Button>
          <Button variant="ghost" className="h-auto gap-1 rounded-none border-l py-0 pl-2 pr-0 text-inherit" onClick={() => onConnections("following")}><strong>{followingCount}</strong> <span className="text-muted-foreground">Following</span></Button>
          <Button variant="link" className="h-auto gap-1 p-0 text-[11px]" onClick={() => setAboutOpen(true)}><Info className="!h-3 !w-3" />About<ChevronRight className="!h-3 !w-3" /></Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 lg:hidden">
          <div className="flex w-full gap-2 sm:w-auto sm:gap-3">
            {!isSelf && <Button disabled={followPending} onClick={onFollow} variant={isFollowing ? "outline" : "default"} className="h-10 flex-1 px-5 sm:h-11 sm:flex-none lg:px-8">{isFollowing ? <UserMinus /> : <UserPlus />}{isFollowing ? "Unfollow" : "Follow"}</Button>}
            {(isFollowing || followersCount > 0) && <Button variant="outline" onClick={onMessage} className="h-10 flex-1 bg-muted/40 px-5 sm:h-11 sm:flex-none lg:px-8"><MessageCircle />Message</Button>}
          </div>

          {socialLinks.length > 0 && <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:border-l sm:pl-6">
            <h3 className="w-full text-xs font-semibold sm:w-auto sm:mr-2 sm:text-sm">Social Profiles</h3>
            {socialLinks.map(({ name, href, Icon, tone }) => <Button key={name} asChild variant="outline" size="icon" className={`h-9 w-9 rounded-lg bg-muted/30 sm:h-10 sm:w-10 ${tone}`}><a href={href} target="_blank" rel="noopener noreferrer" aria-label={name} title={name}><Icon /></a></Button>)}
          </div>}
        </div>
      </div>
      <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] rounded-lg sm:max-w-lg">
          <DialogHeader><DialogTitle>About {fullName}</DialogTitle><DialogDescription className="whitespace-pre-wrap break-words">{profile.bio || "No bio added yet."}</DialogDescription></DialogHeader>
          <div className="space-y-2 text-sm text-muted-foreground">
            {(profile.title_at_workplace || profile.school_or_workplace) && <p>{[profile.title_at_workplace, profile.school_or_workplace].filter(Boolean).join(" · ")}</p>}
            {profile.created_at && <p>Joined {new Date(profile.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</p>}

          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}