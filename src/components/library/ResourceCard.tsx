import { Eye, Forward as Share2, Heart, FileText, FileSpreadsheet, FileImage, File, Presentation, Link2, Paperclip, MoreHorizontal, Download, ShoppingCart, Bookmark, Flag } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useState, useEffect, useMemo, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { usePresence } from "@/hooks/usePresence";
import { useIsMobile } from "@/hooks/use-mobile";
import PdfThumbnail from "@/components/library/PdfThumbnail";
import { useR2Url } from "@/hooks/useR2Url";
import DownloadButton from "@/components/library/DownloadButton";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import ReportResourceDialog from "@/components/library/ReportResourceDialog";
import { portalResourceMenu, type PortalResourceTab } from "@/lib/portal-resource-menu";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";
import somaLogo from "@/assets/soma-logo-new.png";
import { LockedDownload, ResourcePriceTag } from "@/components/library/ResourcePriceTag";
import { canDownloadResource } from "@/lib/resource-pricing";
import { bumpSaveCount, useResourceSaveCount } from "@/lib/resource-save-counts";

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
    share_count?: number;

    thumbnail_path?: string;
    created_at: string;
    uploader_id?: string;
    uploaded_by_user_id?: string;
    source_type?: string | null;
    source_name?: string | null;
    is_free?: boolean | null;
    price?: number | null;
  };
  uploaderProfile?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
    is_verified?: boolean;
  };
  currentUserId?: string;
  relatedResources?: { id: string; title: string }[];
  attachmentCount?: number;
  onOpenRelated?: (id: string) => void;
  onPreview: () => void;
  /** Resolve `true` after a successful download so the card can bump its count. */
  onDownload: () => void | Promise<boolean | void>;
  /** Bucket holding the file (school resources live outside the Library bucket). */
  fileBucket?: "library-resources" | "school-resources";
  /** Likes, views and shares are Library records; hide them for other content. */
  libraryEngagement?: boolean;
  /** Extra action shown beside download (e.g. a bookmark). */
  extraAction?: ReactNode;
  /**
   * Teacher portal layout: list-style details (uploader | date, class • subject • type,
   * optional reason) with a three-dot menu instead of the engagement row.
   */
  portal?: { tab: PortalResourceTab; meta: Array<string | null | undefined>; reason?: string | null };
  /** Portal only: let the page own the bookmark state (e.g. a shared saved list). */
  saveControl?: { saved: boolean; onToggle: () => void | Promise<void> };
}

const portalDate = (v: string) =>
  new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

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
  relatedResources = [],
  attachmentCount = 0,
  onOpenRelated,
  onPreview,
  onDownload,
  fileBucket = "library-resources",
  libraryEngagement = true,
  extraAction,
  portal,
  saveControl,
}: ResourceCardProps) => {
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(resource.like_count || 0);
  const [likeLoading, setLikeLoading] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareCount, setShareCount] = useState(resource.share_count || 0);

  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [viewCount, setViewCount] = useState(resource.preview_count || 0);
  const [downloadCount, setDownloadCount] = useState(resource.download_count || 0);
  const [downloading, setDownloading] = useState(false);
  const [saveCount, setSaveCount] = useResourceSaveCount(resource.id, !!portal && libraryEngagement);
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const uploaderId = resource.uploader_id || resource.uploaded_by_user_id;
  const { isOnline } = usePresence(uploaderId || null);
  const uploaderName = uploaderProfile ?
  `${uploaderProfile.first_name} ${uploaderProfile.last_name}` :
  "Unknown";

  const { Icon: FileIcon, color: iconColor } = getFileIcon(resource.file_type);
  const fileExt = getFileExtension(resource.file_type, resource.file_path);
  const thumbnailUrl = useR2Url("thumbnails", resource.thumbnail_path || null);
  const isPdf = (resource.file_type || '').toLowerCase().includes('pdf') || /\.pdf$/i.test(resource.file_path || '');
  const pdfUrl = useR2Url(fileBucket, isPdf ? (resource.file_path || null) : null);

  // Refetched rows carry fresher server totals — adopt them.
  useEffect(() => { setLikeCount(resource.like_count || 0); }, [resource.like_count]);
  useEffect(() => { setViewCount(resource.preview_count || 0); }, [resource.preview_count]);
  useEffect(() => { setDownloadCount(resource.download_count || 0); }, [resource.download_count]);
  useEffect(() => { setShareCount(resource.share_count || 0); }, [resource.share_count]);

  useEffect(() => {
    if (currentUserId && libraryEngagement) {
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
    if (!libraryEngagement) {
      onPreview();
      // Portal school files count views through the school stat RPC (public files only).
      if (portal && fileBucket === "school-resources") {
        try {
          const { data } = await (supabase as any).rpc('increment_school_resource_stat', { _resource_id: resource.id, _stat: 'preview' });
          if (typeof data === "number" && data > 0) setViewCount(data);
        } catch {}
      }
      return;
    }
    setViewCount((n) => n + 1);
    try {
      await supabase.rpc('increment_preview_count' as any, { resource_uuid: resource.id });
    } catch {
      setViewCount((n) => Math.max(0, n - 1));
    }
    onPreview();
  };

  const handleDownloadClick = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const ok = await onDownload();
      if (ok === true) setDownloadCount((n) => n + 1);
    } finally {
      setDownloading(false);
    }
  };

  const handleProfileClick = () => {
    if (uploaderId) navigate(`/profile/${uploaderId}`);
  };

  const generateShareLink = () => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/library?resource=${resource.id}`;
  };

  const socialPlatforms = [
  { name: "WhatsApp", icon: "💬", url: (t: string, u: string) => `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`)}`, color: "hover:bg-emerald-500/10 hover:text-emerald-500" },
  { name: "Facebook", icon: "f", url: (_: string, u: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`, color: "hover:bg-blue-500/10 hover:text-blue-500" },
  { name: "Twitter/X", icon: "𝕏", url: (t: string, u: string) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}`, color: "hover:bg-foreground/10 hover:text-foreground" },
  { name: "Telegram", icon: "✈️", url: (t: string, u: string) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`, color: "hover:bg-blue-400/10 hover:text-blue-400" },
  { name: "LinkedIn", icon: "in", url: (_: string, u: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`, color: "hover:bg-blue-600/10 hover:text-blue-600" },
  { name: "Email", icon: "📧", url: (t: string, u: string) => `mailto:?subject=${encodeURIComponent(t)}&body=${encodeURIComponent(`Download educational resources on SOMA: ${u}`)}`, color: "hover:bg-muted hover:text-foreground" }];


  /** Optimistic share counter — persisted through the share RPC. */
  const registerShare = async () => {
    setShareCount((prev) => prev + 1);
    try {
      await supabase.rpc('increment_resource_share' as any, { resource_uuid: resource.id });
    } catch {
      setShareCount((prev) => Math.max(0, prev - 1));
    }
  };

  const handleShare = async () => {
    const shareUrl = generateShareLink();
    if (navigator.share && isMobile) {
      try {
        await navigator.share({ title: resource.title, text: "Download educational resources on SOMA", url: shareUrl });
        void registerShare();
        return;
      } catch {}
    }
    setShareOpen(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(generateShareLink());
      setCopied(true);
      void registerShare();
      toast({ title: "Link copied!" });
      setTimeout(() => setCopied(false), 2000);
      setTimeout(() => setShareOpen(false), 1000);
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  const shareContent = (
            <PopoverContent className="w-72 p-3" align="center" sideOffset={8}>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <img src={somaLogo} alt="SOMA" className="w-8 h-8 rounded-full border border-border" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium">Share Resource</p>
                    <p className="text-[11px] text-muted-foreground truncate">{resource.title}</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {socialPlatforms.map((p) =>
                  <Button key={p.name} variant="ghost" size="sm"
                  className={`flex flex-col items-center gap-0.5 h-12 text-[10px] ${p.color}`}
                  onClick={() => {window.open(p.url(`Check out: ${resource.title}`, generateShareLink()), '_blank');registerShare();setShareOpen(false);}}>
                      <span className="text-sm">{p.icon}</span>
                      <span>{p.name}</span>
                    </Button>
                  )}
                </div>
                <Button variant="outline" size="sm" className="w-full" onClick={handleCopyLink}>
                  {copied ? <><Check className="h-3.5 w-3.5 mr-1.5 text-emerald-500" /><span className="text-emerald-500">Copied!</span></> : <><Copy className="h-3.5 w-3.5 mr-1.5" />Copy Link</>}
                </Button>
              </div>
            </PopoverContent>
  );

  const thumbnail = (
    <div className="p-2.5 pb-0 bg-slate-700">
      <div
        className="relative w-full h-28 rounded-xl overflow-hidden cursor-pointer bg-white border border-border/30 shadow-sm"
        onClick={handlePreviewClick}>
        <ResourcePriceTag resource={resource} />
        {thumbnailUrl ?
        <img src={thumbnailUrl} alt={resource.title} className="w-full h-full object-cover object-top" loading="lazy" /> :
        pdfUrl ?
        <div className="w-full h-full overflow-hidden">
            <PdfThumbnail url={pdfUrl} className="w-full" />
          </div> :
        <div className="flex flex-col items-center justify-center h-full gap-2 bg-muted/30">
            <FileIcon className={`h-14 w-14 ${iconColor}`} />
            <span className={`text-xs font-semibold ${iconColor}`}>{fileExt}</span>
          </div>
        }
      </div>
    </div>
  );

  if (portal) {
    const menu = portalResourceMenu(portal.tab, resource, currentUserId, libraryEngagement);
    const meta = portal.meta.map((m) => (m || "").replace(/_/g, " ").trim()).filter(Boolean);

    const isSaved = saveControl ? saveControl.saved : !!saved;
    const loadSaved = async () => {
      if (saveControl || !menu.canSave || !currentUserId || saved !== null) return;
      const { data } = await supabase.from("saved_resources").select("id")
        .eq("user_id", currentUserId).eq("resource_id", resource.id).maybeSingle();
      setSaved(!!data);
    };
    const toggleSave = async () => {
      if (!currentUserId) { toast({ title: "Login Required", description: "Please login to save resources.", variant: "destructive" }); return; }
      const was = isSaved;
      const delta = was ? -1 : 1;
      setSaveCount((n) => Math.max(0, n + delta));
      if (saveControl) {
        try {
          await saveControl.onToggle();
          bumpSaveCount(resource.id, delta);
        } catch {
          setSaveCount((n) => Math.max(0, n - delta));
        }
        return;
      }
      setSaved(!was);
      const { error } = was
        ? await supabase.from("saved_resources").delete().eq("user_id", currentUserId).eq("resource_id", resource.id)
        : await supabase.from("saved_resources").insert({ user_id: currentUserId, resource_id: resource.id });
      if (error && error.code !== "23505") {
        setSaved(was);
        setSaveCount((n) => Math.max(0, n - delta));
        toast({ title: "Could not update saved resources", variant: "destructive" });
        return;
      }
      if (error) setSaveCount((n) => Math.max(0, n - delta)); // already saved elsewhere
      else bumpSaveCount(resource.id, delta);
      toast({ title: was ? "Removed from saved" : "Resource saved" });
    };
    const buy = () =>
      toast({ title: "Buying is not available yet", description: "Payments are coming soon. You can still read this resource in SOMA KONNECT." });

    const toolBtn = "flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md py-1 text-xs tabular-nums text-slate-300 transition-colors";
    const divider = <span className="h-4 w-px shrink-0 bg-slate-500/60" aria-hidden />;

    return (
      <div className="rounded-2xl overflow-hidden bg-card border border-border/50 shadow-md w-full">
        {thumbnail}
        <div className="p-2.5 pt-2 bg-slate-700">
          <div className="flex items-start gap-2.5">
            <div className="relative cursor-pointer flex-shrink-0" onClick={handleProfileClick}>
              <Avatar className="h-9 w-9">
                <AvatarImage src={uploaderProfile?.avatar_url || ''} />
                <AvatarFallback className="text-xs bg-primary/10 text-primary">
                  {uploaderProfile ? `${uploaderProfile.first_name[0] || ''}${uploaderProfile.last_name[0] || ''}` || '?' : '?'}
                </AvatarFallback>
              </Avatar>
              {isOnline && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-slate-700 bg-emerald-500" />}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-sm leading-tight line-clamp-2 text-border cursor-pointer" onClick={handlePreviewClick}>
                {resource.title}
              </h3>
              <p className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-slate-400">
                <span className="truncate cursor-pointer hover:underline" onClick={handleProfileClick}>
                  {currentUserId && currentUserId === uploaderId ? 'You' : uploaderName}
                </span>
                {uploaderProfile?.is_verified && <VerifiedBadge isVerified className="h-3 w-3 shrink-0" />}
                <span className="h-3 w-px shrink-0 bg-slate-500" aria-hidden />
                <span className="shrink-0">{portalDate(resource.created_at)}</span>
              </p>
              {meta.length > 0 && (
                <p className="mt-0.5 truncate text-xs capitalize text-slate-400">{meta.join(" • ")}</p>
              )}
              {portal.reason && <p className="mt-0.5 truncate text-[11px] font-medium text-secondary">{portal.reason}</p>}
            </div>
          </div>
          <div className="mt-1.5 flex items-center gap-1 border-t border-border/30 pt-1.5" role="toolbar" aria-label={`Actions for ${resource.title}`}>
            {menu.like === "toggle" ? (
              <button
                type="button"
                onClick={() => void handleLike()}
                disabled={likeLoading}
                aria-pressed={isLiked}
                aria-label={`${isLiked ? "Unlike" : "Like"} (${likeCount})`}
                className={`${toolBtn} hover:bg-slate-600 hover:text-slate-100`}
              >
                <Heart className={`h-4 w-4 shrink-0 ${isLiked ? 'fill-destructive text-destructive' : ''}`} />
                <span className={isLiked ? 'font-medium text-destructive' : ''}>{likeCount}</span>
              </button>
            ) : (
              <span className={toolBtn} aria-label={`${likeCount} ${likeCount === 1 ? "like" : "likes"}`}>
                <Heart className="h-4 w-4 shrink-0" />
                <span>{likeCount}</span>
              </span>
            )}
            {divider}
            <button
              type="button"
              onClick={() => void handlePreviewClick()}
              aria-label={`View (${viewCount} ${viewCount === 1 ? "view" : "views"})`}
              className={`${toolBtn} hover:bg-slate-600 hover:text-slate-100`}
            >
              <Eye className="h-4 w-4 shrink-0" />
              <span>{viewCount}</span>
            </button>
            {divider}
            {menu.download === "download" ? (
              <button
                type="button"
                onClick={() => void handleDownloadClick()}
                disabled={downloading}
                aria-label={`Download (${downloadCount})`}
                className={`${toolBtn} hover:bg-slate-600 hover:text-slate-100 disabled:opacity-60`}
              >
                <Download className={`h-4 w-4 shrink-0 ${downloading ? 'animate-pulse' : ''}`} />
                <span>{downloadCount}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={buy}
                aria-label="Buy resource"
                className={`${toolBtn} font-medium text-accent hover:bg-slate-600`}
              >
                <ShoppingCart className="h-4 w-4 shrink-0" />
                <span>Buy</span>
              </button>
            )}
            {divider}
            <Popover open={shareOpen} onOpenChange={setShareOpen}>
              <PopoverAnchor asChild>
                <div className="shrink-0">
                  <DropdownMenu onOpenChange={(o) => o && void loadSaved()}>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label={`More options for ${resource.title}`}
                        className="flex h-7 w-10 items-center justify-center rounded-full border border-slate-500/60 text-slate-300 transition-colors hover:bg-slate-600 hover:text-slate-100"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52" onCloseAutoFocus={(e) => e.preventDefault()}>
                      {menu.canSave && (
                        <DropdownMenuItem onSelect={(e) => { e.preventDefault(); void toggleSave(); }}>
                          <Bookmark className={`mr-2 h-4 w-4 text-primary ${isSaved ? 'fill-current' : ''}`} />
                          {isSaved ? "Saved" : "Save Resource"}
                          <span className="ml-auto pl-2 text-xs tabular-nums text-muted-foreground" aria-label={`${saveCount} saves`}>{saveCount}</span>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onSelect={() => { setTimeout(() => void handleShare(), 0); }}>
                        <Share2 className="mr-2 h-4 w-4 text-secondary" /> Share
                      </DropdownMenuItem>
                      {menu.showReport && (
                        <DropdownMenuItem onSelect={() => setReportOpen(true)} className="text-destructive focus:text-destructive">
                          <Flag className="mr-2 h-4 w-4" /> Report
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </PopoverAnchor>
              {shareContent}
            </Popover>
          </div>
        </div>
        {menu.showReport && (
          <ReportResourceDialog
            resource={{ id: resource.id, title: resource.title, uploader_id: uploaderId }}
            open={reportOpen}
            onClose={() => setReportOpen(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden bg-card border border-border/50 shadow-md w-full">
      {thumbnail}

      {/* BOTTOM: Info Panel */}
      <div className="p-2.5 pt-2 space-y-1.5 bg-slate-700">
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
            <h3 className="font-semibold text-sm leading-tight line-clamp-1 text-border">
              {resource.title}
            </h3>
            <div className="flex items-center gap-1 mt-0.5 flex-wrap">
              {isOnline &&
              <span className="h-2 w-2 rounded-full bg-emerald-500 flex-shrink-0" />
              }
              <span
                className="text-xs truncate cursor-pointer hover:underline text-slate-400"
                onClick={handleProfileClick}>
                {currentUserId === uploaderId ? 'You' : uploaderName}
              </span>
              {uploaderProfile?.is_verified && <VerifiedBadge isVerified className="h-3 w-3" />}
              <span className="text-[11px] text-slate-400">
                {formatFileSize(resource.file_size)} · {fileExt}
              </span>
            </div>
            {/* Source attribution now lives in the preview, not on the card. */}
            {(attachmentCount > 0 || relatedResources.length > 0) && (
              <div className="mt-1 flex flex-wrap items-center gap-1">

                {attachmentCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    <Paperclip className="h-2.5 w-2.5" /> {attachmentCount}
                  </span>
                )}
                {relatedResources.length > 0 && (
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] bg-sky-500/20 text-sky-300 border border-sky-500/30 hover:bg-sky-500/30"
                      >
                        <Link2 className="h-2.5 w-2.5" /> Linked · {relatedResources.length}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-64 p-2" onClick={(e) => e.stopPropagation()}>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground px-1 pb-1">Related resources</p>
                      <div className="flex flex-col">
                        {relatedResources.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => onOpenRelated?.(r.id)}
                            className="text-left px-2 py-1.5 text-xs rounded hover:bg-accent truncate"
                          >
                            {r.title}
                          </button>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Engagement Actions Row — muted, professional; brighten on hover */}
        <div className="flex items-center justify-between pt-1.5 border-t border-border/30 text-slate-400">
          {libraryEngagement ? <>
          <button
            onClick={handleLike}
            disabled={likeLoading}
            className="flex items-center gap-1 text-xs transition-colors hover:text-slate-100">
            <Heart
              className={`h-4 w-4 ${isLiked ? 'fill-red-500 text-red-500' : ''}`} />
            <span className={isLiked ? 'text-red-500 font-medium' : ''}>
              {likeCount || 0}
            </span>
          </button>
          <button
            onClick={handlePreviewClick}
            className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-100 transition-colors">
            <Eye className="h-4 w-4" />
            <span>{viewCount}</span>
          </button>
          <Popover open={shareOpen} onOpenChange={setShareOpen}>
            <PopoverTrigger asChild>
              <button
                onClick={handleShare}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-100 transition-colors">
                <Share2 className="h-4 w-4" />
                <span>{shareCount}</span>
              </button>
            </PopoverTrigger>
            {shareContent}
          </Popover>
          </> : <span className="text-[11px] text-slate-400">{fileExt}</span>}
          {extraAction}
          {canDownloadResource(resource, currentUserId) ?
          <DownloadButton count={downloadCount} onClick={handleDownloadClick} className="text-slate-400 hover:text-slate-100" /> :
          <LockedDownload count={resource.download_count} className="text-slate-400" />
          }
        </div>

      </div>
    </div>);

};

export default ResourceCard;