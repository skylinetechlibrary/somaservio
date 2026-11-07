export const MESSAGE_PAGE_SIZE = 50;
export const ATTACHMENT_MAX_BYTES = 50 * 1024 * 1024;
export const ATTACHMENT_MAX_COUNT = 10;
export function attachmentError(file: { size: number; name: string; type: string }): string | null {
  if (file.size <= 0 || file.size > ATTACHMENT_MAX_BYTES) return 'Files must be between 1 byte and 50 MB';
  if (/\.(exe|js|html?|svg|bat|cmd|sh|php|msi)$/i.test(file.name)) return 'This file type is not permitted';
  if (!/^(image\/(jpeg|png|webp|gif|heic|heif)|video\/(mp4|webm|quicktime)|audio\/(webm|mp4|ogg|mpeg|wav)|application\/(pdf|msword|vnd\.|zip|octet-stream)|text\/plain)/i.test(file.type)) return 'This file type is not permitted';
  return null;
}
export function mergeMessages<T extends { id: string; created_at: string }>(existing: T[], incoming: T[]): T[] {
  const byId = new Map(existing.map(message => [message.id, message]));
  incoming.forEach(message => byId.set(message.id, message));
  return [...byId.values()].sort((a,b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}
export function recordingMime(supported: (type: string) => boolean): string | undefined {
  return ['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(supported);
}
export function messageStatus(message: { pending?: boolean; failed?: boolean; is_read?: boolean; delivered_at?: string | null; read_by?: unknown[] }) {
  return message.failed ? 'failed' : message.pending ? 'sending' : message.is_read || message.read_by?.length ? 'read' : message.delivered_at ? 'delivered' : 'sent';
}