import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
export async function authorizeMessageObject(client: SupabaseClient, userId: string, body: {op:string;bucket:string;path:string;fileSize?:number;contentType?:string}) {
  if (!['message-images','message-voice','message-files'].includes(body.bucket) || !body.path || body.path.split('/').some(p=>!p||p==='.'||p==='..') || /[%\\\x00-\x1f]/.test(body.path)) return false;
  if (body.op==='download') {
    const {data,error}=await client.rpc('messaging_attachment_allowed',{p_bucket:body.bucket,p_path:body.path});
    return !error && data===true;
  }
  if (body.op!=='upload') return false;
  const [owner,conversation,filename,...rest]=body.path.split('/');
  if(owner!==userId||rest.length||!/^[a-f0-9-]{36}$/i.test(conversation)||!filename||/\.(exe|js|html?|svg|bat|cmd|sh|php|msi)$/i.test(filename))return false;
  if(!Number.isSafeInteger(body.fileSize)||Number(body.fileSize)<=0||Number(body.fileSize)>52428800||!body.contentType||!/^(image\/(jpeg|png|webp|gif|heic|heif)|video\/(mp4|webm|quicktime)|audio\/(webm|mp4|ogg|mpeg|wav)|application\/(pdf|msword|vnd\.|zip|octet-stream)|text\/plain)/i.test(body.contentType))return false;
  const {data:participants,error}=await client.from('conversation_participants').select('user_id,conversations!inner(is_group)').eq('conversation_id',conversation);
  if(error||participants?.length!==2||!participants.some(p=>p.user_id===userId))return false;
  const other=participants.find(p=>p.user_id!==userId);if(!other)return false;
  const {data:allowed,error:permissionError}=await client.rpc('can_message_user',{target_user_id:other.user_id});
  return !permissionError&&allowed===true;
}