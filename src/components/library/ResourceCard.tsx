import { Download, Eye, Share2, Heart, HeartOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import VerifiedBadge from "@/components/VerifiedBadge";
import UserHoverCard from "./UserHoverCard";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";

interface ResourceCardProps {
  resource: {
    id: string;
    title: string;
    subject: string;
    file_type: string;
    file_size: number;
    download_count: number;
    created_at: string;
    uploader_id?: string;
    uploaded_by_user_id?: string;
  };
  uploaderProfile?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
    is_verified?: boolean;
  };
  currentUserId?: string;
  onPreview: () => void;
  onShare: () => void;
  onDownload: () => void;
}

const ResourceCard = ({
  resource,
  uploaderProfile,
  currentUserId,
  onPreview,
  onShare,
  onDownload,
}: ResourceCardProps) => {
  const [isFollowing, setIsFollowing] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const uploaderId = resource.uploader_id || resource.uploaded_by_user_id;
  const isCurrentUser = currentUserId === uploaderId;
  const uploaderName = uploaderProfile
    ? `${uploaderProfile.first_name} ${uploaderProfile.last_name}`
    : "Unknown";

  useEffect(() => {
    if (currentUserId && uploaderId) {
      checkFollowStatus();
      checkSavedStatus();
    }
    if (uploaderId) {
      fetchFollowCounts();
    }
  }, [currentUserId, uploaderId]);

  const fetchFollowCounts = async () => {
    if (!uploaderId) return;

    const { count: followers } = await supabase
      .from("followers")
      .select("*", { count: "exact", head: true })
      .eq("following_id", uploaderId);

    const { count: following } = await supabase
      .from("followers")
      .select("*", { count: "exact", head: true })
      .eq("follower_id", uploaderId);

    setFollowersCount(followers || 0);
    setFollowingCount(following || 0);
  };

  const checkFollowStatus = async () => {
    if (!currentUserId || !uploaderId || isCurrentUser) return;

    const { data } = await supabase
      .from("followers")
      .select("id")
      .eq("follower_id", currentUserId)
      .eq("following_id", uploaderId)
      .maybeSingle();

    setIsFollowing(!!data);
  };

  const checkSavedStatus = async () => {
    if (!currentUserId) return;

    const { data } = await supabase
      .from("saved_resources")
      .select("id")
      .eq("user_id", currentUserId)
      .eq("resource_id", resource.id)
      .maybeSingle();

    setIsSaved(!!data);
  };

  const handleFollow = async () => {
    if (!currentUserId || !uploaderId || followLoading) return;

    setFollowLoading(true);
    try {
      if (isFollowing) {
        await supabase
          .from("followers")
          .delete()
          .eq("follower_id", currentUserId)
          .eq("following_id", uploaderId);
        setIsFollowing(false);
        toast({ title: "Unfollowed successfully" });
      } else {
        await supabase
          .from("followers")
          .insert({ follower_id: currentUserId, following_id: uploaderId });
        setIsFollowing(true);
        toast({ title: "Following successfully" });
      }
    } catch (error) {
      console.error("Error following/unfollowing:", error);
      toast({ title: "Error", description: "Failed to update follow status", variant: "destructive" });
    } finally {
      setFollowLoading(false);
    }
  };

  const handleSave = async () => {
    if (!currentUserId || saveLoading) return;

    setSaveLoading(true);
    try {
      if (isSaved) {
        await supabase
          .from("saved_resources")
          .delete()
          .eq("user_id", currentUserId)
          .eq("resource_id", resource.id);
        setIsSaved(false);
        toast({ title: "Removed from saved resources" });
      } else {
        await supabase
          .from("saved_resources")
          .insert({ user_id: currentUserId, resource_id: resource.id });
        setIsSaved(true);
        toast({ title: "Saved successfully" });
      }
    } catch (error) {
      console.error("Error saving/unsaving resource:", error);
      toast({ title: "Error", description: "Failed to update save status", variant: "destructive" });
    } finally {
      setSaveLoading(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  return (
    <Card className="overflow-hidden hover:shadow-md transition-all border border-border">
      <div className={`${isMobile ? 'p-1.5' : 'p-3'}`}>
        <div className={`flex items-start ${isMobile ? 'gap-2' : 'gap-3'}`}>
          {/* Left: User avatar & info */}
            <UserHoverCard
              userId={uploaderId || ""}
              userName={uploaderName}
              avatarUrl={uploaderProfile?.avatar_url}
              isVerified={uploaderProfile?.is_verified}
              followersCount={followersCount}
              followingCount={followingCount}
            >
            <div
              className="flex-shrink-0 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/profile/${uploaderId}`);
              }}
            >
              <Avatar className={`${isMobile ? 'h-7 w-7' : 'h-10 w-10'} border border-border`}>
                <AvatarImage src={uploaderProfile?.avatar_url} />
                <AvatarFallback className={`${isMobile ? 'text-[10px]' : 'text-xs'}`}>
                  {uploaderProfile?.first_name?.[0]}
                  {uploaderProfile?.last_name?.[0]}
                </AvatarFallback>
              </Avatar>
            </div>
          </UserHoverCard>

          {/* Center: Resource info */}
          <div className="flex-1 min-w-0">
            <h3 className={`font-semibold text-foreground line-clamp-2 ${isMobile ? 'text-xs' : 'text-base'} ${isMobile ? 'mb-0.5' : 'mb-1'}`}>
              {resource.title}
            </h3>
            
          <UserHoverCard
            userId={uploaderId || ""}
            userName={uploaderName}
            avatarUrl={uploaderProfile?.avatar_url}
            isVerified={uploaderProfile?.is_verified}
            followersCount={followersCount}
            followingCount={followingCount}
          >
              <div
                className={`flex items-center gap-1 ${isMobile ? 'mb-0.5' : 'mb-1'} cursor-pointer hover:opacity-80 w-fit`}
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/profile/${uploaderId}`);
                }}
              >
                <span className={`${isMobile ? 'text-[10px]' : 'text-sm'} text-muted-foreground`}>
                  {isCurrentUser ? 'You' : `${uploaderProfile?.first_name} ${uploaderProfile?.last_name}`}
                </span>
                {uploaderProfile?.is_verified && <VerifiedBadge isVerified={uploaderProfile?.is_verified} className={`${isMobile ? 'h-2.5 w-2.5' : 'h-3 w-3'}`} />}
              </div>
            </UserHoverCard>

            <div className={`flex flex-wrap items-center gap-1 ${isMobile ? 'text-[10px]' : 'text-xs'} text-muted-foreground`}>
              <span>{resource.subject}</span>
              <span>•</span>
              <span className="uppercase">
                {resource.file_type?.split('/').pop() || 'FILE'}
              </span>
              <span>•</span>
              <span>{formatFileSize(resource.file_size)}</span>
            </div>
          </div>

          {/* Right: Actions */}
          <div className={`flex-shrink-0 flex flex-col ${isMobile ? 'gap-0.5' : 'gap-1'}`}>
            {!isCurrentUser && uploaderId && (
              <Button
                size="sm"
                variant={isFollowing ? "outline" : "default"}
                onClick={handleFollow}
                disabled={followLoading}
                className={`${isMobile ? 'h-6 text-[10px] px-2' : 'h-7 text-xs'}`}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </Button>
            )}
            
            <div className={`flex items-center ${isMobile ? 'gap-0.5' : 'gap-1'}`}>
              <Button
                size="sm"
                variant="ghost"
                onClick={onPreview}
                className={`${isMobile ? 'h-6 w-6 p-0' : 'h-7 w-7 p-0'}`}
                title="Preview"
              >
                <Eye className={`${isMobile ? 'h-3 w-3' : 'h-3.5 w-3.5'}`} />
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={onShare}
                className={`${isMobile ? 'h-6 w-6 p-0' : 'h-7 w-7 p-0'}`}
                title="Share"
              >
                <Share2 className={`${isMobile ? 'h-3 w-3' : 'h-3.5 w-3.5'}`} />
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={handleSave}
                disabled={saveLoading}
                className={`${isMobile ? 'h-6 w-6 p-0' : 'h-7 w-7 p-0'}`}
                title={isSaved ? "Saved" : "Save"}
              >
                {isSaved ? (
                  <Heart className={`${isMobile ? 'h-3 w-3' : 'h-3.5 w-3.5'} fill-current text-accent`} />
                ) : (
                  <HeartOff className={`${isMobile ? 'h-3 w-3' : 'h-3.5 w-3.5'}`} />
                )}
              </Button>

              <Button
                size="sm"
                onClick={onDownload}
                className={`${isMobile ? 'h-6 text-[10px] px-2' : 'h-7 text-xs px-2'} gap-1`}
                title="Download"
              >
                <Download className={`${isMobile ? 'h-3 w-3' : 'h-3.5 w-3.5'}`} />
                <span>{resource.download_count || 0}</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default ResourceCard;
