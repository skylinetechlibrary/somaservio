// Frontend Cloudflare R2 helper.
// All access goes through the `r2-presign` edge function which enforces Supabase auth.
//
// Folder layout in R2 mirrors the old Supabase bucket names:
//   somakonnectfiles/<bucket>/<path>
//
// During the migration window, downloads transparently fall back to Supabase Storage
// for files that haven't been copied yet.
import { supabase } from "@/integrations/supabase/client";

export type R2Bucket =
  | "library-resources" | "thumbnails" | "video-thumbnails" | "exam-board-logos"
  | "exam-files" | "exam-thumbnails" | "avatars" | "message-images" | "message-voice"
  | "message-files" | "group-avatars" | "applications-cv" | "applications-cover-letters"
  | "school-logos" | "school-covers" | "school-media" | "school-admin-photos"
  | "provider-logos" | "provider-gallery" | "school-resources"
  | "anthem-covers" | "anthem-audio";

type PresignResult = { url?: string; key?: string; exists?: boolean; expiresIn?: number };

// Throttle presign calls: pages with many cards fired dozens in parallel and
// tripped the edge-function rate limit (429). Limit concurrency, dedupe
// identical in-flight downloads, and back off on 429.
const MAX_CONCURRENT = 4;
let active = 0;
const queue: Array<() => void> = [];
function acquire(): Promise<void> {
  if (active < MAX_CONCURRENT) { active++; return Promise.resolve(); }
  return new Promise((resolve) => queue.push(() => { active++; resolve(); }));
}
function release() {
  active--;
  const next = queue.shift();
  if (next) next();
}
const inflight = new Map<string, Promise<PresignResult>>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isRateLimited(err: any): boolean {
  const status = err?.context?.status ?? err?.status;
  return status === 429 || /429|RATE_LIMIT/i.test(String(err?.message ?? err));
}

async function presignOnce(op: "upload" | "download" | "delete", bucket: R2Bucket, path: string, expiresIn: number): Promise<PresignResult> {
  for (let attempt = 0; ; attempt++) {
    await acquire();
    try {
      const { data, error } = await supabase.functions.invoke("r2-presign", {
        body: { op, bucket, path, expiresIn },
      });
      if (error) throw error;
      return data as PresignResult;
    } catch (err: any) {
      if (isRateLimited(err) && attempt < 4) {
        await sleep(1000 * (attempt + 1) + Math.random() * 400);
        continue;
      }
      throw err;
    } finally {
      release();
    }
  }
}

async function presign(op: "upload" | "download" | "delete", bucket: R2Bucket, path: string, expiresIn = 3600): Promise<PresignResult> {
  // Skip the edge function entirely if the user isn't signed in — the function
  // requires auth and would 401. Public buckets will fall back to Supabase URLs.
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData?.session?.access_token) return { exists: false };

  const run = async (): Promise<PresignResult> => {
    try {
      return await presignOnce(op, bucket, path, expiresIn);
    } catch (err: any) {
      // Stale tokens (401) or persistent rate limiting must not crash the page
      // for downloads; callers fall back to the public proxy URL.
      const msg = String(err?.message ?? err);
      if (op === "download" && (isRateLimited(err) || /401|Unauthorized|non-2xx/i.test(msg))) {
        return {};
      }
      throw err;
    }
  };

  if (op !== "download") return run();
  const k = `${bucket}/${path}`;
  const existing = inflight.get(k);
  if (existing) return existing;
  const p = run().finally(() => inflight.delete(k));
  inflight.set(k, p);
  return p;
}

/** Build the public R2 proxy URL for an object. Works in <img>/<audio>/<video>
 *  src attributes, never expires, and is safe to persist in the database. */
export function r2PublicUrl(bucket: R2Bucket, path: string): string {
  const base = import.meta.env.VITE_SUPABASE_URL as string;
  const cleanPath = String(path).replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
  return `${base}/functions/v1/r2-public/${bucket}/${cleanPath}`;
}

/** Check whether a public R2/Supabase-fallback object exists without following
 * the redirect to the actual object. Use before iframe/PDF rendering so missing
 * files can show an in-app unavailable state instead of surfacing proxy 404s. */
export async function r2PublicExists(bucket: R2Bucket, path: string): Promise<boolean> {
  if (!path) return false;
  try {
    // Send the viewer's session so private files (Library, school resources)
    // are checked with their access, not as a signed-out visitor.
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    const res = await fetch(`${r2PublicUrl(bucket, path)}?check=1`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) return false;
    const body = await res.json().catch(() => null);
    return body?.exists === true;
  } catch (_) {
    return false;
  }
}

/** Upload a File/Blob to R2. Returns the stored object path (within the bucket folder). */
export async function uploadToR2(
  bucket: R2Bucket,
  path: string,
  file: File | Blob,
  contentType?: string,
): Promise<{ path: string; key: string; publicUrl: string }> {
  const { url, key } = await presign("upload", bucket, path);
  if (!url || !key) throw new Error("Failed to obtain upload URL");
  const ct = contentType || (file as File).type || "application/octet-stream";
  const res = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": ct },
    body: file,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`R2 upload failed (${res.status}): ${text}`);
  }
  // Persist a stable R2 proxy URL so downstream <img>/<audio> tags resolve
  // from the actual R2 bucket. Legacy Supabase Storage URLs would 404 here
  // because the file no longer lives in Supabase.
  return { path, key, publicUrl: r2PublicUrl(bucket, path) };
}

// Short-lived in-memory cache so we don't presign the same key on every render.
type CacheEntry = { url: string; expiresAt: number };
const urlCache = new Map<string, CacheEntry>();
const CACHE_BUFFER_SEC = 60;

function cacheKey(bucket: string, path: string) {
  return `${bucket}/${path}`;
}

/**
 * Get a short-lived URL for an object.
 * Falls back to the Supabase public URL if the file hasn't been migrated yet
 * (so previews keep working during the migration window).
 */
export async function getR2Url(bucket: R2Bucket, path: string, expiresIn = 3600): Promise<string> {
  if (!path) return "";
  const ck = cacheKey(bucket, path);
  const cached = urlCache.get(ck);
  if (cached && cached.expiresAt > Date.now()) return cached.url;
  try {
    const res = await presign("download", bucket, path, expiresIn);
    if (res.exists && res.url) {
      urlCache.set(ck, { url: res.url, expiresAt: Date.now() + (expiresIn - CACHE_BUFFER_SEC) * 1000 });
      return res.url;
    }
    // `key` present means the server actually checked and the object is missing.
    // Returning "" avoids hitting the public proxy with a guaranteed 404.
    if (res.exists === false && res.key) return "";
  } catch (_) {
    // fall through
  }
  // Fall back to the public R2 proxy — files live in R2, not Supabase Storage.
  return r2PublicUrl(bucket, path);

}


/** Force a Supabase-signed URL fallback for private buckets during migration. */
export async function getR2OrSignedUrl(bucket: R2Bucket, path: string, expiresIn = 3600): Promise<string> {
  if (!path) return "";
  const ck = cacheKey(bucket, path);
  const cached = urlCache.get(ck);
  if (cached && cached.expiresAt > Date.now()) return cached.url;
  let missing = false;
  try {
    const res = await presign("download", bucket, path, expiresIn);
    if (res.exists && res.url) {
      urlCache.set(ck, { url: res.url, expiresAt: Date.now() + (expiresIn - CACHE_BUFFER_SEC) * 1000 });
      return res.url;
    }
    if (res.exists === false && res.key) missing = true;
  } catch (_) { /* fall through */ }
  // Try Supabase signed URL (legacy/private files); finally fall back to R2 proxy.
  try {
    const { data } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
    if (data?.signedUrl) return data.signedUrl;
  } catch (_) { /* ignore */ }
  if (missing) return "";
  return r2PublicUrl(bucket, path);
}


/**
 * Delete an object from R2 (best-effort) AND from Supabase Storage legacy bucket.
 * Safe to call even if the object only exists in one of the two.
 */
export async function deleteFromR2(bucket: R2Bucket, path: string): Promise<void> {
  if (!path) return;
  urlCache.delete(cacheKey(bucket, path));
  try {
    const { url } = await presign("delete", bucket, path, 60);
    if (url) await fetch(url, { method: "DELETE" }).catch(() => {});
  } catch (_) { /* ignore */ }
  // Also remove from Supabase legacy storage so the file is gone everywhere.
  await supabase.storage.from(bucket).remove([path]).catch(() => {});
}

/**
 * Safely replace an existing R2 object with a new file.
 *
 * Order of operations (transactional, fail-safe):
 *   1. Upload the NEW file first.
 *   2. Run `commit(newRef)` — typically a DB update with the new URL/path.
 *   3. Only after both succeed, delete the OLD object (best effort).
 *
 * Guarantees:
 *   - If the upload fails: DB is untouched, old file remains.
 *   - If `commit` fails: newly uploaded object is rolled back from R2,
 *     old object and DB row remain unchanged.
 *   - If old-object cleanup fails: new ref is kept, error is logged,
 *     orphan can be retried later. "Not found" is treated as success.
 *
 * Use this for EVERY file replacement (avatars, logos, covers, resources,
 * thumbnails, CVs, anthems, gallery images, etc.).
 */
export async function replaceR2Object<T>(opts: {
  bucket: R2Bucket;
  newPath: string;
  file: File | Blob;
  contentType?: string;
  oldPath?: string | null;
  /** Persist the new reference (usually a DB update). Must throw on failure. */
  commit: (uploaded: { path: string; key: string; publicUrl: string }) => Promise<T>;
  /** Append `?v=<ts>` to returned publicUrl so <img>/<audio> bust caches. */
  cacheBust?: boolean;
}): Promise<{ result: T; publicUrl: string }> {
  const { bucket, newPath, file, contentType, oldPath, commit, cacheBust = true } = opts;

  // 1. Upload new file
  const uploaded = await uploadToR2(bucket, newPath, file, contentType);
  const publicUrl = cacheBust ? `${uploaded.publicUrl}?v=${Date.now()}` : uploaded.publicUrl;

  // 2. Commit DB change — roll back R2 on failure
  let result: T;
  try {
    result = await commit({ ...uploaded, publicUrl });
  } catch (err) {
    await deleteFromR2(bucket, newPath).catch(() => {});
    throw err;
  }

  // 3. Best-effort cleanup of the previous object
  if (oldPath && oldPath !== newPath) {
    deleteFromR2(bucket, oldPath).catch((e) =>
      console.warn(`[r2] orphan cleanup failed for ${bucket}/${oldPath}:`, e),
    );
  }

  return { result, publicUrl };
}
