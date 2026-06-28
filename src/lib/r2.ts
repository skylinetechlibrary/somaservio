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

async function presign(op: "upload" | "download", bucket: R2Bucket, path: string, expiresIn = 3600) {
  const { data, error } = await supabase.functions.invoke("r2-presign", {
    body: { op, bucket, path, expiresIn },
  });
  if (error) throw error;
  return data as { url?: string; key?: string; exists?: boolean; expiresIn?: number };
}

/** Upload a File/Blob to R2. Returns the stored object path (within the bucket folder). */
export async function uploadToR2(bucket: R2Bucket, path: string, file: File | Blob, contentType?: string): Promise<{ path: string; key: string }> {
  const { url, key } = await presign("upload", bucket, path);
  if (!url || !key) throw new Error("Failed to obtain upload URL");
  const res = await fetch(url, {
    method: "PUT",
    headers: contentType ? { "Content-Type": contentType } : undefined,
    body: file,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`R2 upload failed (${res.status}): ${text}`);
  }
  return { path, key };
}

/**
 * Get a short-lived URL for an object.
 * Falls back to the Supabase public URL if the file hasn't been migrated yet
 * (so previews keep working during the migration window).
 */
export async function getR2Url(bucket: R2Bucket, path: string, expiresIn = 3600): Promise<string> {
  try {
    const res = await presign("download", bucket, path, expiresIn);
    if (res.exists && res.url) return res.url;
  } catch (_) {
    // fall through
  }
  // Legacy fallback — Supabase Storage (works for public buckets).
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

/** Force a Supabase-signed URL fallback for private buckets during migration. */
export async function getR2OrSignedUrl(bucket: R2Bucket, path: string, expiresIn = 3600): Promise<string> {
  try {
    const res = await presign("download", bucket, path, expiresIn);
    if (res.exists && res.url) return res.url;
  } catch (_) { /* fall through */ }
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
  if (error || !data?.signedUrl) throw error ?? new Error("No URL available");
  return data.signedUrl;
}
