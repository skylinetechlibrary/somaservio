import { useCallback, useEffect, useRef, useState } from "react";

/**
 * useFormDraft
 * --------------------------------------------------------------
 * Keeps unsaved form state recoverable across reloads, tab restores and
 * component remounts.
 *
 * - Drafts are stored under `soma_draft:<key>` with a timestamp.
 * - Sensitive fields (passwords, tokens, files) are stripped before writing.
 * - `clear()` must be called after a successful submit.
 *
 * Usage:
 *   const draft = useFormDraft("resource-upload", formData, { enabled: open });
 *   ...
 *   {draft.hasDraft && <DraftRecoveryBar onRestore={() => setFormData(draft.restore()!)} onDiscard={draft.discard} />}
 */

const PREFIX = "soma_draft:";
const SENSITIVE = /password|passwd|secret|token|otp|pin|cvv|card|credential/i;

type Storage = "local" | "session";

export interface FormDraftOptions {
  /** Only track while true (e.g. dialog open). Default true. */
  enabled?: boolean;
  /** Drafts older than this are ignored. Default 24h. */
  maxAgeMs?: number;
  /** Where to keep the draft. Sensitive-ish forms should use "session". */
  storage?: Storage;
  /** Debounce for writes. Default 400ms. */
  debounceMs?: number;
  /** Skip saving when the value is considered empty. */
  isEmpty?: (value: any) => boolean;
}

const store = (kind: Storage) => {
  try {
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
};

/** Strip passwords, File/Blob values and functions — never persisted. */
export const sanitizeDraft = (value: any): any => {
  if (value == null) return value;
  if (typeof value === "function") return undefined;
  if (typeof File !== "undefined" && value instanceof File) return undefined;
  if (typeof Blob !== "undefined" && value instanceof Blob) return undefined;
  if (Array.isArray(value)) return value.map(sanitizeDraft).filter((v) => v !== undefined);
  if (typeof value === "object") {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE.test(k)) continue;
      const s = sanitizeDraft(v);
      if (s !== undefined) out[k] = s;
    }
    return out;
  }
  return value;
};

const defaultIsEmpty = (value: any): boolean => {
  if (value == null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") return Object.values(value).every(defaultIsEmpty);
  return false;
};

export function useFormDraft<T>(key: string, value: T, options: FormDraftOptions = {}) {
  const {
    enabled = true,
    maxAgeMs = 24 * 60 * 60 * 1000,
    storage = "local",
    debounceMs = 400,
    isEmpty = defaultIsEmpty,
  } = options;

  const storageKey = PREFIX + key;
  const [pendingDraft, setPendingDraft] = useState<T | null>(null);
  const restoredRef = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  // Read any existing draft once per mount.
  useEffect(() => {
    if (!enabled || restoredRef.current) return;
    restoredRef.current = true;
    const s = store(storage);
    if (!s) return;
    try {
      const raw = s.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.savedAt !== "number") return;
      if (Date.now() - parsed.savedAt > maxAgeMs) {
        s.removeItem(storageKey);
        return;
      }
      setPendingDraft(parsed.data as T);
    } catch {
      /* corrupt draft — ignore */
    }
  }, [enabled, maxAgeMs, storage, storageKey]);

  // Persist (debounced) while the form has content.
  useEffect(() => {
    if (!enabled) return;
    const s = store(storage);
    if (!s) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try {
        const clean = sanitizeDraft(value);
        if (isEmpty(clean)) {
          s.removeItem(storageKey);
          return;
        }
        s.setItem(storageKey, JSON.stringify({ savedAt: Date.now(), data: clean }));
      } catch {
        /* quota / private mode — drafts are best-effort */
      }
    }, debounceMs);
    return () => clearTimeout(timer.current);
  }, [enabled, value, storage, storageKey, debounceMs, isEmpty]);

  // Flush immediately when the tab is hidden or closed (mobile app switching).
  useEffect(() => {
    if (!enabled) return;
    const flush = () => {
      const s = store(storage);
      if (!s) return;
      try {
        const clean = sanitizeDraft(value);
        if (isEmpty(clean)) return;
        s.setItem(storageKey, JSON.stringify({ savedAt: Date.now(), data: clean }));
      } catch {
        /* ignore */
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, [enabled, value, storage, storageKey, isEmpty]);

  const clear = useCallback(() => {
    setPendingDraft(null);
    const s = store(storage);
    try {
      s?.removeItem(storageKey);
    } catch {
      /* ignore */
    }
  }, [storage, storageKey]);

  const restore = useCallback(() => {
    const d = pendingDraft;
    setPendingDraft(null);
    return d;
  }, [pendingDraft]);

  return {
    /** A recoverable draft was found for this form. */
    hasDraft: pendingDraft !== null,
    draft: pendingDraft,
    /** Returns the draft and dismisses the prompt (does not clear storage). */
    restore,
    /** Dismiss + delete the stored draft. */
    discard: clear,
    /** Call after a successful submit. */
    clear,
  };
}

export default useFormDraft;

/**
 * useFieldsDraft
 * --------------------------------------------------------------
 * Convenience wrapper for forms built from many independent useState
 * fields. Pass a map of field name -> [value, setter]; the hook persists the
 * values and can push a stored draft back through the setters.
 */
export function useFieldsDraft(
  key: string,
  fields: Record<string, [any, (v: any) => void]>,
  options: FormDraftOptions = {},
) {
  const names = Object.keys(fields);
  const snapshot: Record<string, any> = {};
  for (const n of names) snapshot[n] = fields[n][0];

  // Stable-ish value: JSON identity keeps the effect from firing every render.
  const serialized = JSON.stringify(sanitizeDraft(snapshot));
  const stable = useRef<Record<string, any>>(snapshot);
  const lastSerialized = useRef(serialized);
  if (lastSerialized.current !== serialized) {
    lastSerialized.current = serialized;
    stable.current = snapshot;
  }

  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;

  const draft = useFormDraft(key, stable.current, options);

  const restoreInto = useCallback(() => {
    const data = draft.restore();
    if (!data) return;
    for (const [name, value] of Object.entries(data as Record<string, any>)) {
      const entry = fieldsRef.current[name];
      if (entry) entry[1](value);
    }
  }, [draft]);

  return { ...draft, restoreInto };
}
