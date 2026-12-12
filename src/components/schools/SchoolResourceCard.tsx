import { useState } from "react";
import { Eye, Forward as Share2, FileText, FileSpreadsheet, FileImage, File as FileIco, Presentation, Copy, Check } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useR2Url } from "@/hooks/useR2Url";
import PdfThumbnail from "@/components/library/PdfThumbnail";
import DownloadButton from "@/components/library/DownloadButton";
import somaLogo from "@/assets/soma-logo-new.png";

export interface SchoolResourceCardData {
  id: string;
  title: string;
  subject: string | null;
  class_name: string | null;
  resource_type: string;
  paper_category?: string | null;
  file_path: string | null;
  file_type?: string | null;
  file_size: number | null;
  thumbnail_path?: string | null;
  preview_count?: number | null;
  share_count?: number | null;
  download_count?: number | null;
}

interface Props {
  resource: SchoolResourceCardData;
  uploaderName: string;
  uploaderPhoto?: string | null;
  shareUrl: string;
  onPreview: () => void;
  onDownload: () => Promise<void> | void;
  onShared: () => void;
}

const getFileIcon = (fileType?: string | null, path?: string | null) => {
  const type = `${fileType || ""} ${path || ""}`.toLowerCase();
  if (type.includes("pdf")) return { Icon: FileText, color: "text-red-400" };
  if (type.includes("doc") || type.includes("word")) return { Icon: FileText, color: "text-blue-400" };
  if (type.includes("xls") || type.includes("sheet") || type.includes("csv")) return { Icon: FileSpreadsheet, color: "text-green-400" };
  if (type.includes("ppt") || type.includes("presentation")) return { Icon: Presentation, color: "text-orange-400" };
  if (/(jpg|jpeg|png|gif|webp|image)/.test(type)) return { Icon: FileImage, color: "text-purple-400" };
  return { Icon: FileIco, color: "text-muted-foreground" };
};

const getExt = (fileType?: string | null, path?: string | null) => {
  const ext = path?.split(".").pop()?.toUpperCase();
  if (ext && ext.length <= 5) return ext;
  const t = (fileType || "").toLowerCase();
  if (t.includes("pdf")) return "PDF";
  if (t.includes("word") || t.includes("doc")) return "DOCX";
  return "FILE";
};

const formatFileSize = (bytes: number | null | undefined) => {
  if (!bytes) return "";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const socialPlatforms = [
  { name: "WhatsApp", icon: "💬", url: (t: string, u: string) => `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`)}`, color: "hover:bg-emerald-500/10 hover:text-emerald-500" },
  { name: "Facebook", icon: "f", url: (_: string, u: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`, color: "hover:bg-blue-500/10 hover:text-blue-500" },
  { name: "Twitter/X", icon: "𝕏", url: (t: string, u: string) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}`, color: "hover:bg-foreground/10 hover:text-foreground" },
  { name: "Telegram", icon: "✈️", url: (t: string, u: string) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`, color: "hover:bg-blue-400/10 hover:text-blue-400" },
  { name: "LinkedIn", icon: "in", url: (_: string, u: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`, color: "hover:bg-blue-600/10 hover:text-blue-600" },
  { name: "Email", icon: "📧", url: (t: string, u: string) => `mailto:?subject=${encodeURIComponent(t)}&body=${encodeURIComponent(`Download educational resources on SOMA: ${u}`)}`, color: "hover:bg-muted hover:text-foreground" },
];

const SchoolResourceCard = ({ resource, uploaderName, uploaderPhoto, shareUrl, onPreview, onDownload, onShared }: Props) => {
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const { Icon, color } = getFileIcon(resource.file_type, resource.file_path);
  const ext = getExt(resource.file_type, resource.file_path);
  const isPdf = `${resource.file_type || ""} ${resource.file_path || ""}`.toLowerCase().includes("pdf");
  const thumbnailUrl = useR2Url("thumbnails", resource.thumbnail_path || null);
  const pdfUrl = useR2Url("school-resources", isPdf ? resource.file_path : null);

  const handleShare = async () => {
    if (navigator.share && isMobile) {
      try {
        await navigator.share({ title: resource.title, text: "Download educational resources on SOMA", url: shareUrl });
        onShared();
        return;
      } catch {}
    }
    setShareOpen(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onShared();
      toast({ title: "Link copied!" });
      setTimeout(() => setCopied(false), 2000);
      setTimeout(() => setShareOpen(false), 1000);
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  const initials = uploaderName.replace(/^By\s+/i, "").split(" ").filter(Boolean).map((n) => n[0]).slice(0, 2).join("") || "T";

  return (
    <div className="rounded-2xl overflow-hidden bg-card border border-border/50 shadow-md w-full">
      <div className="p-2.5 pb-0 bg-slate-700">
        <div
          className="relative w-full h-28 rounded-xl overflow-hidden cursor-pointer bg-white border border-border/30 shadow-sm"
          onClick={onPreview}
        >
          {thumbnailUrl ? (
            <img src={thumbnailUrl} alt={resource.title} className="w-full h-full object-cover object-top" loading="lazy" />
          ) : pdfUrl ? (
            <div className="w-full h-full overflow-hidden">
              <PdfThumbnail url={pdfUrl} className="w-full" />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full gap-2 bg-muted/30">
              <Icon className={`h-14 w-14 ${color}`} />
              <span className={`text-xs font-semibold ${color}`}>{ext}</span>
            </div>
          )}
        </div>
      </div>

      <div className="p-2.5 pt-2 space-y-1.5 bg-slate-700">
        <div className="flex items-start gap-2.5">
          <Avatar className="h-9 w-9 flex-shrink-0">
            <AvatarImage src={uploaderPhoto || ""} />
            <AvatarFallback className="text-xs bg-primary/10 text-primary">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-sm leading-tight line-clamp-1 text-border">{resource.title}</h3>
            <div className="flex items-center gap-1 mt-0.5 flex-wrap">
              <span className="text-xs truncate text-slate-300">{uploaderName}</span>
              <span className="text-[11px] text-slate-400">
                {formatFileSize(resource.file_size)}{resource.file_size ? " · " : ""}{ext}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {resource.subject && (
                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">{resource.subject}</span>
              )}
              {resource.class_name && (
                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">{resource.class_name}</span>
              )}
              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
                {(resource.resource_type || "").replace(/_/g, " ")}
              </span>
              {resource.paper_category && (
                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-sky-500/20 text-sky-300 border border-sky-500/30 uppercase">
                  {resource.paper_category}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1.5 border-t border-border/30 text-slate-400">
          <button
            onClick={onPreview}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Eye className="h-4 w-4" />
            <span>{resource.preview_count || 0}</span>
          </button>
          <Popover open={shareOpen} onOpenChange={setShareOpen}>
            <PopoverTrigger asChild>
              <button
                onClick={handleShare}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <Share2 className="h-4 w-4" />
                <span>{resource.share_count || 0}</span>
              </button>
            </PopoverTrigger>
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
                  {socialPlatforms.map((p) => (
                    <Button
                      key={p.name}
                      variant="ghost"
                      size="sm"
                      className={`flex flex-col items-center gap-0.5 h-12 text-[10px] ${p.color}`}
                      onClick={() => {
                        window.open(p.url(`Check out: ${resource.title}`, shareUrl), "_blank");
                        onShared();
                        setShareOpen(false);
                      }}
                    >
                      <span className="text-sm">{p.icon}</span>
                      <span>{p.name}</span>
                    </Button>
                  ))}
                </div>
                <Button variant="outline" size="sm" className="w-full" onClick={handleCopyLink}>
                  {copied ? (
                    <><Check className="h-3.5 w-3.5 mr-1.5 text-emerald-500" /><span className="text-emerald-500">Copied!</span></>
                  ) : (
                    <><Copy className="h-3.5 w-3.5 mr-1.5" />Copy Link</>
                  )}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <DownloadButton count={resource.download_count || 0} onClick={onDownload} />
        </div>
      </div>
    </div>
  );
};

export default SchoolResourceCard;
