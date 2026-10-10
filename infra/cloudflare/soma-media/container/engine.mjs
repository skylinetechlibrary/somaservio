// soma-ffmpeg processing engine: real ffprobe + ffmpeg, no simulated output.
import { spawn } from "node:child_process";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

export const settings = (env = process.env) => ({
  MAX_OUTPUT_HEIGHT: Number(env.MAX_OUTPUT_HEIGHT || 1080),
  VIDEO_CRF: Number(env.VIDEO_CRF || 23),
  VIDEO_PRESET: env.VIDEO_PRESET || "medium",
  AUDIO_BITRATE: env.AUDIO_BITRATE || "128k",
  HLS_SEGMENT_DURATION: Number(env.HLS_SEGMENT_DURATION || 6),
  FFMPEG_THREADS: Number(env.FFMPEG_THREADS || 2),
  PROCESS_TIMEOUT_SEC: Number(env.PROCESS_TIMEOUT_SEC || 1800),
  MAX_DURATION_SEC: Number(env.MAX_DURATION_SEC || 3 * 3600),
});

// Capped-CRF ceilings (top of the agreed target ranges, kbps).
const RUNG_MAX_KBPS = { 240: 500, 360: 900, 480: 1800, 720: 3500, 1080: 6000 };
const STANDARD_RUNGS = [360, 480, 720, 1080];

export class EngineError extends Error {
  constructor(code, message, status = 422) { super(message); this.code = code; this.status = status; }
}

/** Run a subprocess in its own process group; kill the whole group on timeout. */
export function run(cmd, args, timeoutMs = 120_000) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], detached: true });
    let out = "", err = "", timedOut = false;
    const t = setTimeout(() => { timedOut = true; try { process.kill(-p.pid, "SIGKILL"); } catch {} }, timeoutMs);
    p.stdout.on("data", (d) => { out += d; });
    p.stderr.on("data", (d) => { err += d; if (err.length > 200_000) err = err.slice(-100_000); });
    p.on("close", (code) => { clearTimeout(t); resolve({ code, out, err, timedOut }); });
    p.on("error", (e) => { clearTimeout(t); resolve({ code: -1, out, err: String(e), timedOut }); });
  });
}

const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const rate = (r) => { if (!r || !r.includes("/")) return num(r); const [n, d] = r.split("/").map(Number); return d ? Math.round((n / d) * 1000) / 1000 : null; };

export async function probe(file) {
  const r = await run("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file], 60_000);
  if (r.code !== 0) throw new EngineError("FFPROBE_ERROR", "ffprobe could not read the source: " + r.err.slice(0, 300).replace(/https?:\/\/\S+/g, "<url>"));
  const j = JSON.parse(r.out);
  const v = j.streams?.find((s) => s.codec_type === "video" && s.disposition?.attached_pic !== 1);
  const a = j.streams?.find((s) => s.codec_type === "audio");
  let rotation = 0;
  const sd = v?.side_data_list?.find((x) => x.rotation !== undefined);
  if (sd) rotation = Number(sd.rotation);
  else if (v?.tags?.rotate) rotation = Number(v.tags.rotate);
  rotation = ((Math.round(rotation) % 360) + 360) % 360;
  const swap = rotation === 90 || rotation === 270;
  const dw = v ? (swap ? v.height : v.width) : null;
  const dh = v ? (swap ? v.width : v.height) : null;
  return {
    container_format: j.format?.format_name ?? null,
    duration: num(j.format?.duration) ?? num(v?.duration),
    file_size: num(j.format?.size),
    bitrate: num(j.format?.bit_rate),
    stream_count: j.streams?.length ?? 0,
    has_video: !!v,
    has_audio: !!a,
    width: v?.width ?? null,
    height: v?.height ?? null,
    rotation,
    display_width: dw,
    display_height: dh,
    orientation: !v ? null : dw > dh ? "landscape" : dw < dh ? "portrait" : "square",
    video_codec: v?.codec_name ?? null,
    video_profile: v?.profile ?? null,
    video_bitrate: num(v?.bit_rate),
    fps: rate(v?.avg_frame_rate) ?? rate(v?.r_frame_rate),
    pix_fmt: v?.pix_fmt ?? null,
    audio_codec: a?.codec_name ?? null,
    audio_bitrate: num(a?.bit_rate),
    audio_sample_rate: num(a?.sample_rate),
    audio_channels: a?.channels ?? null,
  };
}

const even = (x) => Math.max(2, Math.round(x / 2) * 2);

/** Rendition ladder by short side of the display frame. Never upscales. */
export function ladder(meta, maxHeight = 1080) {
  const { display_width: dw, display_height: dh } = meta;
  const shortSide = Math.min(dw, dh);
  const cap = Math.min(shortSide, maxHeight);
  let rungs = STANDARD_RUNGS.filter((h) => h <= cap);
  if (!rungs.length) rungs = [even(cap)]; // e.g. 240p source -> single 240p rendition
  const landscape = dw >= dh;
  return rungs.map((p) => {
    const w = landscape ? even((dw * p) / dh) : even(p);
    const h = landscape ? even(p) : even((dh * p) / dw);
    const ceiling = RUNG_MAX_KBPS[p] ?? Math.round(RUNG_MAX_KBPS[360] * (p / 360));
    // Don't let outputs exceed the source's own video bitrate (avoids size inflation).
    const srcK = meta.video_bitrate || meta.bitrate ? Math.round((meta.video_bitrate || meta.bitrate) / 1000) : null;
    const maxK = srcK ? Math.max(200, Math.min(ceiling, Math.round(srcK * 1.1))) : ceiling;
    return { name: `${p}p`, p, width: w, height: h, maxrate_kbps: maxK };
  });
}

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p))); else out.push(p);
  }
  return out;
}

async function verifyPlaylist(file, expectDuration) {
  const txt = await readFile(file, "utf8");
  if (!txt.startsWith("#EXTM3U") || !txt.includes("#EXT-X-ENDLIST")) throw new EngineError("HLS_INVALID", `invalid playlist ${path.basename(file)}`, 500);
  const segs = [...txt.matchAll(/#EXTINF:([\d.]+),\s*\n([^\n#]+)/g)];
  let dur = 0, bytes = 0, maxSeg = 0;
  for (const [, d, name] of segs) {
    const s = await stat(path.join(path.dirname(file), name.trim()));
    if (!s.size) throw new EngineError("HLS_INVALID", `empty segment ${name}`, 500);
    dur += Number(d); bytes += s.size; maxSeg = Math.max(maxSeg, Number(d));
  }
  if (!segs.length) throw new EngineError("HLS_INVALID", "no segments", 500);
  if (expectDuration && Math.abs(dur - expectDuration) > Math.max(1.5, expectDuration * 0.05))
    throw new EngineError("HLS_INVALID", `playlist duration ${dur.toFixed(2)}s != source ${expectDuration.toFixed(2)}s`, 500);
  return { segments: segs.length, duration: Math.round(dur * 1000) / 1000, max_segment_duration: maxSeg, bytes, measured_bitrate: Math.round((bytes * 8) / dur) };
}

/** Full pipeline on a local source file. Writes into outDir only. */
export async function processFile(src, outDir, cfg = settings(), log = () => {}) {
  const started = Date.now();
  const meta = await probe(src);
  if (!meta.has_video) throw new EngineError("NO_VIDEO_STREAM", "source has no video stream");
  if (!meta.duration || meta.duration <= 0) throw new EngineError("NO_DURATION", "source duration unknown");
  if (meta.duration > cfg.MAX_DURATION_SEC) throw new EngineError("TOO_LONG", `duration ${meta.duration}s exceeds limit`);
  const rungs = ladder(meta, cfg.MAX_OUTPUT_HEIGHT);
  const seg = cfg.HLS_SEGMENT_DURATION;
  const timeout = cfg.PROCESS_TIMEOUT_SEC * 1000;

  // 1) HLS ladder in one decode pass (autorotate applied by the decoder; rotation metadata dropped).
  const split = `[0:v]split=${rungs.length}${rungs.map((_, i) => `[s${i}]`).join("")}`;
  const scales = rungs.map((r, i) => `[s${i}]scale=${r.width}:${r.height}:flags=lanczos,setsar=1,format=yuv420p[o${i}]`);
  const args = ["-hide_banner", "-nostdin", "-y", "-i", src, "-filter_complex", [split, ...scales].join(";"), "-map_metadata", "-1"];
  rungs.forEach((r, i) => {
    args.push("-map", `[o${i}]`, `-c:v:${i}`, "libx264", `-maxrate:v:${i}`, `${r.maxrate_kbps}k`, `-bufsize:v:${i}`, `${r.maxrate_kbps * 2}k`);
    if (meta.has_audio) args.push("-map", "0:a:0");
  });
  args.push(
    "-preset", cfg.VIDEO_PRESET, "-crf", String(cfg.VIDEO_CRF), "-profile:v", "high",
    "-force_key_frames", `expr:gte(t,n_forced*${seg})`, "-sc_threshold", "0",
    "-threads", String(cfg.FFMPEG_THREADS), "-max_muxing_queue_size", "1024",
  );
  if (meta.has_audio) args.push("-c:a", "aac", "-b:a", cfg.AUDIO_BITRATE, "-ac", "2", "-ar", "48000");
  args.push(
    "-f", "hls", "-hls_time", String(seg), "-hls_playlist_type", "vod",
    "-hls_flags", "independent_segments", "-hls_segment_type", "mpegts",
    "-hls_segment_filename", path.join(outDir, "hls", "%v", "seg_%04d.ts"),
    "-master_pl_name", "master.m3u8",
    "-var_stream_map", rungs.map((r, i) => (meta.has_audio ? `v:${i},a:${i},name:${r.name}` : `v:${i},name:${r.name}`)).join(" "),
    path.join(outDir, "hls", "%v", "index.m3u8"),
  );
  log("encode_start", { renditions: rungs.map((r) => r.name) });
  const enc = await run("ffmpeg", args, timeout);
  if (enc.timedOut) throw new EngineError("TIMEOUT", "encoding exceeded time limit", 504);
  if (enc.code !== 0) throw new EngineError("FFMPEG_ERROR", enc.err.slice(-600), 500);

  // 2) Progressive MP4 = remux of the top rendition (no second encode).
  const top = rungs[rungs.length - 1];
  const mp4 = path.join(outDir, `${top.name}.mp4`);
  const mux = await run("ffmpeg", ["-hide_banner", "-nostdin", "-y", "-i", path.join(outDir, "hls", top.name, "index.m3u8"),
    "-c", "copy", ...(meta.has_audio ? ["-bsf:a", "aac_adtstoasc"] : []), "-movflags", "+faststart", mp4], timeout);
  if (mux.code !== 0) throw new EngineError("MP4_ERROR", mux.err.slice(-600), 500);

  // 3) Poster (top rendition size) + thumbnail (480 long side) from ~10% in.
  const at = Math.min(Math.max(meta.duration * 0.1, 0), Math.max(meta.duration - 0.5, 0)).toFixed(2);
  const poster = path.join(outDir, "poster.jpg");
  const thumb = path.join(outDir, "thumbnail.jpg");
  const tl = top.width >= top.height;
  for (const [file, vf] of [
    [poster, `scale=${top.width}:${top.height}:flags=lanczos`],
    // Thumbnail: 480px long side, never larger than the source frame.
    [thumb, tl ? `scale=${Math.min(480, top.width)}:-2:flags=lanczos` : `scale=-2:${Math.min(480, top.height)}:flags=lanczos`],
  ]) {
    const r = await run("ffmpeg", ["-hide_banner", "-nostdin", "-y", "-ss", at, "-i", src, "-frames:v", "1", "-vf", vf, "-q:v", "3", file], 120_000);
    if (r.code !== 0) throw new EngineError("IMAGE_ERROR", r.err.slice(-400), 500);
  }

  // 4) Verify every output with real measurements.
  const master = await readFile(path.join(outDir, "hls", "master.m3u8"), "utf8");
  const renditions = [];
  for (const r of rungs) {
    if (!master.includes(`${r.name}/index.m3u8`)) throw new EngineError("HLS_INVALID", `master missing ${r.name}`, 500);
    const pl = await verifyPlaylist(path.join(outDir, "hls", r.name, "index.m3u8"), meta.duration);
    const firstSeg = path.join(outDir, "hls", r.name, "seg_0000.ts");
    const sm = await probe(firstSeg);
    if (sm.video_codec !== "h264" || sm.width !== r.width || sm.height !== r.height)
      throw new EngineError("HLS_INVALID", `${r.name} segment is ${sm.video_codec} ${sm.width}x${sm.height}`, 500);
    const bw = master.match(new RegExp(`#EXT-X-STREAM-INF:([^\\n]*)\\n${r.name}/index\\.m3u8`))?.[1] ?? "";
    renditions.push({
      name: r.name, width: r.width, height: r.height, maxrate_kbps: r.maxrate_kbps,
      video_codec: sm.video_codec, audio_codec: sm.audio_codec,
      master_bandwidth: num(bw.match(/(?:^|,)BANDWIDTH=(\d+)/)?.[1]),
      master_resolution: bw.match(/RESOLUTION=(\d+x\d+)/)?.[1] ?? null,
      playlist: `hls/${r.name}/index.m3u8`, ...pl,
    });
  }
  const mp4m = await probe(mp4);
  if (mp4m.video_codec !== "h264" || mp4m.display_width !== top.width || Math.abs(mp4m.duration - meta.duration) > 1.5)
    throw new EngineError("MP4_INVALID", "mp4 verification failed", 500);
  const img = async (f) => { const m = await probe(f); return { width: m.width, height: m.height, size: (await stat(f)).size }; };
  const files = await walk(outDir);
  let total = 0; for (const f of files) total += (await stat(f)).size;
  const mp4Size = (await stat(mp4)).size;
  const hlsBytes = renditions.reduce((s, r) => s + r.bytes, 0);

  return {
    source: meta,
    settings: { crf: cfg.VIDEO_CRF, preset: cfg.VIDEO_PRESET, audio_bitrate: cfg.AUDIO_BITRATE, hls_segment_duration: seg, max_output_height: cfg.MAX_OUTPUT_HEIGHT },
    renditions,
    hls: { master: "hls/master.m3u8", total_segment_bytes: hlsBytes },
    mp4: { path: path.basename(mp4), size: mp4Size, width: mp4m.width, height: mp4m.height, video_codec: mp4m.video_codec, audio_codec: mp4m.audio_codec, bitrate: mp4m.bitrate, duration: mp4m.duration },
    poster: { path: "poster.jpg", ...(await img(poster)) },
    thumbnail: { path: "thumbnail.jpg", ...(await img(thumb)) },
    sizes: {
      original_bytes: meta.file_size,
      mp4_bytes: mp4Size,
      all_outputs_bytes: total,
      mp4_vs_original_pct: meta.file_size ? Math.round((mp4Size / meta.file_size) * 1000) / 10 : null,
    },
    files: files.map((f) => path.relative(outDir, f)).sort(),
    processing_ms: Date.now() - started,
  };
}
