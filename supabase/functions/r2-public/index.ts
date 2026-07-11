// @ts-nocheck
// Public R2 read proxy. Returns a 302 redirect to a freshly-signed R2 GET URL.
// Lets <img src>, <audio src>, etc. work with R2 objects without exposing
// credentials or requiring an authenticated round-trip per render.
//
// URL shape: /functions/v1/r2-public/<bucket>/<object-path...>
import { presignR2Url, r2Config } from "../_shared/r2.ts";

const ALLOWED_BUCKETS = new Set([
  "library-resources", "thumbnails", "video-thumbnails", "exam-board-logos",
  "exam-files", "exam-thumbnails", "avatars", "message-images", "message-voice",
  "message-files", "group-avatars", "applications-cv", "applications-cover-letters",
  "school-logos", "school-covers", "school-media", "school-admin-photos",
  "provider-logos", "provider-gallery", "school-resources",
  "anthem-covers", "anthem-audio",
]);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
};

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
    const key = `${bucket}/${objectPath}`;
    const signed = await presignR2Url(cfg, "GET", key, 3600);

    // Verify the object exists in R2. If not (or on any non-OK), fall back to
    // the Supabase Storage public URL (files copied over during the migration
    // window may still only live in Supabase).
    let r2Ok = false;
    try {
      const head = await fetch(signed, { method: "HEAD" });
      r2Ok = head.ok;
    } catch (_) { r2Ok = false; }

    if (!r2Ok) {
      const supaBase = Deno.env.get("SUPABASE_URL");
      if (supaBase) {
        const fallback = `${supaBase}/storage/v1/object/public/${bucket}/${objectPath
          .split("/")
          .map(encodeURIComponent)
          .join("/")}`;
        // Confirm the fallback exists before redirecting; otherwise return a
        // clean 404 so callers can render a placeholder instead of a raw XML error.
        try {
          const fbHead = await fetch(fallback, { method: "HEAD" });
          if (fbHead.ok) {
            if (checkOnly) {
              return new Response(JSON.stringify({ exists: true, source: "supabase" }), {
                status: 200,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
              });
            }
            return new Response(null, {
              status: 302,
              headers: { ...corsHeaders, Location: fallback, "Cache-Control": "private, max-age=60" },
            });
          }
        } catch (_) { /* fall through */ }
      }
      if (checkOnly) {
        return new Response(JSON.stringify({ exists: false }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response("Not Found", { status: 404, headers: corsHeaders });
    }

    if (checkOnly) {
      return new Response(JSON.stringify({ exists: true, source: "r2" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }


    return new Response(null, {
      status: 302,
      headers: {
        ...corsHeaders,
        Location: signed,
        "Cache-Control": "private, max-age=300",
      },
    });

  } catch (e) {
    console.error("r2-public error:", e);
    return new Response(`Error: ${String(e?.message ?? e)}`, { status: 500, headers: corsHeaders });
  }
});
