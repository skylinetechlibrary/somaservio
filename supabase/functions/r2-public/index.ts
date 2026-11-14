// @ts-nocheck
// Public R2 read proxy. Returns a 302 redirect to a freshly-signed R2 GET URL.
// Lets <img src>, <audio src>, etc. work with R2 objects without exposing
// credentials or requiring an authenticated round-trip per render.
//
// URL shape: /functions/v1/r2-public/<bucket>/<object-path...>
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { presignR2Url, r2Config } from "../_shared/r2.ts";
import {
  authorizeAnonymousRead,
  authorizeObjectRead,
  isPrivateReadBucket,
  isSafeObjectPath,
} from "../_shared/r2-object-access.ts";
import { getSecretKey, getPublishableKey } from "../_shared/supabase-keys.ts";

const ALLOWED_BUCKETS = new Set([
  "library-resources", "thumbnails", "video-thumbnails", "exam-board-logos",
  "exam-files", "exam-thumbnails", "avatars",
  "group-avatars", "applications-cv", "applications-cover-letters",
  "school-logos", "school-covers", "school-media", "school-admin-photos",
  "provider-logos", "provider-gallery", "school-resources",
  "anthem-covers", "anthem-audio",
]);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = getPublishableKey();
const SERVICE_KEY = getSecretKey();
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

/**
 * Private buckets (Library documents, school resources, exam papers, job
 * application documents) are only served when the reader is allowed to see
 * a record that points at the file. Signed-in callers that send their token
 * get the same checks as r2-presign; everyone else is checked as a signed-out
 * visitor, so only files behind publicly readable records are returned.
 */
async function canReadPrivateObject(req: Request, bucket: string, path: string, cfg: unknown): Promise<boolean> {
  if (!isSafeObjectPath(path)) return false;
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (jwt && jwt !== ANON_KEY) {
    const user = createClient(SUPABASE_URL, ANON_KEY, {
      ...noSession,
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const { data } = await user.auth.getUser(jwt);
    if (data?.user?.id) {
      const admin = createClient(SUPABASE_URL, SERVICE_KEY, noSession);
      return await authorizeObjectRead({ admin, user, userId: data.user.id, bucket, path, cfg } as any);
    }
  }
  const anon = createClient(SUPABASE_URL, ANON_KEY, noSession);
  return await authorizeAnonymousRead(anon, bucket, path);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    // Path looks like /r2-public/<bucket>/<rest...> or
    // /functions/v1/r2-public/<bucket>/<rest...> depending on routing layer.
    const parts = url.pathname.split("/").filter(Boolean);
    const i = parts.indexOf("r2-public");
    if (i < 0 || parts.length < i + 3) {
      return new Response("Not Found", { status: 404, headers: corsHeaders });
    }
    const bucket = parts[i + 1];
    const objectPath = parts.slice(i + 2).map(decodeURIComponent).join("/");
    const checkOnly = url.searchParams.get("check") === "1";
    if (!ALLOWED_BUCKETS.has(bucket) || !objectPath) {
      return new Response("Not Found", { status: 404, headers: corsHeaders });
    }

    const cfg = r2Config();
    if (isPrivateReadBucket(bucket) && !(await canReadPrivateObject(req, bucket, objectPath, cfg))) {
      // Same answer as a missing file, so private paths cannot be probed.
      if (checkOnly) {
        return new Response(JSON.stringify({ exists: false }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response("Not Found", { status: 404, headers: corsHeaders });
    }
    const key = `${bucket}/${objectPath}`;
    const signed = await presignR2Url(cfg, "GET", key, 3600);

    // Existence verification path (used by clients like the PDF viewer that
    // want to render a friendly "unavailable" state before loading). Only
    // runs when explicitly requested via ?check=1 so the default retrieval
    // flow stays a single fast 302 redirect for images/video/audio/etc.
    if (checkOnly) {
      // Presign a HEAD URL — SigV4 signatures are method-scoped, so a
      // GET-signed URL cannot be probed with HEAD.
      const headSigned = await presignR2Url(cfg, "HEAD", key, 300);
      let existsInR2 = false;
      try {
        const head = await fetch(headSigned, { method: "HEAD" });
        existsInR2 = head.ok;
      } catch (_) { existsInR2 = false; }

      if (existsInR2) {
        return new Response(JSON.stringify({ exists: true, source: "r2" }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Legacy Supabase Storage fallback (for pre-migration files).
      const supaBase = Deno.env.get("SUPABASE_URL");
      if (supaBase) {
        const fallback = `${supaBase}/storage/v1/object/public/${bucket}/${objectPath
          .split("/")
          .map(encodeURIComponent)
          .join("/")}`;
        try {
          const fbHead = await fetch(fallback, { method: "HEAD" });
          if (fbHead.ok) {
            return new Response(JSON.stringify({ exists: true, source: "supabase" }), {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
        } catch (_) { /* ignore */ }
      }
      return new Response(JSON.stringify({ exists: false }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Default retrieval — verify the object exists in R2 first; if not,
    // fall back to Supabase Storage (for pre-migration files); if still
    // missing, return a plain 404 so callers don't see R2's XML NoSuchKey
    // response (which breaks PDF.js and similar consumers).
    const headSigned = await presignR2Url(cfg, "HEAD", key, 300);
    let existsInR2 = false;
    try {
      const head = await fetch(headSigned, { method: "HEAD" });
      existsInR2 = head.ok;
    } catch (_) { existsInR2 = false; }

    if (existsInR2) {
      return new Response(null, {
        status: 302,
        headers: {
          ...corsHeaders,
          Location: signed,
          "Cache-Control": "private, max-age=300",
        },
      });
    }

    const supaBase = Deno.env.get("SUPABASE_URL");
    if (supaBase) {
      const fallback = `${supaBase}/storage/v1/object/public/${bucket}/${objectPath
        .split("/")
        .map(encodeURIComponent)
        .join("/")}`;
      try {
        const fbHead = await fetch(fallback, { method: "HEAD" });
        if (fbHead.ok) {
          return new Response(null, {
            status: 302,
            headers: {
              ...corsHeaders,
              Location: fallback,
              "Cache-Control": "private, max-age=300",
            },
          });
        }
      } catch (_) { /* ignore */ }
    }

    return new Response("Not Found", { status: 404, headers: corsHeaders });

  } catch (e) {
    console.error("r2-public error:", e);
    return new Response("Error", { status: 500, headers: corsHeaders });
  }
});
