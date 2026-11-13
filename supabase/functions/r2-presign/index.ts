// @ts-nocheck
// r2-presign: uses auth.getUser (getClaims is not available in this SDK version)
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { presignR2Url, r2Config, r2Head, r2EnsureCors } from "../_shared/r2.ts";
import { authorizeMessageObject } from "../_shared/message-media.ts";
import {
  isSafeObjectPath, authorizeObjectWrite, authorizeObjectRead, authorizeObjectDelete,
} from "../_shared/r2-object-access.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PresignBody {
  op: "upload" | "download" | "delete";
  bucket: string; // logical bucket folder, e.g. "library-resources"
  path: string;   // object path within the bucket folder
  expiresIn?: number;
  contentType?: string;
  fileSize?: number;
}

const ALLOWED_BUCKETS = new Set([
  "library-resources", "thumbnails", "video-thumbnails", "exam-board-logos",
  "exam-files", "exam-thumbnails", "avatars", "message-images", "message-voice",
  "message-files", "group-avatars", "applications-cv", "applications-cover-letters",
  "school-logos", "school-covers", "school-media", "school-admin-photos",
  "provider-logos", "provider-gallery", "school-resources",
  "anthem-covers", "anthem-audio",
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "Unauthorized" }, 401);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user?.id) return json({ error: "Unauthorized" }, 401);
    const userId = userData.user.id;

    const body = (await req.json()) as PresignBody;
    if (!body?.op || !body?.bucket || !body?.path) return json({ error: "Missing op/bucket/path" }, 400);
    if (!ALLOWED_BUCKETS.has(body.bucket)) return json({ error: "Unknown bucket" }, 400);
    const privateMessage = body.bucket.startsWith('message-');
    if (privateMessage) {
      const allowed = await authorizeMessageObject(supabase, userId, body);
      if (!allowed) return json({ error: 'Private attachment access denied' }, 403);
    }

    if (!isSafeObjectPath(body.path)) return json({ error: "Invalid path" }, 400);

    const cfg = r2Config();
    const key = `${body.bucket}/${body.path}`;
    const expiresIn = Math.min(Math.max(body.expiresIn || 3600, 60), privateMessage ? 300 : 60 * 60 * 24);

    // Generic (non-message) buckets: bind every operation to the caller's
    // ownership of, or authorized access to, this exact object key.
    if (!privateMessage) {
      const access = { admin: adminClient(), user: supabase, userId, bucket: body.bucket, path: body.path, cfg };
      if (body.op === "upload" && !(await canUploadForSchoolApproval(userId))) {
        return json({ error: "School approval required before uploading content" }, 403);
      }
      const allowed = body.op === "upload" ? await authorizeObjectWrite(access)
        : body.op === "download" ? await authorizeObjectRead(access)
        : body.op === "delete" ? await authorizeObjectDelete(access)
        : false;
      if (!allowed) return json({ error: "You do not have access to this file" }, 403);
    }

    if (body.op === "upload") {
      // Ensure the bucket has CORS rules so the browser preflight succeeds.
      await r2EnsureCors(cfg);
      if (privateMessage && (await r2Head(cfg,key)).exists) return json({error:'Attachment already exists'},409);
      const url = await presignR2Url(cfg, "PUT", key, expiresIn, privateMessage ? { 'content-type': body.contentType, 'content-length': String(body.fileSize) } : {});
      return json({ url, key, expiresIn });
    }

    if (body.op === "download") {
      // Optional existence check for legacy fallback. r2Head treats 403/404 as not-found.
      const head = await r2Head(cfg, key).catch(() => ({ exists: false }));
      if (!head.exists) return json({ exists: false, key }); // 200 so client can fall back cleanly
      if (privateMessage && (!head.size || head.size > 52428800)) return json({error:'Attachment exceeds allowed size'},403);
      const url = await presignR2Url(cfg, "GET", key, expiresIn);
      return json({ url, key, exists: true, expiresIn });
    }

    if (body.op === "delete") {
      const url = await presignR2Url(cfg, "DELETE", key, 60);
      return json({ url, key, expiresIn: 60 });
    }

    return json({ error: "Invalid op" }, 400);
  } catch (e) {
    console.error("r2-presign error:", e);
    return json({ error: "File request failed" }, 500);
  }
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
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
