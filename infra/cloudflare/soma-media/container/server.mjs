// soma-ffmpeg processing API.
//   GET  /health   -> liveness, ffmpeg/ffprobe versions, active jobs
//   POST /probe    -> real ffprobe metadata (signed)
//   POST /process  -> real H.264/AAC HLS ladder + MP4 + poster/thumbnail (signed)
//
// Auth (unchanged): x-soma-timestamp + x-soma-signature =
//   hex(HMAC_SHA256(CONTAINER_SHARED_SECRET, `${ts}.${rawBody}`)), 300s window, single use.
//
// Output destinations are NOT request input: OUTPUT_MODE=r2 writes to
// <R2_OUTPUT_PREFIX>/<job_id>/ in the configured bucket; OUTPUT_MODE=local writes to
// LOCAL_OUTPUT_DIR/<job_id>/ (testing only). Originals are only ever read.
import http from "node:http";
import crypto from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm, mkdir, cp, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import net from "node:net";
import { run, probe, processFile, settings, EngineError } from "./engine.mjs";
import { r2WriteConfig, r2PutVerified } from "./r2.mjs";

const env = process.env;
const PORT = Number(env.PORT || 8080);
const WORK_DIR = env.WORK_DIR || "/tmp/soma-work";
const SECRET = env.CONTAINER_SHARED_SECRET || "";
const MAX_SKEW_SEC = 300;
const MAX_BODY = 64 * 1024;
const MAX_INPUT_BYTES = Number(env.MAX_INPUT_BYTES || 2 * 1024 ** 3);
const MAX_CONCURRENT_JOBS = Number(env.MAX_CONCURRENT_JOBS || 1);
const OUTPUT_MODE = env.OUTPUT_MODE === "local" ? "local" : "r2";
const LOCAL_OUTPUT_DIR = env.LOCAL_OUTPUT_DIR || "";
const LOCAL_SOURCE_DIR = env.ALLOW_LOCAL_SOURCES === "1" ? env.LOCAL_SOURCE_DIR || "" : "";
const OUTPUT_PREFIX = (env.R2_OUTPUT_PREFIX || "media-processed").replace(/^\/+|\/+$/g, "");
const ALLOWED_HOSTS = (env.ALLOWED_SOURCE_HOSTS || ".r2.cloudflarestorage.com").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
const JOB_ID = /^[A-Za-z0-9-]{1,64}$/;

const log = (level, msg, extra = {}) =>
  console.log(JSON.stringify({ ts: new Date().toISOString(), level, svc: "soma-ffmpeg", msg, ...extra }));
const send = (res, status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };

const seen = new Map();
function markSeen(sig) {
  const now = Date.now();
  for (const [k, exp] of seen) if (exp < now) seen.delete(k);
  if (seen.has(sig)) return false;
  seen.set(sig, now + MAX_SKEW_SEC * 2000);
  return true;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error("body_too_large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function verify(req, raw) {
  if (!SECRET) return "secret_not_configured";
  const ts = String(req.headers["x-soma-timestamp"] || "");
  const sig = String(req.headers["x-soma-signature"] || "");
  if (!/^\d+$/.test(ts) || !/^[a-f0-9]{64}$/.test(sig)) return "missing_signature";
  if (Math.abs(Date.now() / 1000 - Number(ts)) > MAX_SKEW_SEC) return "stale_signature";
  const expected = crypto.createHmac("sha256", SECRET).update(`${ts}.${raw}`).digest("hex");
  const a = Buffer.from(expected, "hex"), b = Buffer.from(sig, "hex");
  if (!(a.length === b.length && crypto.timingSafeEqual(a, b))) return "bad_signature";
  return markSeen(sig) ? null : "replayed_signature";
}

/** Only https URLs to allow-listed hostnames (no IP literals, no redirects). */
function checkSourceUrl(u) {
  let url; try { url = new URL(u); } catch { throw new EngineError("BAD_SOURCE", "invalid source_url", 400); }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || net.isIP(host.replace(/^\[|\]$/g, "")))
    throw new EngineError("BAD_SOURCE", "source_url must be https to a named host", 400);
  const ok = ALLOWED_HOSTS.some((h) => (h.startsWith(".") ? host.endsWith(h) : host === h));
  if (!ok) throw new EngineError("SOURCE_NOT_ALLOWED", "source host not allowed", 403);
  return url;
}

/** Resolve a local test source strictly inside LOCAL_SOURCE_DIR. */
function localSource(p) {
  if (!LOCAL_SOURCE_DIR) throw new EngineError("BAD_SOURCE", "local sources disabled", 400);
  const root = path.resolve(LOCAL_SOURCE_DIR);
  const full = path.resolve(root, String(p));
  if (!full.startsWith(root + path.sep)) throw new EngineError("BAD_SOURCE", "source_path escapes source dir", 400);
  return full;
}

async function download(url, dest) {
  const res = await fetch(url, { redirect: "error" });
  if (!res.ok || !res.body) throw new EngineError("SOURCE_FETCH_FAILED", `source fetch failed (${res.status})`, 502);
  const len = Number(res.headers.get("content-length") || 0);
  if (len > MAX_INPUT_BYTES) throw new EngineError("SOURCE_TOO_LARGE", `source exceeds ${MAX_INPUT_BYTES} bytes`, 413);
  let n = 0;
  const limiter = new TransformStream({ transform(chunk, c) { n += chunk.byteLength; if (n > MAX_INPUT_BYTES) c.error(new EngineError("SOURCE_TOO_LARGE", "source exceeds limit", 413)); else c.enqueue(chunk); } });
  await pipeline(Readable.fromWeb(res.body.pipeThrough(limiter)), createWriteStream(dest));
  return n;
}

const CT = { ".m3u8": "application/vnd.apple.mpegurl", ".ts": "video/mp2t", ".mp4": "video/mp4", ".jpg": "image/jpeg" };

async function publish(jobId, outDir, files) {
  if (OUTPUT_MODE === "local") {
    if (!LOCAL_OUTPUT_DIR) throw new EngineError("OUTPUT_NOT_CONFIGURED", "LOCAL_OUTPUT_DIR not set", 500);
    const dest = path.join(path.resolve(LOCAL_OUTPUT_DIR), jobId);
    await rm(dest, { recursive: true, force: true });
    await cp(outDir, dest, { recursive: true });
    return { mode: "local", location: dest, prefix: null, objects: files.length };
  }
  const { cfg, missing } = r2WriteConfig();
  if (missing.length) throw new EngineError("OUTPUT_NOT_CONFIGURED", `missing R2 write config: ${missing.join(",")}`, 500);
  const prefix = `${OUTPUT_PREFIX}/${jobId}`;
  const uploaded = [];
  for (const rel of files) {
    const key = `${prefix}/${rel.split(path.sep).join("/")}`;
    uploaded.push(await r2PutVerified(cfg, key, path.join(outDir, rel), CT[path.extname(rel)] || "application/octet-stream"));
  }
  return { mode: "r2", prefix, objects: uploaded.length, bytes: uploaded.reduce((s, u) => s + u.size, 0) };
}

let active = 0;
const inFlight = new Set();

async function withSource(body, dir, fn) {
  let src;
  if (body.source_path !== undefined) src = localSource(body.source_path);
  else {
    const url = checkSourceUrl(body.source_url);
    src = path.join(dir, "source");
    await download(url, src);
  }
  await stat(src).catch(() => { throw new EngineError("SOURCE_NOT_FOUND", "source not found", 404); });
  return fn(src);
}

const server = http.createServer(async (req, res) => {
  const reqId = crypto.randomUUID();
  try {
    if (req.method === "GET" && req.url === "/health") {
      const [f, p] = await Promise.all([run("ffmpeg", ["-version"], 5000), run("ffprobe", ["-version"], 5000)]);
      const ok = f.code === 0 && p.code === 0;
      return send(res, ok ? 200 : 503, {
        ok, ffmpeg: f.out.split("\n")[0] || null, ffprobe: p.out.split("\n")[0] || null,
        auth_configured: !!SECRET, output_mode: OUTPUT_MODE, active_jobs: active, max_concurrent_jobs: MAX_CONCURRENT_JOBS,
      });
    }
    if (req.method !== "POST") return send(res, 404, { error: "not_found" });

    const raw = await readBody(req);
    const authErr = verify(req, raw);
    if (authErr) { log("warn", "auth_rejected", { reqId, reason: authErr }); return send(res, 401, { error: authErr }); }
    let body; try { body = JSON.parse(raw); } catch { return send(res, 400, { error: "invalid_json" }); }
    if (!body?.job_id || !JOB_ID.test(String(body.job_id))) return send(res, 400, { error: "valid job_id required" });
    const jobId = String(body.job_id);
    if (req.url !== "/probe" && req.url !== "/process") return send(res, 404, { error: "not_found" });

    if (inFlight.has(jobId)) return send(res, 409, { error: "job_in_progress", error_code: "DUPLICATE_JOB" });
    if (req.url === "/process" && active >= MAX_CONCURRENT_JOBS) return send(res, 429, { error: "busy", error_code: "CONCURRENCY_LIMIT" });

    await mkdir(WORK_DIR, { recursive: true });
    const dir = await mkdtemp(path.join(WORK_DIR, "job-"));
    inFlight.add(jobId);
    if (req.url === "/process") active++;
    const started = Date.now();
    try {
      if (req.url === "/probe") {
        const metadata = await withSource(body, dir, (src) => probe(src));
        log("info", "probe_done", { reqId, job_id: jobId, ms: Date.now() - started });
        return send(res, 200, { ok: true, job_id: jobId, metadata });
      }
      log("info", "process_start", { reqId, job_id: jobId });
      const result = await withSource(body, dir, async (src) => {
        const out = path.join(dir, "out");
        await mkdir(out, { recursive: true });
        const r = await processFile(src, out, settings(), (m, x) => log("info", m, { reqId, job_id: jobId, ...x }));
        r.output = await publish(jobId, out, r.files);
        return r;
      });
      result.total_ms = Date.now() - started;
      log("info", "process_done", { reqId, job_id: jobId, ms: result.total_ms, renditions: result.renditions.map((r) => r.name), mp4_bytes: result.mp4.size });
      return send(res, 200, { ok: true, status: "completed", job_id: jobId, ...result });
    } catch (e) {
      const err = e instanceof EngineError ? e : new EngineError("INTERNAL", String(e?.message || e), 500);
      log("error", "job_failed", { reqId, job_id: jobId, code: err.code, error: err.message.slice(0, 300) });
      return send(res, err.status, { ok: false, status: "failed", job_id: jobId, error_code: err.code, error: err.message.slice(0, 600) });
    } finally {
      inFlight.delete(jobId);
      if (req.url === "/process") active--;
      await rm(dir, { recursive: true, force: true });
    }
  } catch (e) {
    log("error", "unhandled", { reqId, error: String(e?.message || e) });
    return send(res, 500, { error: "internal_error" });
  }
});

server.requestTimeout = 0; // long encodes; per-step ffmpeg timeouts apply instead
server.listen(PORT, () => log("info", "listening", { port: PORT, auth_configured: !!SECRET, output_mode: OUTPUT_MODE }));
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => server.close(() => process.exit(0)));
