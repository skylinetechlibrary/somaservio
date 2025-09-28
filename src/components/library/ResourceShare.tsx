import { useState } from "react";
import { Share2, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import somaLogo from "@/assets/soma-logo-new.png";

// Social media icons (using simple Unicode symbols for now)
const socialPlatforms = [
  {
    name: "WhatsApp",
    icon: "💬",
    url: (text: string, url: string) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
    color: "hover:bg-green-50 hover:text-green-600"
  },
  {
    name: "Facebook",
    icon: "f",
    url: (text: string, url: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    color: "hover:bg-blue-50 hover:text-blue-600"
  },
  {
    name: "Twitter/X",
    icon: "𝕏",
    url: (text: string, url: string) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
    color: "hover:bg-gray-50 hover:text-gray-800"
  },
  {
    name: "Telegram",
    icon: "✈️",
    url: (text: string, url: string) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
    color: "hover:bg-blue-50 hover:text-blue-500"
  },
  {
    name: "LinkedIn",
    icon: "in",
    url: (text: string, url: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    color: "hover:bg-blue-50 hover:text-blue-700"
  },
  {
    name: "Email",
    icon: "✉️",
    url: (text: string, url: string) => `mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(`Check out this educational resource: ${url}`)}`,
    color: "hover:bg-gray-50 hover:text-gray-600"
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
  const resourceUrl = generateResourceLink();

  const handleSocialShare = (platform: typeof socialPlatforms[0]) => {
    const url = platform.url(shareText, resourceUrl);
    window.open(url, '_blank', 'noopener,noreferrer');
    setOpen(false);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(resourceUrl);
      setCopied(true);
      toast({
        title: "Link copied!",
        description: "Resource link has been copied to clipboard.",
      });
      
      // Reset copied state after 2 seconds
      setTimeout(() => setCopied(false), 2000);
      
      // Close popover after a short delay
      setTimeout(() => setOpen(false), 1000);
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Failed to copy link to clipboard.",
        variant: "destructive",
      });
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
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
            <img src={somaLogo} alt="SOMA" className="w-10 h-10 bg-white rounded-full border border-muted shadow-sm" />
            <div className="flex-1 min-w-0">
              <h4 className="font-medium text-sm mb-1">Share Resource</h4>
              <p className="text-xs text-muted-foreground truncate">{resource.title}</p>
            </div>
          </div>
          
          <div className={`grid ${isMobile ? 'grid-cols-2' : 'grid-cols-3'} gap-2`}>
            {socialPlatforms.map((platform) => (
              <Button
                key={platform.name}
                variant="ghost"
                size="sm"
                className={`flex flex-col items-center gap-1 ${isMobile ? 'h-14' : 'h-16'} ${platform.color} transition-colors`}
                onClick={() => handleSocialShare(platform)}
              >
                <span className={isMobile ? 'text-base' : 'text-lg'}>{platform.icon}</span>
                <span className={`${isMobile ? 'text-xs' : 'text-xs'} text-center leading-tight`}>
                  {platform.name}
                </span>
              </Button>
            ))}
          </div>
          
          <div className="border-t pt-3">
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-center"
              onClick={handleCopyLink}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 mr-2 text-green-600" />
                  <span className="text-green-600">Copied!</span>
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