import { supabase } from '@/integrations/supabase/client';
import { attachmentError } from './messaging-rules';
export function privateMediaLocation(value: string): { bucket: string; path: string } | null {
  const match = value.match(/(?:r2:\/\/|\/r2-public\/|\/object\/(?:public|sign)\/)(message-(?:images|voice|files))\/(.+?)(?:\?|$)/);
  return match ? { bucket: match[1], path: decodeURIComponent(match[2]) } : null;
}
export async function resolveMessageMedia(value: string): Promise<string> {
  const location = privateMediaLocation(value);
  if (!location) throw new Error('Private attachment location unavailable');
  const { data, error } = await supabase.functions.invoke('r2-presign', { body: { op: 'download', ...location, expiresIn: 300 } });
  if (error) throw error;
  if (data?.url) return data.url;
  const { data: legacy, error: legacyError } = await supabase.storage.from(location.bucket).createSignedUrl(location.path,300);
  if (legacyError || !legacy?.signedUrl) throw new Error('Attachment unavailable');
  return legacy.signedUrl;
}
export async function uploadMessageMedia(file: File, conversation: string, progress: (value: number) => void): Promise<string> {
  const invalid = attachmentError(file); if (invalid) throw new Error(invalid);
  const { data: { user } } = await supabase.auth.getUser(); if (!user) throw new Error('Login required');
  const bucket = file.type.startsWith('image/') ? 'message-images' : file.type.startsWith('audio/') ? 'message-voice' : 'message-files';
  const path = `${user.id}/${conversation}/${crypto.randomUUID()}.${file.name.split('.').pop()?.replace(/[^a-z0-9]/gi,'') || 'bin'}`;
  const { data, error } = await supabase.functions.invoke('r2-presign',{ body: { op:'upload',bucket,path,contentType:file.type,fileSize:file.size,expiresIn:300 } });
  if (error || !data?.url) throw new Error('Unable to authorize upload');
  await new Promise<void>((resolve,reject) => {
    const xhr = new XMLHttpRequest(); xhr.open('PUT',data.url); xhr.setRequestHeader('Content-Type',file.type);
    xhr.upload.onprogress = event => { if(event.lengthComputable) progress(Math.round(event.loaded/event.total*100)); };
    xhr.onload = () => xhr.status>=200 && xhr.status<300 ? resolve() : reject(new Error('Upload failed'));
    xhr.onerror = () => reject(new Error('Upload interrupted')); xhr.send(file);
  });
  return `r2://${bucket}/${path}`;
}