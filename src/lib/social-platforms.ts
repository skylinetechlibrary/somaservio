/** Detects a social platform from a pasted profile URL. */
export type SocialPlatform =
  | "tiktok" | "youtube" | "facebook" | "instagram" | "twitter" | "linkedin"
  | "whatsapp" | "telegram" | "snapchat" | "pinterest" | "threads" | "github" | "website";

export interface SocialLink {
  id: string;
  url: string;
  platform: SocialPlatform;
}

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  tiktok: "TikTok", youtube: "YouTube", facebook: "Facebook", instagram: "Instagram",
  twitter: "X (Twitter)", linkedin: "LinkedIn", whatsapp: "WhatsApp", telegram: "Telegram",
  snapchat: "Snapchat", pinterest: "Pinterest", threads: "Threads", github: "GitHub", website: "Website",
};

const HOSTS: Array<[SocialPlatform, string[]]> = [
  ["tiktok", ["tiktok.com"]],
  ["youtube", ["youtube.com", "youtu.be"]],
  ["facebook", ["facebook.com", "fb.com", "fb.me", "fb.watch"]],
  ["instagram", ["instagram.com", "instagr.am"]],
  ["twitter", ["twitter.com", "x.com"]],
  ["linkedin", ["linkedin.com", "lnkd.in"]],
  ["whatsapp", ["wa.me", "whatsapp.com"]],
  ["telegram", ["t.me", "telegram.me", "telegram.org"]],
  ["snapchat", ["snapchat.com"]],
  ["pinterest", ["pinterest.com", "pin.it"]],
  ["threads", ["threads.net", "threads.com"]],
  ["github", ["github.com"]],
];

/** Adds https:// when missing and returns a valid http(s) URL, or null. */
export function normalizeSocialUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function detectSocialPlatform(raw: string): SocialPlatform {
  const normalized = normalizeSocialUrl(raw);
  if (!normalized) return "website";
  const host = new URL(normalized).hostname.toLowerCase().replace(/^www\.|^m\.|^mobile\./, "");
  for (const [platform, domains] of HOSTS) {
    if (domains.some((d) => host === d || host.endsWith(`.${d}`))) return platform;
  }
  return "website";
}

/** Profile columns that the public profile already reads, kept in sync. */
export const SOCIAL_PROFILE_COLUMNS = ["youtube", "tiktok", "facebook", "linkedin", "instagram", "twitter", "whatsapp"] as const;
export type SocialProfileColumn = (typeof SOCIAL_PROFILE_COLUMNS)[number];

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function makeSocialLink(url: string, id: string = newId()): SocialLink {
  return { id, url, platform: detectSocialPlatform(url) };
}

/**
 * Reads saved links: the list format when present, otherwise the legacy
 * object/individual-column values, so nothing a user saved before is lost.
 */
export function readSocialLinks(profile: Record<string, any> | null | undefined): SocialLink[] {
  if (!profile) return [];
  const stored = profile.social_links;
  const listed: SocialLink[] = [];
  if (Array.isArray(stored)) {
    for (const item of stored) {
      const n = typeof item?.url === "string" ? normalizeSocialUrl(item.url) : null;
      if (n && !listed.some((l) => l.url === n)) listed.push(makeSocialLink(n, String(item.id || newId())));
    }
  }
  const urls: string[] = listed.map((l) => l.url);
  const push = (value: unknown) => {
    if (typeof value !== "string" || !value.trim()) return;
    const n = normalizeSocialUrl(value);
    if (n && !urls.includes(n)) urls.push(n);
  };
  for (const col of SOCIAL_PROFILE_COLUMNS) {
    const value = profile[col];
    if (col === "whatsapp" && typeof value === "string" && value.trim() && !/^https?:/i.test(value.trim())) {
      const digits = value.replace(/[^0-9]/g, "");
      if (digits) push(`https://wa.me/${digits}`);
      continue;
    }
    push(value);
  }
  if (stored && typeof stored === "object" && !Array.isArray(stored)) Object.values(stored).forEach(push);
  return [...listed, ...urls.slice(listed.length).map((u) => makeSocialLink(u))];
}

/** First link per platform for the existing public-profile columns (null clears). */
export function socialColumnsFromLinks(links: SocialLink[]): Record<SocialProfileColumn, string | null> {
  const out = Object.fromEntries(SOCIAL_PROFILE_COLUMNS.map((c) => [c, null])) as Record<SocialProfileColumn, string | null>;
  for (const link of links) {
    const col = link.platform as SocialProfileColumn;
    if ((SOCIAL_PROFILE_COLUMNS as readonly string[]).includes(col) && !out[col]) out[col] = link.url;
  }
  return out;
}
