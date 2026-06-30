// @ts-nocheck
// track-event: lightweight analytics ingestion. Public endpoint.
// Accepts batched events and stores them in public.content_events. Enriches
// country/region/city from Cloudflare headers when available.
import { createClient } from "npm:@supabase/supabase-js@2";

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
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const auth = req.headers.get("Authorization");
    let userId: string | null = null;
    if (auth?.startsWith("Bearer ")) {
      try {
        const anonClient = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_ANON_KEY")!,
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
    for (const e of watchEvents) {
      const completed = e.event_type === "complete";
      const watched = Math.max(0, e.seconds ?? 0);
      try {
        await supabase.from("video_watch_sessions").upsert(
          {
            video_id: e.content_id,
            owner_id: e.owner_id ?? null,
            user_id: userId,
            session_id: e.session_id!,
            watched_seconds: watched,
            duration_seconds: e.duration_seconds ?? null,
            completed,
            last_heartbeat_at: new Date().toISOString(),
            country,
            device: e.device ?? null,
          },
          { onConflict: "video_id,session_id" },
        );
      } catch (_err) { /* ignore upsert errors */ }
    }

    return new Response(JSON.stringify({ ok: true, inserted: rows.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("track-event error", e);
    return new Response(JSON.stringify({ ok: false, error: String(e?.message ?? e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
