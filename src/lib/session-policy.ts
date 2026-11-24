/** Session lifetime rules: 30-day maximum, 7 days of inactivity. */
export const MAX_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
export const IDLE_SESSION_MS = 7 * 24 * 60 * 60 * 1000;

export type SessionMeta = { userId: string; startedAt: number; lastActivity: number };
export type SessionVerdict = "ok" | "max_lifetime" | "inactive";

export function evaluateSession(meta: SessionMeta, now: number): SessionVerdict {
  if (now - meta.startedAt >= MAX_SESSION_MS) return "max_lifetime";
  if (now - meta.lastActivity >= IDLE_SESSION_MS) return "inactive";
  return "ok";
}

export const SESSION_META_KEY = "soma_session_meta";
export const SESSION_EXPIRED_KEY = "soma_session_expired";

export function readMeta(raw: string | null): SessionMeta | null {
  try {
    const m = raw ? JSON.parse(raw) : null;
    if (m && typeof m.userId === "string" && Number.isFinite(m.startedAt) && Number.isFinite(m.lastActivity)) return m;
  } catch {}
  return null;
}

/** Starts tracking for a new user, keeps tracking for the same user. */
export function metaForUser(existing: SessionMeta | null, userId: string, now: number): SessionMeta {
  if (existing && existing.userId === userId) return existing;
  return { userId, startedAt: now, lastActivity: now };
}

export const expiryMessage = (v: SessionVerdict) =>
  v === "inactive"
    ? "You were signed out after 7 days without activity. Please sign in again."
    : v === "max_lifetime"
      ? "For your security, sessions last at most 30 days. Please sign in again."
      : "Your session has expired. Please sign in again.";
