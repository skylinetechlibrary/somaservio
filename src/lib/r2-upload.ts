// XHR-based R2 uploader with progress, speed, ETA, abort, retry, and SHA-256 hashing.
import { supabase } from "@/integrations/supabase/client";
import { r2PublicUrl, type R2Bucket } from "./r2";

export interface UploadProgress {
  loaded: number;
  total: number;
  percent: number;
  speedBps: number;
  etaSec: number;
}

export interface UploadHandle {
  promise: Promise<{ path: string; publicUrl: string }>;
  abort: () => void;
}

async function presignUpload(bucket: R2Bucket, path: string) {
  const { data, error } = await supabase.functions.invoke("r2-presign", {
    body: { op: "upload", bucket, path, expiresIn: 3600 },
  });
  if (error) throw error;
  return data as { url: string; key: string };
}

export function startR2Upload(opts: {
  bucket: R2Bucket;
  path: string;
  file: File | Blob;
  contentType?: string;
  onProgress?: (p: UploadProgress) => void;
}): UploadHandle {
  const xhr = new XMLHttpRequest();
  let aborted = false;

  const promise = (async () => {
    const { url } = await presignUpload(opts.bucket, opts.path);
    if (aborted) throw new Error("aborted");

    return await new Promise<{ path: string; publicUrl: string }>((resolve, reject) => {
      const start = Date.now();
      xhr.open("PUT", url, true);
      xhr.setRequestHeader("Content-Type", opts.contentType || (opts.file as File).type || "application/octet-stream");
      xhr.upload.onprogress = (e) => {
        if (!e.lengthComputable) return;
        const elapsed = Math.max(0.001, (Date.now() - start) / 1000);
        const speed = e.loaded / elapsed;
        const eta = speed > 0 ? (e.total - e.loaded) / speed : 0;
        opts.onProgress?.({
          loaded: e.loaded,
          total: e.total,
          percent: (e.loaded / e.total) * 100,
          speedBps: speed,
          etaSec: eta,
        });
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({ path: opts.path, publicUrl: r2PublicUrl(opts.bucket, opts.path) });
        } else {
          reject(new Error(`R2 upload failed (${xhr.status}): ${xhr.responseText.slice(0, 200)}`));
        }
      };
      xhr.onerror = () => reject(new Error("Network error during upload"));
      xhr.onabort = () => reject(new Error("aborted"));
      xhr.send(opts.file);
    });
  })();

  return { promise, abort: () => { aborted = true; try { xhr.abort(); } catch {} } };
}

export async function sha256Hex(file: File | Blob): Promise<string> {
  const buf = await file.arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function formatBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  return `${(b / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function formatEta(sec: number) {
  if (!isFinite(sec) || sec <= 0) return "—";
  if (sec < 60) return `${Math.ceil(sec)}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ${Math.ceil(sec % 60)}s`;
  return `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m`;
}
