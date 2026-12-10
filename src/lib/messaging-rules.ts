export const MESSAGE_PAGE_SIZE = 50;
export const ATTACHMENT_MAX_BYTES = 50 * 1024 * 1024;
export const ATTACHMENT_MAX_COUNT = 10;
const PERMITTED_MIME = /^(image\/(jpeg|png|webp|gif|heic|heif)|video\/(mp4|webm|quicktime)|audio\/(webm|mp4|ogg|mpeg|wav)|application\/(pdf|msword|vnd\.|zip|octet-stream)|text\/plain)/i;
const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain', zip: 'application/zip', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  gif: 'image/gif', heic: 'image/heic', heif: 'image/heif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
  m4a: 'audio/mp4', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav',
};
const MIME_ALIASES: Record<string, string> = {
  'application/x-zip-compressed': 'application/zip', 'application/x-zip': 'application/zip', 'image/jpg': 'image/jpeg',
  'audio/x-m4a': 'audio/mp4', 'audio/m4a': 'audio/mp4', 'audio/mp3': 'audio/mpeg', 'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav',
};
/** Browsers report empty or vendor-specific types for many documents; resolve a permitted type from the name when possible. */
export function attachmentMime(file: { name: string; type: string }): string {
  const type = (file.type || '').trim();
  const alias = MIME_ALIASES[type.split(';')[0].toLowerCase()];
  const byExtension = MIME_BY_EXTENSION[file.name.split('.').pop()?.toLowerCase() || ''];
  return [type, alias, byExtension].find((candidate): candidate is string => !!candidate && PERMITTED_MIME.test(candidate)) || type;
}
export function attachmentError(file: { size: number; name: string; type: string }): string | null {
  if (file.size <= 0 || file.size > ATTACHMENT_MAX_BYTES) return 'Files must be between 1 byte and 50 MB';
  if (/\.(exe|js|html?|svg|bat|cmd|sh|php|msi)$/i.test(file.name)) return 'This file type is not permitted';
  if (!PERMITTED_MIME.test(attachmentMime(file))) return 'This file type is not permitted';
  return null;
}
export function mergeMessages<T extends { id: string; created_at: string }>(existing: T[], incoming: T[]): T[] {
  const byId = new Map(existing.map(message => [message.id, message]));
  incoming.forEach(message => byId.set(message.id, message));
  return [...byId.values()].sort((a,b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}
export function sortConversationsByRecent<T extends { id: string; created_at: string; updated_at: string; last_message?: { created_at: string } }>(conversations: T[]): T[] {
  const activity = (conversation: T) => conversation.last_message?.created_at || conversation.updated_at || conversation.created_at;
  return [...conversations].sort((a, b) => activity(b).localeCompare(activity(a)) || b.id.localeCompare(a.id));
}
export function recordingMime(supported: (type: string) => boolean): string | undefined {
  return ['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(supported);
}
export function messageStatus(message: { pending?: boolean; failed?: boolean; is_read?: boolean; delivered_at?: string | null; read_by?: unknown[] }) {
  return message.failed ? 'failed' : message.pending ? 'sending' : message.is_read || message.read_by?.length ? 'read' : message.delivered_at ? 'delivered' : 'sent';
}
/** Plain-language reason for a refused send, based on the database's error text. */
export function sendFailureReason(message: string | undefined): string {
  if (/permission required|blocked/i.test(message || '')) return 'You can message this person once one of you follows the other.';
  if (/attachment|upload/i.test(message || '')) return 'The attachment could not be sent. Please try again.';
  return 'Message not sent. Retry from its menu.';
}
/** Horizontal swipe distance (px) that triggers reply. */
export const SWIPE_REPLY_THRESHOLD = 56;
export function swipeReplyOffset(dx: number, dy: number): number | null {
  if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) return null;
  return Math.max(0, Math.min(80, dx));
}
