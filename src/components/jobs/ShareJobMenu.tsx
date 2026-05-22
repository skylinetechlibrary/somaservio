import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Share2, Link as LinkIcon, MessageCircle, Send, Mail, Twitter, Facebook, Linkedin, Phone } from "lucide-react";
import { toast } from "sonner";

interface Props {
  job: { id: string; job_title: string; profiles?: { school_or_workplace?: string | null } | null };
  className?: string;
}

const buildShare = (job: Props["job"]) => {
  const url = `${window.location.origin}/jobs?job=${job.id}`;
  const text = `${job.job_title}${job.profiles?.school_or_workplace ? ` at ${job.profiles.school_or_workplace}` : ""}`;
  return { url, text, full: `${text}\n${url}` };
};

const ShareJobMenu = ({ job, className }: Props) => {
  const { url, text, full } = buildShare(job);
  const enc = encodeURIComponent;

  const tryNativeShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (navigator.share) {
      try {
        await navigator.share({ title: job.job_title, text, url });
        return true;
      } catch (err) {
        if ((err as Error).name === "AbortError") return true;
      }
    }
    return false;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Copied Successfully");
    } catch {
      toast.error("Could not copy link");
    }
  };

  const links = [
    { label: "WhatsApp", icon: MessageCircle, href: `https://wa.me/?text=${enc(full)}` },
    { label: "Facebook", icon: Facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { label: "Telegram", icon: Send, href: `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}` },
    { label: "X / Twitter", icon: Twitter, href: `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}` },
    { label: "LinkedIn", icon: Linkedin, href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
    { label: "Gmail", icon: Mail, href: `https://mail.google.com/mail/?view=cm&fs=1&su=${enc(job.job_title)}&body=${enc(full)}` },
    { label: "SMS", icon: Phone, href: `sms:?body=${enc(full)}` },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={`h-8 text-xs px-1 ${className ?? ""}`}
          onClick={async (e) => {
            const handled = await tryNativeShare(e);
            if (handled) e.preventDefault();
          }}
        >
          <Share2 className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 z-50 bg-popover">
        {links.map(({ label, icon: Icon, href }) => (
          <DropdownMenuItem
            key={label}
            onClick={(e) => {
              e.stopPropagation();
              window.open(href, "_blank", "noopener,noreferrer");
            }}
          >
            <Icon className="h-4 w-4 mr-2" /> {label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            handleCopy();
          }}
        >
          <LinkIcon className="h-4 w-4 mr-2" /> Copy Link
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default ShareJobMenu;
