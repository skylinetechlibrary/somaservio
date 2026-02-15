import { Download, Eye, Share2, Heart, FileText, FileSpreadsheet, FileImage, File, Presentation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { usePresence } from "@/hooks/usePresence";

interface ResourceCardProps {
  resource: {
    id: string;
    title: string;
    subject: string;
    file_type: string;
    file_size: number;
    file_path: string;
    download_count: number;
    preview_count?: number;
    like_count?: number;
    thumbnail_path?: string;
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

const getFileIcon = (fileType: string) => {
  const type = (fileType || '').toLowerCase();
  if (type.includes('pdf')) return { Icon: FileText, color: 'text-red-400' };
  if (type.includes('word') || type.includes('doc')) return { Icon: FileText, color: 'text-blue-400' };
  if (type.includes('excel') || type.includes('sheet') || type.includes('xls')) return { Icon: FileSpreadsheet, color: 'text-green-400' };
  if (type.includes('presentation') || type.includes('powerpoint') || type.includes('ppt')) return { Icon: Presentation, color: 'text-orange-400' };
  if (type.includes('image') || type.includes('jpg') || type.includes('png')) return { Icon: FileImage, color: 'text-purple-400' };
  return { Icon: File, color: 'text-gray-400' };
};

const formatFileSize = (bytes: number) => {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const getFileExtension = (fileType: string, filePath?: string) => {
  if (filePath) {
    const ext = filePath.split('.').pop()?.toUpperCase();
    if (ext && ext.length <= 5) return ext;
  }
  const type = (fileType || '').toLowerCase();
  if (type.includes('pdf')) return 'PDF';
  if (type.includes('word') || type.includes('doc')) return 'DOCX';
  if (type.includes('excel') || type.includes('sheet') || type.includes('xls')) return 'XLSX';
  if (type.includes('presentation') || type.includes('powerpoint') || type.includes('ppt')) return 'PPTX';
  if (type.includes('image/jpeg') || type.includes('jpg')) return 'JPG';
  if (type.includes('image/png')) return 'PNG';
  return 'FILE';
};

const ResourceCard = ({
  resource,
  uploaderProfile,
  currentUserId,
  onPreview,
  onShare,
  onDownload,
}: ResourceCardProps) => {
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(resource.like_count || 0);
  const [likeLoading, setLikeLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const uploaderId = resource.uploader_id || resource.uploaded_by_user_id;
  const { isOnline } = usePresence(uploaderId || null);
  const uploaderName = uploaderProfile
    ? `${uploaderProfile.first_name} ${uploaderProfile.last_name}`
    : "Unknown";

  const { Icon: FileIcon, color: iconColor } = getFileIcon(resource.file_type);
  const fileExt = getFileExtension(resource.file_type, resource.file_path);
  const thumbnailUrl = resource.thumbnail_path
    ? supabase.storage.from('thumbnails').getPublicUrl(resource.thumbnail_path).data.publicUrl
    : null;

  useEffect(() => {
    if (currentUserId) {
      checkLikeStatus();
    }
  }, [currentUserId, resource.id]);

  const checkLikeStatus = async () => {
    if (!currentUserId) return;
    const { data } = await supabase
      .from("resource_likes")
      .select("id")
      .eq("user_id", currentUserId)
      .eq("resource_id", resource.id)
      .maybeSingle();
    setIsLiked(!!data);
  };

  const handleLike = async () => {
    if (!currentUserId || likeLoading) {
      if (!currentUserId) {
        toast({ title: "Login Required", description: "Please login to like resources.", variant: "destructive" });
        navigate("/auth");
      }
      return;
    }

    setLikeLoading(true);
    // Optimistic update
    const wasLiked = isLiked;
    setIsLiked(!wasLiked);
    setLikeCount(prev => wasLiked ? Math.max(0, prev - 1) : prev + 1);

    try {
      if (wasLiked) {
        await supabase.from("resource_likes").delete()
          .eq("user_id", currentUserId).eq("resource_id", resource.id);
      } else {
        await supabase.from("resource_likes")
          .insert({ user_id: currentUserId, resource_id: resource.id });
      }
    } catch {
      // Revert on error
      setIsLiked(wasLiked);
      setLikeCount(prev => wasLiked ? prev + 1 : Math.max(0, prev - 1));
    } finally {
      setLikeLoading(false);
    }
  };

  const handlePreviewClick = async () => {
    // Increment preview count optimistically
    try {
      await supabase.rpc('increment_preview_count' as any, { resource_uuid: resource.id });
    } catch {
      // Silently fail - preview still works
    }
    onPreview();
  };

  const handleProfileClick = () => {
    if (uploaderId) {
      navigate(`/profile/${uploaderId}`);
    }
  };

  return (
    <div className="rounded-xl overflow-hidden bg-card border border-border/50 shadow-sm">
      {/* TOP: Thumbnail / File Icon Preview */}
      <div
        className="relative w-full h-40 bg-muted/30 cursor-pointer flex items-center justify-center overflow-hidden"
        onClick={handlePreviewClick}
      >
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={resource.title}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center gap-2">
            <FileIcon className={`h-16 w-16 ${iconColor}`} />
            <span className={`text-xs font-semibold ${iconColor}`}>{fileExt}</span>
          </div>
        )}
      </div>

      {/* BOTTOM: Dark Info Panel */}
      <div className="bg-[hsl(var(--card))] border-t border-border/30 p-3 space-y-2.5">
        {/* File Name & Metadata */}
        <div>
          <h3 className="font-semibold text-foreground text-sm leading-tight line-clamp-2">
            {resource.title}
          </h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {formatFileSize(resource.file_size)} • {fileExt}
          </p>
        </div>

        {/* Uploader Profile */}
        <div
          className="flex items-center gap-2 cursor-pointer"
          onClick={handleProfileClick}
        >
          <div className="relative">
            <Avatar className="h-7 w-7">
              <AvatarImage src={uploaderProfile?.avatar_url || ''} />
              <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                {uploaderProfile ? `${uploaderProfile.first_name[0]}${uploaderProfile.last_name[0]}` : '?'}
              </AvatarFallback>
            </Avatar>
            {isOnline && (
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-card" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="text-xs font-medium text-foreground truncate">
                {currentUserId === uploaderId ? 'You' : uploaderName}
              </span>
              {uploaderProfile?.is_verified && <VerifiedBadge isVerified className="h-3 w-3" />}
            </div>
            <span className="text-[10px] text-primary">View Profile</span>
          </div>
        </div>

        {/* Engagement Actions Row */}
        <div className="flex items-center justify-between pt-1 border-t border-border/30">
          <button
            onClick={handleLike}
            disabled={likeLoading}
            className="flex items-center gap-1 text-xs transition-colors hover:opacity-80"
          >
            <Heart
              className={`h-4 w-4 ${isLiked ? 'fill-red-500 text-red-500' : 'text-muted-foreground'}`}
            />
            <span className={isLiked ? 'text-red-500 font-medium' : 'text-muted-foreground'}>
              {likeCount || 0}
            </span>
          </button>

          <button
            onClick={handlePreviewClick}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Eye className="h-4 w-4" />
            <span>Preview {resource.preview_count || 0}</span>
          </button>

          <button
            onClick={onDownload}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>{resource.download_count || 0}</span>
          </button>

          <button
            onClick={onShare}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ResourceCard;
