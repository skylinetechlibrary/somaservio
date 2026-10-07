// soma-ffmpeg processing API (no external dependencies).
//   GET  /health   -> liveness + ffmpeg/ffprobe availability
//   POST /probe    -> real ffprobe of a presigned source URL (signed requests only)
//   POST /process  -> 501 until transcoding/HLS is implemented in a later phase
//
// Auth: every non-health request must carry
//   x-soma-timestamp: <unix seconds>
//   x-soma-signature: hex(HMAC_SHA256(CONTAINER_SHARED_SECRET, `${timestamp}.${rawBody}`))
// Requests older than 300s are rejected (replay protection).
import http from "node:http";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";

const PORT = Number(process.env.PORT || 8080);
const WORK_DIR = process.env.WORK_DIR || "/tmp/soma-work";
const SECRET = process.env.CONTAINER_SHARED_SECRET || "";
const MAX_SKEW_SEC = 300;
const MAX_BODY = 64 * 1024;
// Replay protection: each signature is accepted once within its validity window.
const seen = new Map(); // signature -> expiry ms
function markSeen(sig) {
  const now = Date.now();
  for (const [k, exp] of seen) if (exp < now) seen.delete(k);
  if (seen.has(sig)) return false;
  seen.set(sig, now + MAX_SKEW_SEC * 2000);
  return true;
}

const log = (level, msg, extra = {}) =>
  console.log(JSON.stringify({ ts: new Date().toISOString(), level, svc: "soma-ffmpeg", msg, ...extra }));

const send = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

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

function run(cmd, args, timeoutMs = 120_000) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    const t = setTimeout(() => p.kill("SIGKILL"), timeoutMs);
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => { clearTimeout(t); resolve({ code, out, err }); });
    p.on("error", (e) => { clearTimeout(t); resolve({ code: -1, out, err: String(e) }); });
  });
}

function summarize(probe) {
  const v = probe.streams?.find((s) => s.codec_type === "video");
  const a = probe.streams?.find((s) => s.codec_type === "audio");
  const fps = v?.avg_frame_rate?.includes("/")
    ? (([n, d]) => (Number(d) ? Number(n) / Number(d) : null))(v.avg_frame_rate.split("/")) : null;
  return {
    source_width: v?.width ?? null,
    source_height: v?.height ?? null,
    source_duration: probe.format?.duration ? Number(probe.format.duration) : null,
    source_video_codec: v?.codec_name ?? null,
    source_audio_codec: a?.codec_name ?? null,
    source_bitrate: probe.format?.bit_rate ? Number(probe.format.bit_rate) : null,
    source_fps: fps ? Math.round(fps * 1000) / 1000 : null,
    source_file_size: probe.format?.size ? Number(probe.format.size) : null,
    format_name: probe.format?.format_name ?? null,
  };
}

const server = http.createServer(async (req, res) => {
  const reqId = crypto.randomUUID();
  try {
    if (req.method === "GET" && req.url === "/health") {
      const [f, p] = await Promise.all([run("ffmpeg", ["-version"], 5000), run("ffprobe", ["-version"], 5000)]);
      return send(res, f.code === 0 && p.code === 0 ? 200 : 503, {
        ok: f.code === 0 && p.code === 0,
        ffmpeg: f.out.split("\n")[0] || null,
        ffprobe: p.out.split("\n")[0] || null,
        auth_configured: !!SECRET,
      });
    }
    if (req.method !== "POST") return send(res, 404, { error: "not_found" });

    const raw = await readBody(req);
    const authErr = verify(req, raw);
    if (authErr) { log("warn", "auth_rejected", { reqId, reason: authErr }); return send(res, 401, { error: authErr }); }
    let body; try { body = JSON.parse(raw); } catch { return send(res, 400, { error: "invalid_json" }); }

    if (req.url === "/probe") {
      const { job_id, source_url } = body;
      if (!job_id || typeof source_url !== "string" || !/^https:\/\//.test(source_url))
        return send(res, 400, { error: "job_id and https source_url required" });
      const dir = await mkdtemp(path.join(WORK_DIR, "job-"));
      const started = Date.now();
      try {
        log("info", "probe_start", { reqId, job_id });
        const r = await run("ffprobe", [
          "-v", "error",
          "-protocol_whitelist", "https,tls,tcp",
          "-rw_timeout", "30000000",
          "-print_format", "json", "-show_format", "-show_streams",
          source_url,
        ]);
        if (r.code !== 0) {
          log("error", "probe_failed", { reqId, job_id, stderr: r.err.slice(0, 500) });
          return send(res, 422, { error: "probe_failed", error_code: "FFPROBE_ERROR", detail: r.err.slice(0, 500) });
        }
        const metadata = summarize(JSON.parse(r.out));
        log("info", "probe_done", { reqId, job_id, ms: Date.now() - started });
        return send(res, 200, { ok: true, job_id, metadata });
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    }

    if (req.url === "/process") {
      return send(res, 501, { error: "not_implemented", error_code: "PROCESSING_NOT_IMPLEMENTED" });
    }
    return send(res, 404, { error: "not_found" });
  } catch (e) {
    log("error", "unhandled", { reqId, error: String(e?.message || e) });
    return send(res, 500, { error: "internal_error" });
  }
});

server.listen(PORT, () => log("info", "listening", { port: PORT, auth_configured: !!SECRET }));
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => server.close(() => process.exit(0)));
