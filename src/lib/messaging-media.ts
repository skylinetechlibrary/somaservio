import { supabase } from '@/integrations/supabase/client';
import { attachmentError, attachmentMime } from './messaging-rules';
import { peaksFromSamples } from './voice-waveform';
import { getAudioContext } from './chat-sounds';

export function privateMediaLocation(value: string): { bucket: string; path: string } | null {
  const match = value.match(/(?:r2:\/\/|\/r2-public\/|\/object\/(?:public|sign)\/)(message-(?:images|voice|files))\/(.+?)(?:\?|$)/);
  return match ? { bucket: match[1], path: decodeURIComponent(match[2]) } : null;
}

/** Reads the JSON error a function returned, so people see the real reason instead of a generic failure. */
async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
  const context = (error as { context?: Response })?.context;
  if (context && typeof context.json === 'function') {
    try { const body = await context.clone().json(); if (body?.error) return String(body.error); } catch { /* not JSON */ }
  }
  return fallback;
}

/** Short-lived signed address for a private attachment. Never shown to people; only used to fetch the file. */
export async function resolveMessageMedia(value: string): Promise<string> {
  const location = privateMediaLocation(value);
  if (!location) throw new Error('Private attachment location unavailable');
  const { data, error } = await supabase.functions.invoke('r2-presign', { body: { op: 'download', ...location, expiresIn: 300 } });
  if (error) throw new Error(await functionErrorMessage(error, 'Attachment unavailable'));
  if (data?.url) return data.url;
  const { data: legacy, error: legacyError } = await supabase.storage.from(location.bucket).createSignedUrl(location.path, 300);
  if (legacyError || !legacy?.signedUrl) throw new Error('Attachment unavailable');
  return legacy.signedUrl;
}

const MAX_CACHED = 60;
const blobs = new Map<string, Promise<Blob>>();
const objectUrls = new Map<string, Promise<string>>();
const peaks = new Map<string, Promise<number[]>>();
function remember<T>(map: Map<string, Promise<T>>, key: string, make: () => Promise<T>): Promise<T> {
  const existing = map.get(key);
  if (existing) return existing;
  const created = make().catch(error => { map.delete(key); throw error; });
  map.set(key, created);
  if (map.size > MAX_CACHED) map.delete(map.keys().next().value as string);
  return created;
}

/** Downloads a private attachment into memory through a signed address. */
export function messageMediaBlob(value: string): Promise<Blob> {
  return remember(blobs, value, async () => {
    const response = await fetch(await resolveMessageMedia(value));
    if (!response.ok) throw new Error('Attachment unavailable');
    return response.blob();
  });
}

/** Local in-page address for a private attachment, so the storage location never appears in the page or a new tab. */
export function messageMediaObjectUrl(value: string): Promise<string> {
  return remember(objectUrls, value, async () => URL.createObjectURL(await messageMediaBlob(value)));
}

/** Waveform measured from the recorded audio itself. */
export function messageVoicePeaks(value: string): Promise<number[]> {
  return remember(peaks, value, async () => {
    const ctx = getAudioContext();
    if (!ctx) throw new Error('Audio decoding unavailable');
    const buffer = await (await messageMediaBlob(value)).arrayBuffer();
    const audio = await new Promise<AudioBuffer>((resolve, reject) => {
      const result = ctx.decodeAudioData(buffer, resolve, reject);
      if (result && typeof result.then === 'function') result.then(resolve, reject);
    });
    return peaksFromSamples(audio.getChannelData(0));
  });
}

/** Saves an attachment to the device without opening a new window. */
export async function downloadMessageMedia(value: string, fileName: string): Promise<void> {
  const blob = await messageMediaBlob(value);
  const file = new File([blob], fileName, { type: blob.type || 'application/octet-stream' });
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: fileName }); return; }
    catch (error) { if ((error as DOMException).name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function uploadMessageMedia(file: File, conversation: string, progress: (value: number) => void): Promise<string> {
  const invalid = attachmentError(file); if (invalid) throw new Error(invalid);
  const { data: { user } } = await supabase.auth.getUser(); if (!user) throw new Error('Login required');
  const contentType = attachmentMime(file);
  const bucket = contentType.startsWith('image/') ? 'message-images' : contentType.startsWith('audio/') ? 'message-voice' : 'message-files';
  const path = `${user.id}/${conversation}/${crypto.randomUUID()}.${file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '') || 'bin'}`;
  const { data, error } = await supabase.functions.invoke('r2-presign', { body: { op: 'upload', bucket, path, contentType, fileSize: file.size, expiresIn: 300 } });
  if (error || !data?.url) {
    const reason = await functionErrorMessage(error, 'Unable to authorize upload');
    throw new Error(/access denied/i.test(reason) ? 'You can send files to this person once one of you follows the other.' : reason);
  }
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest(); xhr.open('PUT', data.url); xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = event => { if (event.lengthComputable) progress(Math.round(event.loaded / event.total * 100)); };
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('Upload failed'));
    xhr.onerror = () => reject(new Error('Upload interrupted')); xhr.send(file);
  });
  return `r2://${bucket}/${path}`;
}
