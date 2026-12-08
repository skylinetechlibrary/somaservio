// Resumable multipart R2 uploader.
// - Splits files into PART_SIZE chunks
// - Persists uploadId + completed parts in localStorage (keyed by file fingerprint)
// - Supports pause / resume / cancel and auto-resume after reload
import { supabase } from "@/integrations/supabase/client";
import { r2PublicUrl, type R2Bucket } from "./r2";
import type { UploadProgress } from "./r2-upload";

export const PART_SIZE = 8 * 1024 * 1024; // 8 MiB
export const MULTIPART_THRESHOLD = 16 * 1024 * 1024; // switch to multipart >16 MiB

interface PersistedState {
  bucket: R2Bucket;
  path: string;
  uploadId: string;
  fingerprint: string;
  parts: { partNumber: number; etag: string }[];
  totalSize: number;
  partSize: number;
  contentType: string;
  createdAt: number;
}

const LS_PREFIX = "r2mp:";
const lsKey = (fp: string) => `${LS_PREFIX}${fp}`;

export function loadPersisted(fingerprint: string): PersistedState | null {
  try { const raw = localStorage.getItem(lsKey(fingerprint)); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function savePersisted(s: PersistedState) {
  try { localStorage.setItem(lsKey(s.fingerprint), JSON.stringify(s)); } catch {}
}
function clearPersisted(fingerprint: string) {
  try { localStorage.removeItem(lsKey(fingerprint)); } catch {}
}

/** Cheap fingerprint that doesn't require hashing the whole file. */
export function fileFingerprint(file: File, bucket: string, path: string) {
  return `${bucket}|${path}|${file.size}|${file.lastModified}|${file.name}`;
}

async function invoke<T>(body: any): Promise<T> {
  const { data, error } = await supabase.functions.invoke("r2-multipart", { body });
  if (error) throw error;
  return data as T;
}

export interface MultipartHandle {
  promise: Promise<{ path: string; publicUrl: string }>;
  pause: () => void;
  resume: () => void;
  cancel: () => Promise<void>;
  isPaused: () => boolean;
}

export function startResumableUpload(opts: {
  bucket: R2Bucket;
  path: string;
  file: File;
  contentType?: string;
  partSize?: number;
  concurrency?: number;
  onProgress?: (p: UploadProgress) => void;
  onState?: (state: "creating" | "uploading" | "paused" | "completing" | "ready" | "failed" | "cancelled") => void;
}): MultipartHandle {
  const partSize = opts.partSize ?? PART_SIZE;
  const concurrency = Math.max(1, Math.min(opts.concurrency ?? 3, 6));
  const contentType = opts.contentType || opts.file.type || "application/octet-stream";
  const fingerprint = fileFingerprint(opts.file, opts.bucket, opts.path);

  let paused = false;
  let cancelled = false;
  const inflight = new Set<XMLHttpRequest>();
  const start = Date.now();
  let bytesAtResume = 0;
  let resumeMark = start;

  const waitWhilePaused = async () => {
    while (paused && !cancelled) await new Promise((r) => setTimeout(r, 200));
  };

  const promise = (async () => {
    opts.onState?.("creating");
    let state = loadPersisted(fingerprint);
    if (!state) {
      const { uploadId } = await invoke<{ uploadId: string }>({
        op: "create", bucket: opts.bucket, path: opts.path, contentType, size: opts.file.size,
      });
      state = {
        bucket: opts.bucket, path: opts.path, uploadId, fingerprint,
        parts: [], totalSize: opts.file.size, partSize, contentType, createdAt: Date.now(),
      };
      savePersisted(state);
    } else {
      // Reconcile with server (handles cross-device or cleared localStorage).
      try {
        const { parts } = await invoke<{ parts: { partNumber: number; etag: string; size: number }[] }>({
          op: "list-parts", bucket: opts.bucket, path: opts.path, uploadId: state.uploadId,
        });
        const merged = new Map<number, string>();
        for (const p of state.parts) merged.set(p.partNumber, p.etag);
        for (const p of parts) merged.set(p.partNumber, p.etag);
        state.parts = Array.from(merged.entries()).map(([partNumber, etag]) => ({ partNumber, etag }));
        savePersisted(state);
      } catch { /* server may have expired the upload; we'll fail on first PUT and recreate */ }
    }

    const totalParts = Math.ceil(opts.file.size / partSize);
    const doneSet = new Set(state.parts.map((p) => p.partNumber));
    bytesAtResume = state.parts.length * partSize;
    resumeMark = Date.now();

    opts.onState?.("uploading");

    const pending = [] as number[];
    for (let i = 1; i <= totalParts; i++) if (!doneSet.has(i)) pending.push(i);

    // Sign URLs in batches of 50.
    const urlMap = new Map<number, string>();
    for (let i = 0; i < pending.length; i += 50) {
      const batch = pending.slice(i, i + 50);
      const { urls } = await invoke<{ urls: Record<number, string> }>({
        op: "sign-parts", bucket: opts.bucket, path: opts.path, uploadId: state.uploadId, partNumbers: batch,
      });
      for (const n of batch) urlMap.set(n, urls[n]);
    }

    let loadedExtra = 0; // bytes uploaded *this session* in completed parts
    const partProgress = new Map<number, number>();

    const emitProgress = () => {
      const inflightBytes = Array.from(partProgress.values()).reduce((a, b) => a + b, 0);
      const loaded = bytesAtResume + loadedExtra + inflightBytes;
      const elapsed = Math.max(0.001, (Date.now() - resumeMark) / 1000);
      const sessionBytes = loadedExtra + inflightBytes;
      const speed = sessionBytes / elapsed;
      const remaining = Math.max(0, opts.file.size - loaded);
      const eta = speed > 0 ? remaining / speed : 0;
      opts.onProgress?.({
        loaded: Math.min(loaded, opts.file.size),
        total: opts.file.size,
        percent: (Math.min(loaded, opts.file.size) / opts.file.size) * 100,
        speedBps: speed,
        etaSec: eta,
      });
    };

    const uploadPart = (partNumber: number) => new Promise<void>((resolve, reject) => {
      if (cancelled) return reject(new Error("cancelled"));
      const startByte = (partNumber - 1) * partSize;
      const endByte = Math.min(startByte + partSize, opts.file.size);
      const blob = opts.file.slice(startByte, endByte);
      const xhr = new XMLHttpRequest();
      inflight.add(xhr);
      xhr.open("PUT", urlMap.get(partNumber)!, true);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) { partProgress.set(partNumber, e.loaded); emitProgress(); }
      };
      xhr.onload = () => {
        inflight.delete(xhr);
        partProgress.delete(partNumber);
        if (xhr.status >= 200 && xhr.status < 300) {
          const etag = xhr.getResponseHeader("ETag") || xhr.getResponseHeader("etag") || "";
          state!.parts.push({ partNumber, etag });
          state!.parts.sort((a, b) => a.partNumber - b.partNumber);
          savePersisted(state!);
          loadedExtra += (endByte - startByte);
          emitProgress();
          resolve();
        } else {
          reject(new Error(`Part ${partNumber} failed (${xhr.status})`));
        }
      };
      xhr.onerror = () => { inflight.delete(xhr); partProgress.delete(partNumber); reject(new Error(`Part ${partNumber} network error`)); };
      xhr.onabort = () => { inflight.delete(xhr); partProgress.delete(partNumber); reject(new Error("aborted")); };
      xhr.send(blob);
    });

    // Worker pool
    const queue = [...pending];
    const runWorker = async () => {
      while (queue.length) {
        if (cancelled) throw new Error("cancelled");
        await waitWhilePaused();
        const n = queue.shift();
        if (n == null) return;
        let attempt = 0;
        while (true) {
          try { await uploadPart(n); break; }
          catch (e: any) {
            if (cancelled) throw e;
            if (e.message === "aborted") {
              // paused mid-flight — requeue and wait
              queue.unshift(n);
              await waitWhilePaused();
              if (cancelled) throw new Error("cancelled");
              continue;
            }
            attempt++;
            if (attempt >= 4) throw e;
            await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
          }
        }
      }
    };

    try {
      await Promise.all(Array.from({ length: concurrency }, runWorker));
    } catch (e: any) {
      if (cancelled) { opts.onState?.("cancelled"); throw new Error("cancelled"); }
      opts.onState?.("failed");
      throw e;
    }

    opts.onState?.("completing");
    await invoke({ op: "complete", bucket: opts.bucket, path: opts.path, uploadId: state.uploadId, parts: state.parts });
    clearPersisted(fingerprint);
    opts.onState?.("ready");
    return { path: opts.path, publicUrl: r2PublicUrl(opts.bucket, opts.path) };
  })();

  return {
    promise,
    pause: () => {
      if (paused || cancelled) return;
      paused = true;
      opts.onState?.("paused");
      for (const x of inflight) { try { x.abort(); } catch {} }
    },
    resume: () => {
      if (!paused || cancelled) return;
      paused = false;
      resumeMark = Date.now();
      bytesAtResume += 0; // session counter restarts; loadedExtra retained
      opts.onState?.("uploading");
    },
    cancel: async () => {
      cancelled = true;
      paused = false;
      for (const x of inflight) { try { x.abort(); } catch {} }
      const s = loadPersisted(fingerprint);
      if (s) {
        try { await invoke({ op: "abort", bucket: s.bucket, path: s.path, uploadId: s.uploadId }); } catch {}
        clearPersisted(fingerprint);
      }
      opts.onState?.("cancelled");
    },
    isPaused: () => paused,
  };
}
