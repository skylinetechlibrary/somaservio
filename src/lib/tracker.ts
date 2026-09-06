// Lightweight client-side analytics tracker for SOMA KONNECT Studio.
// Batches events and flushes every 10s or on page visibility change.
import { supabase } from "@/integrations/supabase/client";

export type ContentType = "video" | "resource" | "anthem" | "live";
export type EventType = "view" | "watch_heartbeat" | "complete" | "download" | "share" | "like";

interface QueuedEvent {
  content_type: ContentType;
  content_id: string;
  owner_id?: string | null;
  event_type: EventType;
  seconds?: number;
  position?: number;
  duration_seconds?: number;
  session_id?: string;
  referrer?: string;
  path?: string;
  device?: string;
  os?: string;
  browser?: string;
}

const STORAGE_SID_KEY = "sk_session_id";

function getSessionId() {
  if (typeof window === "undefined") return "ssr";
  let sid = sessionStorage.getItem(STORAGE_SID_KEY);
  if (!sid) {
    sid = crypto.randomUUID();
    sessionStorage.setItem(STORAGE_SID_KEY, sid);
  }
  return sid;
}

function detectDevice(): { device: string; os: string; browser: string } {
  if (typeof navigator === "undefined") return { device: "unknown", os: "unknown", browser: "unknown" };
  const ua = navigator.userAgent;
  const device = /Tablet|iPad/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop";
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad|iOS/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : /Mac OS/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "Other";
  const browser = /Edg\//i.test(ua) ? "Edge" : /Chrome/i.test(ua) ? "Chrome" : /Firefox/i.test(ua) ? "Firefox" : /Safari/i.test(ua) ? "Safari" : "Other";
  return { device, os, browser };
}

const queue: QueuedEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let installed = false;

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flush();
  }, 8000);
}

async function flush() {
  if (!queue.length) return;
  const batch = queue.splice(0, queue.length);
  try {
    await supabase.functions.invoke("track-event", { body: { events: batch } });
  } catch (e) {
    // best effort — drop on failure to avoid storage bloat
    console.warn("[tracker] flush failed", e);
  }
}

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flush();
  });
  window.addEventListener("pagehide", () => { void flush(); });
}

export function trackEvent(ev: Omit<QueuedEvent, "session_id" | "path" | "referrer" | "device" | "os" | "browser">) {
  install();
  const { device, os, browser } = detectDevice();
  queue.push({
    ...ev,
    session_id: getSessionId(),
    path: typeof location !== "undefined" ? location.pathname : undefined,
    referrer: typeof document !== "undefined" ? (document.referrer || undefined) : undefined,
    device,
    os,
    browser,
  });
  if (queue.length >= 10) void flush();
  else scheduleFlush();
}

// Convenience helpers used throughout the app.
export const trackView = (type: ContentType, id: string, ownerId?: string | null) =>
  trackEvent({ content_type: type, content_id: id, owner_id: ownerId, event_type: "view" });

export const trackHeartbeat = (type: ContentType, id: string, ownerId: string | null | undefined, seconds: number, duration?: number) =>
  trackEvent({ content_type: type, content_id: id, owner_id: ownerId, event_type: "watch_heartbeat", seconds, duration_seconds: duration });

export const trackComplete = (type: ContentType, id: string, ownerId: string | null | undefined, seconds: number, duration?: number) =>
  trackEvent({ content_type: type, content_id: id, owner_id: ownerId, event_type: "complete", seconds, duration_seconds: duration });

export const trackDownload = (type: ContentType, id: string, ownerId?: string | null) =>
  trackEvent({ content_type: type, content_id: id, owner_id: ownerId, event_type: "download" });

export const trackShare = (type: ContentType, id: string, ownerId?: string | null) =>
  trackEvent({ content_type: type, content_id: id, owner_id: ownerId, event_type: "share" });
