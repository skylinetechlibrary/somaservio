// @ts-nocheck
// r2-multipart: resumable multipart upload broker.
// Ops: create | sign-parts | list-parts | complete | abort
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import {
  r2Config, r2EnsureCors,
  r2CreateMultipart, presignR2Part, r2Fetch, r2Head, r2CompleteMultipart, r2AbortMultipart, r2ListParts,
} from "../_shared/r2.ts";
import { isSafeObjectPath, authorizeObjectWrite, authorizeUploadSession } from "../_shared/r2-object-access.ts";
import { getSecretKey, getPublishableKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ALLOWED_BUCKETS = new Set([
  "library-resources", "thumbnails", "video-thumbnails", "exam-board-logos",
  "exam-files", "exam-thumbnails", "avatars", "message-images", "message-voice",
  "message-files", "group-avatars", "applications-cv", "applications-cover-letters",
  "school-logos", "school-covers", "school-media", "school-admin-photos",
  "provider-logos", "provider-gallery", "school-resources",
  "anthem-covers", "anthem-audio",
]);

// Upload limits: per-bucket accepted content types and an overall size cap.
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB
const MAX_PARTS = 10000;
const DOC_TYPES = [/^application\/(pdf|msword|vnd\.openxmlformats-officedocument\.[a-z.]+|vnd\.ms-[a-z.]+|vnd\.oasis\.opendocument\.[a-z.]+|rtf|zip|x-zip-compressed|epub\+zip|octet-stream)$/i, /^text\/(plain|csv)$/i];
const IMAGE = [/^image\/(png|jpe?g|gif|webp|avif|heic|heif)$/i];
const VIDEO = [/^video\/[a-z0-9.+-]+$/i];
const AUDIO = [/^audio\/[a-z0-9.+-]+$/i];
const BUCKET_TYPES: Record<string, RegExp[]> = {
  "library-resources": [...DOC_TYPES, ...IMAGE, ...VIDEO, ...AUDIO],
  "school-resources": [...DOC_TYPES, ...IMAGE, ...VIDEO, ...AUDIO],
  "exam-files": DOC_TYPES,
  "applications-cv": DOC_TYPES,
  "applications-cover-letters": DOC_TYPES,
  "school-media": [...IMAGE, ...VIDEO],
  "anthem-audio": [...AUDIO, ...VIDEO],
};
function allowedContentType(bucket: string, type: unknown): type is string {
  if (typeof type !== "string" || type.length > 128) return false;
  return (BUCKET_TYPES[bucket] ?? IMAGE).some((r) => r.test(type));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      getPublishableKey(),
      { global: { headers: { Authorization: authHeader } } },
    );
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user?.id) return json({ error: "Unauthorized" }, 401);
    const userId = userData.user.id;

    const body = await req.json();
    const { op, bucket, path } = body || {};
    if (!op || !bucket || !path) return json({ error: "Missing op/bucket/path" }, 400);
    if (!ALLOWED_BUCKETS.has(bucket)) return json({ error: "Unknown bucket" }, 400);
    // Private chat files use bounded, owner/conversation-authorized single PUTs.
    // Never allow the generic multipart broker to bypass chat authorization.
    if (String(bucket).startsWith('message-')) return json({ error: 'Use private message upload authorization' }, 403);
    if (!isSafeObjectPath(path)) return json({ error: "Invalid path" }, 400);
    const cfg = r2Config();
    const key = `${bucket}/${path}`;
    const access = { admin: adminClient(), user: supabase, userId, bucket, path, cfg };

    if (op === "create") {
      const allowedToUpload = await canUploadForSchoolApproval(userId);
      if (!allowedToUpload) return json({ error: "School approval required before uploading content" }, 403);
      // Binds the key to this caller; refuses keys owned by someone else.
      if (!(await authorizeObjectWrite(access))) return json({ error: "You do not have access to this file" }, 403);

      const contentType = body.contentType || "application/octet-stream";
      if (!allowedContentType(bucket, contentType)) return json({ error: "This file type is not allowed" }, 400);
      if (typeof body.size !== "number" || !Number.isFinite(body.size) || body.size <= 0 || body.size > MAX_UPLOAD_BYTES) {
        return json({ error: "File is too large or has an invalid size" }, 400);
      }
      await r2EnsureCors(cfg);
      const uploadId = await r2CreateMultipart(cfg, key, contentType);
      return json({ uploadId, key });
    }
    if (!["sign-parts", "list-parts", "complete", "abort"].includes(op)) return json({ error: "Invalid op" }, 400);
    if (typeof body.uploadId !== "string" || !body.uploadId) return json({ error: "Missing uploadId" }, 400);
    // Every continuation step requires the caller to own the upload's key.
    if (!(await authorizeUploadSession(access))) return json({ error: "You do not have access to this upload" }, 403);

    if (op === "sign-parts") {
      const partNumbers: number[] = Array.isArray(body.partNumbers) ? body.partNumbers : [];
      if (partNumbers.length > 100 || partNumbers.some((n) => !Number.isInteger(n) || n < 1 || n > MAX_PARTS)) {
        return json({ error: "Invalid part numbers" }, 400);
      }
      const uploadId: string = body.uploadId;
      if (!uploadId || partNumbers.length === 0) return json({ error: "Missing uploadId/partNumbers" }, 400);
      const urls: Record<number, string> = {};
      for (const n of partNumbers) urls[n] = await presignR2Part(cfg, key, uploadId, n, 3600);
      return json({ urls });
    }
    if (op === "list-parts") {
      const parts = await r2ListParts(cfg, key, body.uploadId);
      return json({ parts });
    }
    if (op === "complete") {
      const parts = body.parts;
      if (!Array.isArray(parts) || parts.length === 0 || parts.length > MAX_PARTS ||
          parts.some((p: any) => !Number.isInteger(p?.PartNumber ?? p?.partNumber) || typeof (p?.ETag ?? p?.etag) !== "string")) {
        return json({ error: "Invalid upload parts" }, 400);
      }
      await r2CompleteMultipart(cfg, key, body.uploadId, parts);
      // Enforce the size cap on the stored object; remove anything oversized.
      const head = await r2Head(cfg, key);
      if (!head.exists || (head.size ?? 0) > MAX_UPLOAD_BYTES) {
        if (head.exists) await (await r2Fetch(cfg, "DELETE", key)).body?.cancel();
        return json({ error: "File is too large" }, 400);
      }
      return json({ ok: true, key });
    }
    if (op === "abort") {
      await r2AbortMultipart(cfg, key, body.uploadId);
      return json({ ok: true });
    }
    return json({ error: "Invalid op" }, 400);
  } catch (e) {
    console.error("r2-multipart error:", e);
    return json({ error: "Upload request failed" }, 500);
  }
});

function json(o: unknown, s = 200) {
  return new Response(JSON.stringify(o), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    getSecretKey(),
    { auth: { persistSession: false } },
  );
}

async function canUploadForSchoolApproval(userId: string): Promise<boolean> {
  const admin = adminClient();

  const { data: roleRows } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .limit(1);
  if ((roleRows ?? []).length > 0) return true;

  const { data: schools, error } = await admin
    .from("schools")
    .select("id,status,is_active")
    .eq("owner_id", userId);
  if (error) throw error;
  if (!schools || schools.length === 0) return true;
  return schools.some((school: any) => school.status === "approved" && school.is_active === true);
}
