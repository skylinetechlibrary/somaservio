import { Download, Eye, Share2, Heart, FileText, FileSpreadsheet, FileImage, File, Presentation } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { usePresence } from "@/hooks/usePresence";
import PdfThumbnail from "@/components/library/PdfThumbnail";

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
  return { Icon: File, color: 'text-muted-foreground' };
};

const formatFileSize = (bytes: number) => {
  if (!bytes || bytes === 0) return "0 B";
  const displayBytes = bytes / 4;
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(displayBytes) / Math.log(k));
  return `${parseFloat((displayBytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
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
  onDownload
}: ResourceCardProps) => {
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(resource.like_count || 0);
  const [likeLoading, setLikeLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const uploaderId = resource.uploader_id || resource.uploaded_by_user_id;
  const { isOnline } = usePresence(uploaderId || null);
  const uploaderName = uploaderProfile ?
  `${uploaderProfile.first_name} ${uploaderProfile.last_name}` :
  "Unknown";

  const { Icon: FileIcon, color: iconColor } = getFileIcon(resource.file_type);
  const fileExt = getFileExtension(resource.file_type, resource.file_path);
  const thumbnailUrl = resource.thumbnail_path ?
  supabase.storage.from('thumbnails').getPublicUrl(resource.thumbnail_path).data.publicUrl :
  null;

  const isPdf = (resource.file_type || '').toLowerCase().includes('pdf');
  const pdfUrl = useMemo(() => {
    if (isPdf && resource.file_path) {
      return supabase.storage.from('library-resources').getPublicUrl(resource.file_path).data.publicUrl;
    }
    return null;
  }, [isPdf, resource.file_path]);

  useEffect(() => {
    if (currentUserId) {
      checkLikeStatus();
    }
  }, [currentUserId, resource.id]);

  const checkLikeStatus = async () => {
    if (!currentUserId) return;
    const { data } = await supabase.
    from("resource_likes").
    select("id").
    eq("user_id", currentUserId).
    eq("resource_id", resource.id).
    maybeSingle();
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
    const wasLiked = isLiked;
    setIsLiked(!wasLiked);
    setLikeCount((prev) => wasLiked ? Math.max(0, prev - 1) : prev + 1);
    try {
      if (wasLiked) {
        await supabase.from("resource_likes").delete().
        eq("user_id", currentUserId).eq("resource_id", resource.id);
      } else {
        await supabase.from("resource_likes").
        insert({ user_id: currentUserId, resource_id: resource.id });
      }
    } catch {
      setIsLiked(wasLiked);
      setLikeCount((prev) => wasLiked ? prev + 1 : Math.max(0, prev - 1));
    } finally {
      setLikeLoading(false);
    }
  };

  const handlePreviewClick = async () => {
    try {
      await supabase.rpc('increment_preview_count' as any, { resource_uuid: resource.id });
    } catch {}
    onPreview();
  };

  const handleProfileClick = () => {
    if (uploaderId) navigate(`/profile/${uploaderId}`);
  };

  return (
    <div className="rounded-2xl overflow-hidden bg-card border border-border/50 shadow-md">
      {/* TOP: Framed document preview */}
      <div className="p-3 pb-0">
        <div
          className="relative w-full h-36 rounded-xl overflow-hidden cursor-pointer bg-white border border-border/30 shadow-sm"
          onClick={handlePreviewClick}>
          {thumbnailUrl ? (
            <img
              src={thumbnailUrl}
              alt={resource.title}
              className="w-full h-full object-cover object-top"
              loading="lazy" />
          ) : pdfUrl ? (
            <div className="w-full h-full overflow-hidden">
              <PdfThumbnail url={pdfUrl} className="w-full" />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full gap-2 bg-muted/30">
              <FileIcon className={`h-14 w-14 ${iconColor}`} />
              <span className={`text-xs font-semibold ${iconColor}`}>{fileExt}</span>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM: Info Panel */}
      <div className="p-3 pt-2.5 space-y-2">
        <div className="flex items-start gap-2.5">
          <div
            className="relative cursor-pointer flex-shrink-0"
            onClick={handleProfileClick}>
            <Avatar className="h-9 w-9">
              <AvatarImage src={uploaderProfile?.avatar_url || ''} />
              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                {uploaderProfile ? `${uploaderProfile.first_name[0]}${uploaderProfile.last_name[0]}` : '?'}
              </AvatarFallback>
            </Avatar>
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-primary text-sm leading-tight line-clamp-1">
              {resource.title}
            </h3>
            <div className="flex items-center gap-1 mt-0.5 flex-wrap">
              {isOnline &&
                <span className="h-2 w-2 rounded-full bg-emerald-500 flex-shrink-0" />
              }
              <span
                className="text-xs text-muted-foreground truncate cursor-pointer hover:underline"
                onClick={handleProfileClick}>
                {currentUserId === uploaderId ? 'You' : uploaderName}
              </span>
              {uploaderProfile?.is_verified && <VerifiedBadge isVerified className="h-3 w-3" />}
              <span className="text-[11px] text-muted-foreground">
                {formatFileSize(resource.file_size)} · {fileExt}
              </span>
            </div>
          </div>
        </div>

        {/* Engagement Actions Row */}
        <div className="flex items-center justify-between pt-1.5 border-t border-border/30">
          <button
            onClick={handleLike}
            disabled={likeLoading}
            className="flex items-center gap-1 text-xs transition-colors hover:opacity-80">
            <Heart
              className={`h-4 w-4 ${isLiked ? 'fill-red-500 text-red-500' : 'text-muted-foreground'}`} />
            <span className={isLiked ? 'text-red-500 font-medium' : 'text-muted-foreground'}>
              {likeCount || 0}
            </span>
          </button>
          <button
            onClick={handlePreviewClick}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
            <Eye className="h-4 w-4" />
            <span>{resource.preview_count || 0}</span>
          </button>
          <button
            onClick={onShare}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
            <Share2 className="h-4 w-4" />
          </button>
          <button
            onClick={onDownload}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
            <Download className="h-4 w-4" />
            <span>{resource.download_count || 0}</span>
          </button>
        </div>
      </div>
    </div>);

};

export default ResourceCard;