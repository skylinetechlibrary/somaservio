import type { PreviewAuthStorage } from './previewAuthStorage';

/**
 * Protects sign-in from a wrong device clock.
 *
 * Supabase returns `expires_at` in *server* time, and the auth client compares
 * it with the *device* clock. On a device whose clock runs ahead (e.g. the date
 * is set a day forward) every new session looks already expired, so the client
 * refreshes it in a tight loop until Supabase rate-limits the refresh and
 * signs the user out — "Login successful", then straight back to /login.
 *
 * When a newly issued token is saved, we re-express its expiry in device time
 * (device now + the token's real lifetime from its `iat`/`exp` claims). Re-saves
 * of the same token keep their earlier value, so the lifetime is never extended.
 * Nothing changes when the clocks agree. No token is ever logged.
 */
export const CLOCK_SKEW_TOLERANCE_SECONDS = 120;

type StoredSession = {
  access_token?: unknown;
  expires_at?: unknown;
  expires_in?: unknown;
  [key: string]: unknown;
};

const parse = (value: string | null | undefined): StoredSession | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? (parsed as StoredSession) : null;
  } catch {
    return null;
  }
};

const decodeJwtTimes = (token: string): { iat: number; exp: number } | null => {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const json = typeof atob === 'function' ? atob(padded) : Buffer.from(padded, 'base64').toString('binary');
    const claims = JSON.parse(json);
    if (typeof claims?.iat !== 'number' || typeof claims?.exp !== 'number' || claims.exp <= claims.iat) return null;
    return { iat: claims.iat, exp: claims.exp };
  } catch {
    return null;
  }
};

export interface SkewAdjustment {
  value: string;
  /** Device clock minus server clock, in seconds, when an adjustment was made. */
  skewSeconds: number | null;
}

/** Pure helper: returns the session JSON to store, re-based on the device clock if needed. */
export function adjustSessionForClockSkew(
  value: string,
  previousValue: string | null | undefined,
  nowMs: number,
): SkewAdjustment {
  const session = parse(value);
  if (!session || typeof session.access_token !== 'string' || typeof session.expires_at !== 'number') {
    return { value, skewSeconds: null };
  }

  // Same token saved again (e.g. user details updated): keep the expiry we chose before.
  const previous = parse(previousValue);
  if (previous && previous.access_token === session.access_token) {
    if (typeof previous.expires_at === 'number' && previous.expires_at !== session.expires_at) {
      return { value: JSON.stringify({ ...session, expires_at: previous.expires_at }), skewSeconds: null };
    }
    return { value, skewSeconds: null };
  }

  const times = decodeJwtTimes(session.access_token);
  if (!times) return { value, skewSeconds: null };

  const deviceNow = Math.floor(nowMs / 1000);
  const skew = deviceNow - times.iat;
  if (Math.abs(skew) <= CLOCK_SKEW_TOLERANCE_SECONDS) return { value, skewSeconds: null };

  const expiresAt = deviceNow + (times.exp - times.iat);
  return { value: JSON.stringify({ ...session, expires_at: expiresAt }), skewSeconds: skew };
}

const readLocal = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** Wraps the auth storage so saved sessions are expressed in device time. */
export function withClockSkewProtection(storage: PreviewAuthStorage, now: () => number = Date.now): PreviewAuthStorage {
  const lastWritten = new Map<string, string>();
  let warned = false;
  return {
    getItem: (key) => storage.getItem(key),
    removeItem: (key) => {
      lastWritten.delete(key);
      return storage.removeItem(key);
    },
    setItem: (key, value) => {
      const { value: next, skewSeconds } = adjustSessionForClockSkew(
        value,
        lastWritten.get(key) ?? readLocal(key),
        now(),
      );
      if (skewSeconds !== null && !warned) {
        warned = true;
        const hours = (skewSeconds / 3600).toFixed(1);
        console.warn(`[auth] This device's clock differs from the server by about ${hours} h; session timing was corrected. Please check the device date and time.`);
      }
      lastWritten.set(key, next);
      return storage.setItem(key, next);
    },
  };
}
