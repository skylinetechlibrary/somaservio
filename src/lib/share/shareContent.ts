import { supabase } from "@/integrations/supabase/client";
import { SHARE_REGISTRY } from "./registry";
import { canonicalUrl, sharePreviewUrl } from "./urls";
import type { ShareContentType, ShareMetadata } from "./types";
import { fetchPublicProfile } from "@/lib/public-profiles";

const DEFAULT_IMAGE = canonicalUrl("og-image.png");

const absolute = (image?: string) => {
  if (!image) return undefined;
  if (/^https?:\/\//i.test(image)) return image;
  return canonicalUrl(image.replace(/^\/+/, ""));
};

const truncate = (text: string, max = 200) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/** Build share metadata from a row we already have on the client (no network). */
export function buildShareMetadata(type: ShareContentType, row: any): ShareMetadata {
  const cfg = SHARE_REGISTRY[type];
  const id = String(row?.id ?? "");
  const path = cfg.path(row);
  return {
    type,
    id,
    typeLabel: cfg.label,
    title: cfg.title(row),
    description: truncate(cfg.description(row)),
    subtitle: cfg.subtitle?.(row),
    image: absolute(cfg.image?.(row)) ?? DEFAULT_IMAGE,
    path,
    url: canonicalUrl(path),
    // Jobs link straight to the in-app job page (no HTML preview redirect).
    // External channels use the crawler-facing preview URL so recipients get a
    // rich card with the real title/description/job thumbnail; humans following
    // the link are redirected straight to the in-app job details page.
    previewUrl: sharePreviewUrl(type, id),
  };
}

/** Load share metadata for a content id. Returns null when not visible/deleted. */
export async function resolveShareMetadata(
  type: ShareContentType,
  id: string,
): Promise<ShareMetadata | null> {
  const cfg = SHARE_REGISTRY[type];
  if (type === "profile") {
    const { data, error } = await fetchPublicProfile(id);
    if (error || !data) return null;
    return buildShareMetadata(type, data);
  }
  const { data, error } = await supabase
    .from(cfg.table as any)
    .select(cfg.select)
    .eq(cfg.idColumn ?? "id", id)
    .maybeSingle();
  if (error || !data) return null;
  return buildShareMetadata(type, data);
}

const SHARE_DEBOUNCE_MS = 60 * 60 * 1000;

/** Increment the type's share counter, debounced per browser to curb spam. */
export async function recordShare(meta: ShareMetadata, row?: any): Promise<void> {
  const counter = SHARE_REGISTRY[meta.type].shareCounter?.(row ?? {}, meta.id);
  if (!counter) return;
  const key = `soma:share:${meta.type}:${meta.id}`;
  try {
    const last = Number(localStorage.getItem(key) ?? 0);
    if (Date.now() - last < SHARE_DEBOUNCE_MS) return;
    localStorage.setItem(key, String(Date.now()));
  } catch {
    /* storage unavailable — still record the share */
  }
  try {
    await supabase.rpc(counter.fn as any, counter.args as any);
  } catch {
    /* counters must never break sharing */
  }
}

export interface ExternalChannel {
  key: string;
  label: string;
  href: string;
}

/**
 * External channels use the crawler-facing preview URL so the recipient sees a
 * rich SOMA KONNECT card; the link still lands on the canonical page.
 */
export function externalChannels(meta: ShareMetadata): ExternalChannel[] {
  const enc = encodeURIComponent;
  const link = meta.previewUrl;
  const text = `${meta.title} — ${meta.typeLabel} on SOMA KONNECT`;
  const full = `${text}\n${link}`;
  return [
    { key: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${enc(full)}` },
    { key: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(link)}` },
    { key: "twitter", label: "X / Twitter", href: `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(link)}` },
    { key: "telegram", label: "Telegram", href: `https://t.me/share/url?url=${enc(link)}&text=${enc(text)}` },
    { key: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(link)}` },
    { key: "email", label: "Email", href: `mailto:?subject=${enc(meta.title)}&body=${enc(full)}` },
    { key: "sms", label: "SMS", href: `sms:?body=${enc(full)}` },
  ];
}

/** Native OS share sheet. Returns true when the share sheet handled it. */
export async function nativeShare(meta: ShareMetadata): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.share) return false;
  try {
    await navigator.share({ title: meta.title, text: meta.description, url: meta.previewUrl });
    return true;
  } catch (err) {
    return (err as Error)?.name === "AbortError";
  }
}

export async function copyShareLink(meta: ShareMetadata): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(meta.previewUrl);
    return true;
  } catch {
    return false;
  }
}

/** Send a structured SOMA KONNECT share card to another member via Messages. */
export async function shareToSomaUser(meta: ShareMetadata, recipientId: string): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const senderId = auth?.user?.id;
  if (!senderId) throw new Error("You must be signed in to share");

  const { data: conversationId, error: convError } = await supabase.rpc("get_or_create_conversation", {
    other_user_id: recipientId,
  } as any);
  if (convError) throw convError;

  const payload = {
    kind: "soma_share",
    type: meta.type,
    id: meta.id,
    title: meta.title,
    subtitle: meta.subtitle ?? null,
    description: meta.description,
    image: meta.image ?? null,
    url: meta.url,
    typeLabel: meta.typeLabel,
  };

  const { error } = await supabase.from("messages").insert({
    conversation_id: conversationId as unknown as string,
    sender_id: senderId,
    receiver_id: recipientId,
    message_type: "share",
    content: JSON.stringify(payload),
  } as any);
  if (error) throw error;
}

export function parseShareMessage(content?: string | null): (ShareMetadata & { kind: string }) | null {
  if (!content || !content.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(content);
    if (parsed?.kind !== "soma_share") return null;
    return parsed;
  } catch {
    return null;
  }
}
