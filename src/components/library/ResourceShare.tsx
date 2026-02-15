import { useState } from "react";
import { Share2, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import somaLogo from "@/assets/soma-logo-new.png";

const socialPlatforms = [
  {
    name: "WhatsApp",
    icon: "💬",
    url: (text: string, url: string) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
    color: "hover:bg-emerald-500/10 hover:text-emerald-500"
  },
  {
    name: "Facebook",
    icon: "f",
    url: (_: string, url: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    color: "hover:bg-blue-500/10 hover:text-blue-500"
  },
  {
    name: "Twitter/X",
    icon: "𝕏",
    url: (text: string, url: string) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
    color: "hover:bg-foreground/10 hover:text-foreground"
  },
  {
    name: "Telegram",
    icon: "✈️",
    url: (text: string, url: string) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
    color: "hover:bg-blue-400/10 hover:text-blue-400"
  },
  {
    name: "LinkedIn",
    icon: "in",
    url: (_: string, url: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    color: "hover:bg-blue-600/10 hover:text-blue-600"
  },
  {
    name: "Gmail",
    icon: "✉️",
    url: (text: string, url: string) => `https://mail.google.com/mail/?view=cm&su=${encodeURIComponent(text)}&body=${encodeURIComponent(`Download educational resources on SOMA: ${url}`)}`,
    color: "hover:bg-red-400/10 hover:text-red-400"
  },
  {
    name: "Yahoo",
    icon: "Y!",
    url: (text: string, url: string) => `https://compose.mail.yahoo.com/?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(`Download educational resources on SOMA: ${url}`)}`,
    color: "hover:bg-purple-500/10 hover:text-purple-500"
  },
  {
    name: "Email",
    icon: "📧",
    url: (text: string, url: string) => `mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(`Download educational resources on SOMA: ${url}`)}`,
    color: "hover:bg-muted hover:text-foreground"
  }
];

interface Resource {
  id: string;
  title: string;
  class_level: string;
  resource_type: string;
  subject: string;
  term: string;
}

interface ResourceShareProps {
  resource: Resource;
}

const ResourceShare = ({ resource }: ResourceShareProps) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const generateResourceLink = () => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/library?class=${resource.class_level}&type=${resource.resource_type}&subject=${encodeURIComponent(resource.subject)}&term=${resource.term}&resource=${resource.id}`;
  };

  const shareText = `Check out this educational resource: ${resource.title}`;
  const shareDescription = "Download educational resources on SOMA";
  const resourceUrl = generateResourceLink();

  const handleShare = async () => {
    // Try native share API first on mobile
    if (navigator.share && isMobile) {
      try {
        await navigator.share({
          title: resource.title,
          text: shareDescription,
          url: resourceUrl,
        });
        return;
      } catch {
        // User cancelled or not supported, fall through to popover
      }
    }
    setOpen(true);
  };

  const handleSocialShare = (platform: typeof socialPlatforms[0]) => {
    const url = platform.url(shareText, resourceUrl);
    window.open(url, '_blank', 'noopener,noreferrer');
    setOpen(false);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(resourceUrl);
      setCopied(true);
      toast({ title: "Link copied!", description: "Resource link has been copied to clipboard." });
      setTimeout(() => setCopied(false), 2000);
      setTimeout(() => setOpen(false), 1000);
    } catch {
      toast({ title: "Copy failed", description: "Failed to copy link.", variant: "destructive" });
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" onClick={handleShare}>
          <Share2 className="h-4 w-4 mr-2" />
          Share
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className={`${isMobile ? 'w-72' : 'w-80'} p-4 animate-in fade-in-0 zoom-in-95 slide-in-from-top-2`}
        align="center"
        sideOffset={8}
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <img src={somaLogo} alt="SOMA" className="w-10 h-10 bg-card rounded-full border border-border shadow-sm" />
            <div className="flex-1 min-w-0">
              <h4 className="font-medium text-sm mb-1">Share Resource</h4>
              <p className="text-xs text-muted-foreground truncate">{resource.title}</p>
            </div>
          </div>

          <div className={`grid ${isMobile ? 'grid-cols-2' : 'grid-cols-4'} gap-2`}>
            {socialPlatforms.map((platform) => (
              <Button
                key={platform.name}
                variant="ghost"
                size="sm"
                className={`flex flex-col items-center gap-1 ${isMobile ? 'h-14' : 'h-16'} ${platform.color} transition-colors`}
                onClick={() => handleSocialShare(platform)}
              >
                <span className={isMobile ? 'text-base' : 'text-lg'}>{platform.icon}</span>
                <span className="text-[10px] text-center leading-tight">{platform.name}</span>
              </Button>
            ))}
          </div>

          <div className="border-t border-border pt-3">
            <Button variant="outline" size="sm" className="w-full justify-center" onClick={handleCopyLink}>
              {copied ? (
                <>
                  <Check className="h-4 w-4 mr-2 text-emerald-500" />
                  <span className="text-emerald-500">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Link
                </>
              )}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default ResourceShare;
