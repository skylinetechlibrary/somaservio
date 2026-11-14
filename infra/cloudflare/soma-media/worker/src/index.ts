// soma-media-worker — receives processing jobs from Supabase, validates and
// claims them idempotently, and invokes the soma-ffmpeg container.
//
// Pipeline: claim -> /probe (ffprobe) -> /process (HLS ladder + MP4 + poster)
// -> record verified outputs on the job. Nothing runs unless PROCESSING_ENABLED === "true".
// This does not touch the videos table; wiring results into videos is a later phase.
import { Container, getContainer } from "@cloudflare/containers";
import { AwsClient } from "aws4fetch";

export interface Env {
  FFMPEG: DurableObjectNamespace<SomaFfmpeg>;
  PROCESSING_ENABLED: string;
  SOMA_WORKER_SECRET: string;
  CONTAINER_SHARED_SECRET: string;
  SUPABASE_URL: string;
  /** New Supabase secret key (sb_secret_...). Sent on the apikey header only. */
  SUPABASE_SECRET_KEY: string;
  R2_ENDPOINT?: string;
  R2_ACCOUNT_ID?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID: string;
  R2_SECRET_ACCESS_KEY: string;
  R2_BUCKET_NAME: string;
  // Write-scoped R2 token used only by the container for the output prefix.
  R2_WRITE_ACCESS_KEY_ID?: string;
  R2_WRITE_SECRET_ACCESS_KEY?: string;
  R2_OUTPUT_PREFIX?: string;
}

export class SomaFfmpeg extends Container<Env> {
  defaultPort = 8080;
  sleepAfter = "5m";
  constructor(ctx: DurableObjectState<{}>, env: Env) {
    super(ctx, env);
    this.envVars = {
      CONTAINER_SHARED_SECRET: env.CONTAINER_SHARED_SECRET,
      OUTPUT_MODE: "r2",
      R2_ACCOUNT_ID: env.R2_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID || "",
      R2_ENDPOINT: env.R2_ENDPOINT || "",
      R2_BUCKET_NAME: env.R2_BUCKET_NAME,
      R2_WRITE_ACCESS_KEY_ID: env.R2_WRITE_ACCESS_KEY_ID || "",
      R2_WRITE_SECRET_ACCESS_KEY: env.R2_WRITE_SECRET_ACCESS_KEY || "",
      R2_OUTPUT_PREFIX: env.R2_OUTPUT_PREFIX || "media-processed",
      MAX_CONCURRENT_JOBS: "1",
    };
  }
}

const MAX_SKEW_SEC = 300;
const enc = new TextEncoder();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const log = (level: string, msg: string, extra: Record<string, unknown> = {}) =>
  console.log(JSON.stringify({ ts: new Date().toISOString(), level, svc: "soma-media-worker", msg, ...extra }));

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function hmacHex(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function verifySigned(req: Request, raw: string, secret: string): Promise<string | null> {
  if (!secret) return "secret_not_configured";
  const ts = req.headers.get("x-soma-timestamp") ?? "";
  const sig = req.headers.get("x-soma-signature") ?? "";
  if (!/^\d+$/.test(ts) || !/^[a-f0-9]{64}$/.test(sig)) return "missing_signature";
  if (Math.abs(Date.now() / 1000 - Number(ts)) > MAX_SKEW_SEC) return "stale_signature";
  return safeEqual(await hmacHex(secret, `${ts}.${raw}`), sig) ? null : "bad_signature";
}

// ---------- Supabase (secret key, server-side only) ----------
type Job = {
  id: string; status: string; stage: string; resource_type: string; media_id: string;
  source_bucket: string; source_object_key: string; retry_count: number; max_retries: number;
};

async function sb(env: Env, path: string, init: RequestInit = {}) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: env.SUPABASE_SECRET_KEY,
      "content-type": "application/json",
      Prefer: "return=representation",
      ...(init.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`supabase ${res.status}: ${await res.text()}`);
  return res.json() as Promise<any[]>;
}

/** Atomically claim a job. A single conditional UPDATE (row-locked in Postgres)
 *  only succeeds while the job is pending/queued AND has not been inspected yet
 *  (stage = queued). Concurrent or repeated submissions match zero rows → 409. */
async function claimJob(env: Env, id: string): Promise<Job | null> {
  const rows = await sb(env, `media_processing_jobs?id=eq.${id}&status=in.(pending,queued)&stage=eq.queued`, {
    method: "PATCH",
    body: JSON.stringify({ status: "processing", stage: "inspecting", error_message: null, error_code: null }),
  });
  return (rows[0] as Job) ?? null;
}

async function updateJob(env: Env, id: string, patch: Record<string, unknown>) {
  await sb(env, `media_processing_jobs?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(patch) });
}

async function failJob(env: Env, job: Job, code: string, message: string) {
  const retry = job.retry_count + 1;
  const exhausted = retry > job.max_retries;
  await updateJob(env, job.id, {
    status: "failed",
    error_code: code,
    error_message: message.slice(0, 1000),
    retry_count: exhausted ? job.max_retries : retry,
  });
}

// ---------- R2 presign (GET only, 15 minutes) ----------
// Logical folders that may hold original media in the existing SOMA R2 layout.
const SOURCE_FOLDERS = new Set(["library-resources", "school-media", "school-resources", "anthem-audio"]);

async function presignGet(env: Env, bucketFolder: string, key: string): Promise<string> {
  if (!SOURCE_FOLDERS.has(bucketFolder)) throw new Error(`source_bucket not allowed: ${bucketFolder}`);
  if (!key || key.includes("..") || key.startsWith("/")) throw new Error("invalid source_object_key");
  const accountId = env.R2_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID;
  const endpoint = env.R2_ENDPOINT || `https://${accountId}.r2.cloudflarestorage.com`;
  const objectKey = `${bucketFolder}/${key}`.replace(/\/+/g, "/").replace(/^\//, "");
  const url = new URL(`${endpoint}/${env.R2_BUCKET_NAME}/${objectKey.split("/").map(encodeURIComponent).join("/")}`);
  url.searchParams.set("X-Amz-Expires", "900");
  const client = new AwsClient({ accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" });
  const signed = await client.sign(new Request(url, { method: "GET" }), { aws: { signQuery: true } });
  return signed.url;
}

// ---------- Container call (signed) ----------
async function callContainer(env: Env, jobId: string, path: string, payload: unknown) {
  const body = JSON.stringify(payload);
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = await hmacHex(env.CONTAINER_SHARED_SECRET, `${ts}.${body}`);
  const container = getContainer(env.FFMPEG, jobId);
  return container.fetch(new Request(`http://container${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-soma-timestamp": ts, "x-soma-signature": sig },
    body,
  }));
}

async function handleJob(env: Env, jobId: string): Promise<Response> {
  const job = await claimJob(env, jobId);
  if (!job) {
    log("info", "job_not_claimable", { jobId });
    return json(409, { error: "job_not_claimable", detail: "Job missing or not pending/queued (idempotent no-op)." });
  }
  log("info", "job_claimed", { jobId, resource_type: job.resource_type });
  try {
    const sourceUrl = await presignGet(env, job.source_bucket, job.source_object_key);
    const res = await callContainer(env, job.id, "/probe", { job_id: job.id, source_url: sourceUrl });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      await failJob(env, job, data.error_code || `CONTAINER_${res.status}`, data.detail || data.error || "container error");
      return json(502, { error: "probe_failed", status: res.status });
    }
    const m = data.metadata || {};
    const meta = {
      source_width: m.display_width, source_height: m.display_height,
      source_duration: m.duration, source_video_codec: m.video_codec,
      source_audio_codec: m.audio_codec, source_bitrate: m.bitrate,
      source_fps: m.fps, source_file_size: m.file_size,
    };
    await updateJob(env, job.id, { ...meta, stage: "transcoding", progress: 15 });

    const presigned = await presignGet(env, job.source_bucket, job.source_object_key);
    const pr = await callContainer(env, job.id, "/process", { job_id: job.id, source_url: presigned });
    const out: any = await pr.json().catch(() => ({}));
    if (!pr.ok || out.status !== "completed") {
      await failJob(env, job, out.error_code || `CONTAINER_${pr.status}`, out.error || "processing failed");
      return json(502, { error: "process_failed", status: pr.status, error_code: out.error_code });
    }
    await updateJob(env, job.id, {
      status: "completed", stage: "completed", progress: 100,
      completed_outputs: {
        output: out.output, renditions: out.renditions, mp4: out.mp4,
        poster: out.poster, thumbnail: out.thumbnail, sizes: out.sizes, hls: out.hls,
      },
    });
    log("info", "job_completed", { jobId, renditions: (out.renditions || []).map((r: any) => r.name) });
    return json(200, { ok: true, job_id: job.id, status: "completed" });
  } catch (e: any) {
    log("error", "job_error", { jobId, error: String(e?.message || e) });
    await failJob(env, job, "WORKER_ERROR", String(e?.message || e)).catch(() => {});
    return json(500, { error: "worker_error" });
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === "GET" && url.pathname === "/health") {
      return json(200, { ok: true, processing_enabled: env.PROCESSING_ENABLED === "true" });
    }
    if (req.method === "POST" && url.pathname === "/jobs") {
      const raw = await req.text();
      if (raw.length > 16_384) return json(413, { error: "body_too_large" });
      const authErr = await verifySigned(req, raw, env.SOMA_WORKER_SECRET);
      if (authErr) { log("warn", "auth_rejected", { reason: authErr }); return json(401, { error: authErr }); }
      if (env.PROCESSING_ENABLED !== "true") return json(503, { error: "processing_disabled" });
      let body: any; try { body = JSON.parse(raw); } catch { return json(400, { error: "invalid_json" }); }
      if (!body?.job_id || !UUID.test(body.job_id)) return json(400, { error: "job_id (uuid) required" });
      return handleJob(env, body.job_id);
    }
    return json(404, { error: "not_found" });
  },
};
