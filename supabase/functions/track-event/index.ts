// @ts-nocheck
// track-event: lightweight analytics ingestion. Public endpoint.
// Accepts batched events and stores them in public.content_events. Enriches
// country/region/city from Cloudflare headers when available.
import { createClient } from "npm:@supabase/supabase-js@2";
import { getSecretKey, getPublishableKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface InEvent {
  content_type: "video" | "resource" | "anthem" | "live";
  content_id: string;
  owner_id?: string | null;
  event_type: "view" | "watch_heartbeat" | "complete" | "download" | "share" | "like";
  seconds?: number;
  position?: number;
  referrer?: string;
  path?: string;
  device?: string;
  os?: string;
  browser?: string;
  session_id?: string;
  duration_seconds?: number;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      getSecretKey(),
    );

    const auth = req.headers.get("Authorization");
    let userId: string | null = null;
    if (auth?.startsWith("Bearer ")) {
      try {
        const anonClient = createClient(
          Deno.env.get("SUPABASE_URL")!,
          getPublishableKey(),
          { global: { headers: { Authorization: auth } } },
        );
        const { data } = await anonClient.auth.getClaims(auth.replace("Bearer ", ""));
        userId = (data?.claims?.sub as string) ?? null;
      } catch (_e) { /* ignore */ }
    }

    const body = await req.json();
    const events: InEvent[] = Array.isArray(body?.events) ? body.events : (body?.event ? [body.event] : []);
    if (!events.length) return new Response(JSON.stringify({ ok: true, inserted: 0 }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const country = req.headers.get("cf-ipcountry") || req.headers.get("x-vercel-ip-country") || null;
    const region = req.headers.get("cf-region") || null;
    const city = req.headers.get("cf-ipcity") || null;
    const referrer = req.headers.get("referer") || null;

    const rows = events.slice(0, 50).map((e) => ({
      user_id: userId,
      session_id: e.session_id ?? null,
      content_type: e.content_type,
      content_id: e.content_id,
      owner_id: e.owner_id ?? null,
      event_type: e.event_type,
      seconds: Math.max(0, Math.min(86400, e.seconds ?? 0)),
      position: Math.max(0, e.position ?? 0),
      referrer: e.referrer ?? referrer,
      path: e.path ?? null,
      device: e.device ?? null,
      os: e.os ?? null,
      browser: e.browser ?? null,
      country,
      region,
      city,
    }));

    const { error } = await supabase.from("content_events").insert(rows);
    if (error) throw error;

    // Maintain video_watch_sessions aggregate for accurate watch time + retention
    const watchEvents = events.filter(
      (e) => e.content_type === "video" && (e.event_type === "watch_heartbeat" || e.event_type === "complete" || e.event_type === "view") && e.session_id,
    );
    // The database function binds each session row to the viewer who created
    // it (same account, or the same signed-out session) and takes the video's
    // owner from the video itself, so callers cannot overwrite other viewers'
    // rows or misattribute ownership.
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    for (const e of watchEvents.slice(0, 50)) {
      if (typeof e.content_id !== "string" || !UUID_RE.test(e.content_id)) continue;
      if (typeof e.session_id !== "string" || e.session_id.length > 64) continue;
      try {
        await supabase.rpc("record_video_watch_session", {
          _video_id: e.content_id,
          _session_id: e.session_id,
          _user_id: userId,
          _watched_seconds: Math.max(0, Math.min(86400, Math.floor(Number(e.seconds) || 0))),
          _duration_seconds: e.duration_seconds == null ? null : Math.max(0, Math.min(86400, Math.floor(Number(e.duration_seconds) || 0))),
          _completed: e.event_type === "complete",
          _country: country,
          _device: typeof e.device === "string" ? e.device : null,
        });
      } catch (_err) { /* ignore aggregate errors */ }
    }

    return new Response(JSON.stringify({ ok: true, inserted: rows.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("track-event error", e);
    return new Response(JSON.stringify({ ok: false, error: "Tracking failed" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
