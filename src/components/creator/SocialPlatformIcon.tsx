import { AtSign, Facebook, Ghost, Github, Globe, Instagram, Linkedin, MessageCircle, Pin, Send, Twitter, Youtube } from "lucide-react";
import type { SocialPlatform } from "@/lib/social-platforms";
import { cn } from "@/lib/utils";

const TikTokIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
    <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.59 2.59 0 0 1-2.59-2.59 2.59 2.59 0 0 1 3.36-2.47V9.7a5.73 5.73 0 0 0-.77-.05A5.68 5.68 0 0 0 4.18 15.3 5.68 5.68 0 0 0 9.86 21a5.68 5.68 0 0 0 5.68-5.68V9.01a7.34 7.34 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48z" />
  </svg>
);

const ICONS: Record<SocialPlatform, React.ComponentType<{ className?: string }>> = {
  tiktok: TikTokIcon, youtube: Youtube, facebook: Facebook, instagram: Instagram, twitter: Twitter,
  linkedin: Linkedin, whatsapp: MessageCircle, telegram: Send, snapchat: Ghost, pinterest: Pin,
  threads: AtSign, github: Github, website: Globe,
};

/** Brand-tinted platform icon; tones are page-scoped semantic classes. */
const TONES: Partial<Record<SocialPlatform, string>> = {
  youtube: "text-destructive",
  facebook: "text-primary",
  linkedin: "text-primary",
  whatsapp: "text-accent",
  telegram: "text-secondary",
};

export function SocialPlatformIcon({ platform, className }: { platform: SocialPlatform; className?: string }) {
  const Icon = ICONS[platform] ?? Globe;
  return <Icon className={cn("h-4 w-4", TONES[platform] ?? "text-foreground", className)} />;
}
