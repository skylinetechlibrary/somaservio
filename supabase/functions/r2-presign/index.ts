// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { presignR2Url, r2Config, r2Head } from "../_shared/r2.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PresignBody {
  op: "upload" | "download";
  bucket: string; // logical bucket folder, e.g. "library-resources"
  path: string;   // object path within the bucket folder
  expiresIn?: number;
  contentType?: string;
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
    const { data: claims, error: claimsErr } = await supabase.auth.getClaims(token);
    if (claimsErr || !claims?.claims?.sub) return json({ error: "Unauthorized" }, 401);

    const body = (await req.json()) as PresignBody;
    if (!body?.op || !body?.bucket || !body?.path) return json({ error: "Missing op/bucket/path" }, 400);
    if (!ALLOWED_BUCKETS.has(body.bucket)) return json({ error: "Unknown bucket" }, 400);

    const cfg = r2Config();
    const key = `${body.bucket}/${body.path}`.replace(/\/+/g, "/");
    const expiresIn = Math.min(Math.max(body.expiresIn || 3600, 60), 60 * 60 * 24);

    if (body.op === "upload") {
      const url = await presignR2Url(cfg, "PUT", key, expiresIn);
      return json({ url, key, expiresIn });
    }

    if (body.op === "download") {
      // Optional existence check for legacy fallback
      const head = await r2Head(cfg, key).catch(() => ({ exists: false }));
      if (!head.exists) return json({ exists: false }, 404);
      const url = await presignR2Url(cfg, "GET", key, expiresIn);
      return json({ url, key, exists: true, expiresIn });
    }

    return json({ error: "Invalid op" }, 400);
  } catch (e) {
    console.error("r2-presign error:", e);
    return json({ error: String(e?.message ?? e) }, 500);
  }
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
