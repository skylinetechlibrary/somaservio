import { useState, useEffect } from "react";
import { Download, Eye, Share2, Heart } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import UserHoverCard from "./UserHoverCard";
import { cn } from "@/lib/utils";

interface ResourceCardProps {
  resource: {
    id: string;
    title: string;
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
  const navigate = useNavigate();
  const [isFollowing, setIsFollowing] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);

  const uploaderId = resource.uploader_id || resource.uploaded_by_user_id;
  const isOwnResource = currentUserId === uploaderId;

  useEffect(() => {
    if (currentUserId && uploaderId && !isOwnResource) {
      checkFollowStatus();
      checkSavedStatus();
    }
    if (uploaderId) {
      fetchFollowCounts();
    }
  }, [currentUserId, uploaderId]);

  const checkFollowStatus = async () => {
    if (!currentUserId || !uploaderId) return;
    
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

  const handleFollow = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUserId || !uploaderId) return;

    if (isFollowing) {
      await supabase
        .from("followers")
        .delete()
        .eq("follower_id", currentUserId)
        .eq("following_id", uploaderId);
      setIsFollowing(false);
      setFollowersCount(prev => Math.max(0, prev - 1));
    } else {
      await supabase
        .from("followers")
        .insert({ follower_id: currentUserId, following_id: uploaderId });
      setIsFollowing(true);
      setFollowersCount(prev => prev + 1);
    }
  };

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUserId) return;

    if (isSaved) {
      await supabase
        .from("saved_resources")
        .delete()
        .eq("user_id", currentUserId)
        .eq("resource_id", resource.id);
      setIsSaved(false);
    } else {
      await supabase
        .from("saved_resources")
        .insert({ user_id: currentUserId, resource_id: resource.id });
      setIsSaved(true);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const getFileExtension = (fileType: string) => {
    const typeMap: Record<string, string> = {
      "application/pdf": "PDF",
      "application/msword": "DOC",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
      "application/vnd.ms-powerpoint": "PPT",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation": "PPTX",
    };
    return typeMap[fileType] || fileType.split("/").pop()?.toUpperCase() || "FILE";
  };

  const uploaderName = uploaderProfile
    ? `${uploaderProfile.first_name} ${uploaderProfile.last_name}`
    : "Unknown";

  return (
    <Card className="overflow-hidden hover:shadow-md transition-all duration-200 border-border/50">
      <div className="flex flex-col md:flex-row gap-3 p-3">
        {/* Left: User info + Title */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <UserHoverCard
              userId={uploaderId || ""}
              userName={uploaderName}
              avatarUrl={uploaderProfile?.avatar_url}
              isVerified={uploaderProfile?.is_verified}
              followersCount={followersCount}
              followingCount={followingCount}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (uploaderId) navigate(`/user/${uploaderId}`);
                }}
                className="flex items-center gap-2 hover:opacity-80 transition-opacity"
              >
                <Avatar className="h-8 w-8">
                  <AvatarImage src={uploaderProfile?.avatar_url} />
                  <AvatarFallback className="text-xs">
                    {uploaderName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium text-foreground hover:underline">
                  {isOwnResource ? "You" : uploaderName}
                </span>
              </button>
            </UserHoverCard>

            {!isOwnResource && currentUserId && (
              <Button
                size="sm"
                variant={isFollowing ? "outline" : "secondary"}
                className="h-7 text-xs px-3"
                onClick={handleFollow}
              >
                {isFollowing ? "Following" : "Follow"}
              </Button>
            )}
          </div>

          <h3 className="font-semibold text-foreground line-clamp-2 text-sm md:text-base">
            {resource.title}
          </h3>
        </div>

        {/* Center: File info */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground md:min-w-[120px]">
          <span className="font-medium">
            {getFileExtension(resource.file_type)} • {formatFileSize(resource.file_size)}
          </span>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 flex-wrap md:flex-nowrap">
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              onPreview();
            }}
            className="h-8 gap-1"
          >
            <Eye className="h-4 w-4" />
            <span className="hidden sm:inline">Preview</span>
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              onShare();
            }}
            className="h-8 gap-1"
          >
            <Share2 className="h-4 w-4" />
            <span className="hidden sm:inline">Share</span>
          </Button>

          {currentUserId && (
            <Button
              size="sm"
              variant="ghost"
              onClick={handleSave}
              className={cn("h-8 gap-1", isSaved && "text-red-500")}
            >
              <Heart className={cn("h-4 w-4", isSaved && "fill-current")} />
              <span className="hidden sm:inline">{isSaved ? "Saved" : "Save"}</span>
            </Button>
          )}

          <Button
            size="sm"
            variant="secondary"
            onClick={(e) => {
              e.stopPropagation();
              onDownload();
            }}
            className="h-8 gap-1"
          >
            <Download className="h-4 w-4" />
            <span>{resource.download_count}</span>
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default ResourceCard;
