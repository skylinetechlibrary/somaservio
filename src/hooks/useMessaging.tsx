import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { decryptMessage } from '@/lib/encryption';
import { mergeMessages, MESSAGE_PAGE_SIZE, sendFailureReason, sortConversationsByRecent } from '@/lib/messaging-rules';
import { toast } from 'sonner';
export interface ChatIdentity { first_name: string; last_name: string; avatar_url?: string; email?: string; username?: string; is_verified?: boolean }
export interface Message {
 id:string; conversation_id:string; sender_id:string; receiver_id?:string; content:string; encrypted_content?:string; is_encrypted:boolean;
 message_type:'text'|'image'|'voice'|'file'|'share'; media_url?:string; file_name?:string; file_size?:number; voice_duration?:number; created_at:string;
 edited_at?:string; deleted_for_everyone:boolean; deleted_by?:string[]; sender?:ChatIdentity; reply_to_id?:string; reply_preview?:{id:string;content:string;message_type:string}; forwarded?:boolean; delivered_at?:string; is_read?:boolean; pending?:boolean; failed?:boolean;
 reactions?:Array<{id:string;user_id:string;reaction:string;user?:ChatIdentity}>; read_by?:Array<{user_id:string;read_at:string}>;
}
export interface Conversation { id:string; name?:string; is_group:boolean; avatar_url?:string; created_at:string; updated_at:string; participants:Array<{id:string;user_id:string;is_admin:boolean;is_muted:boolean;user?:ChatIdentity}>; last_message?:Message; unread_count?:number }
async function decode(rows: Message[]) { return Promise.all(rows.map(async row => ({...row,content:row.is_encrypted && row.encrypted_content ? await decryptMessage(row.encrypted_content):row.content}))); }
export const useMessaging = () => {
 const [conversations,setConversations]=useState<Conversation[]>([]),[currentConversation,setCurrentConversation]=useState<string|null>(null),[messages,setMessages]=useState<Message[]>([]),[loading,setLoading]=useState(false),[hasOlder,setHasOlder]=useState(false),[hasMoreConversations,setHasMoreConversations]=useState(false);
 const selected=useRef(currentConversation); selected.current=currentConversation;
 const messageRef=useRef(messages);messageRef.current=messages;
 const conversationRef=useRef(conversations);conversationRef.current=conversations;
 const userRef=useRef<string|null>(null); const [userId,setUserId]=useState<string|null>(null);
 const sending=useRef(new Set<string>()); const acked=useRef(new Set<string>());
 const searchRef=useRef(''); const requestVersion=useRef(0);
 const refreshConversations=useCallback(async (older=false,id?:string) => {
  const last=older?conversationRef.current.at(-1):undefined;
  const {data,error}=await supabase.rpc('messaging_conversations',{p_before:last?.updated_at,p_before_id:last?.id,p_limit:30,p_id:id});
  if(error) {toast.error('Unable to load chats');return;}
  const rows=await Promise.all((data as unknown as Conversation[]).map(async c=>({...c,last_message:c.last_message?(await decode([c.last_message]))[0]:undefined})));
  setConversations(prev=>sortConversationsByRecent(older || id ? [...new Map([...prev,...rows].map(c=>[c.id,c])).values()] : rows));
  if(!id)setHasMoreConversations(rows.length===30);
 },[]);
 const fetchMessages=useCallback(async (id:string,older=false,search?:string) => {
  const version=++requestVersion.current;
  if(search!==undefined)searchRef.current=search;
  const query=searchRef.current;
  setLoading(true);const first=older?messageRef.current[0]:undefined;
  const {data,error}=await supabase.rpc('messaging_history',{p_conversation:id,p_before:first?.created_at,p_before_id:first?.id,p_limit:MESSAGE_PAGE_SIZE,p_search:query||undefined});
  if(selected.current!==id||version!==requestVersion.current)return;
  setLoading(false); if(error){toast.error('Unable to load messages');return;}
  const rows=await decode(data as unknown as Message[]); if(selected.current!==id||version!==requestVersion.current)return;
  setMessages(prev=>older?mergeMessages(prev,rows):search!==undefined?rows:mergeMessages(prev,rows).filter(m=>!m.deleted_by?.includes(userRef.current||'')));
  if(older||search!==undefined||!messageRef.current.length)setHasOlder(!query && rows.length===MESSAGE_PAGE_SIZE);
 },[]);
 const acknowledge=useCallback(async (id:string,ids:string[],read:boolean) => {
  const fresh=ids.filter(mid=>!acked.current.has(`${mid}:${read}`));if(!fresh.length)return;
  const {error}=await supabase.rpc('messaging_ack',{p_conversation:id,p_ids:fresh.slice(0,100),p_read:read});
  if(!error){fresh.slice(0,100).forEach(mid=>acked.current.add(`${mid}:${read}`));if(read)setConversations(prev=>prev.map(c=>c.id===id?{...c,unread_count:0}:c));}
 },[]);
 const sendMessage=async(conversationId:string,content:string,type:Message['message_type']='text',mediaUrl?:string,fileName?:string,fileSize?:number,voiceDuration?:number,replyId?:string,forwarded=false,retryId?:string) => {
  const uid=userRef.current;if(!uid)throw new Error('Login required');
  const id=retryId||crypto.randomUUID();if(sending.current.has(id))return;sending.current.add(id);
  const c=conversationRef.current.find(c=>c.id===conversationId);const self=c?.participants.find(p=>p.user_id===uid)?.user;
  const optimistic:Message={id,conversation_id:conversationId,sender_id:uid,content,is_encrypted:false,message_type:type,media_url:mediaUrl,file_name:fileName,file_size:fileSize,voice_duration:voiceDuration,reply_to_id:replyId,forwarded,created_at:new Date().toISOString(),deleted_for_everyone:false,pending:true,sender:self};
  if(selected.current===conversationId)setMessages(prev=>mergeMessages(prev,[optimistic]));
  try {
   const {data,error}=await supabase.rpc('messaging_send',{p_id:id,p_conversation:conversationId,p_content:content,p_type:type,p_media:mediaUrl,p_name:fileName,p_size:fileSize,p_duration:voiceDuration,p_reply:replyId,p_forwarded:forwarded});
   if(error)throw error;
   const confirmed={...(data as unknown as Message),sender:self,pending:false,failed:false};
   if(selected.current===conversationId)setMessages(prev=>mergeMessages(prev,[confirmed]));
   void refreshConversations(false,conversationId);
  }catch(error){if(selected.current===conversationId)setMessages(prev=>prev.map(m=>m.id===id?{...m,pending:false,failed:true}:m));toast.error(sendFailureReason((error as {message?:string})?.message));throw error;}finally{sending.current.delete(id);}
 };
 const retryMessage=async(m:Message)=>sendMessage(m.conversation_id,m.content,m.message_type,m.media_url,m.file_name,m.file_size,m.voice_duration,m.reply_to_id,m.forwarded,m.id);
 const mutate=async(operation:PromiseLike<{error:unknown}>)=>{const {error}=await operation;if(error){toast.error('Unable to save this change');return;}if(selected.current)void fetchMessages(selected.current);};
 const addReaction=async(id:string,reaction:string)=>{if(userRef.current)await mutate(supabase.from('message_reactions').upsert({message_id:id,user_id:userRef.current,reaction},{onConflict:'message_id,user_id,reaction',ignoreDuplicates:true}));};
 const removeReaction=async(id:string,reaction:string)=>{if(userRef.current)await mutate(supabase.from('message_reactions').delete().eq('message_id',id).eq('user_id',userRef.current).eq('reaction',reaction));};
 const editMessage=async(id:string,content:string)=>{await mutate(supabase.from('messages').update({content,encrypted_content:null,is_encrypted:false}).eq('id',id).eq('sender_id',userRef.current||''));};
 const deleteMessage=async(id:string,everyone=false)=>{const {error}=await (everyone?supabase.from('messages').update({deleted_for_everyone:true}).eq('id',id).eq('sender_id',userRef.current||''):supabase.rpc('messaging_hide',{p_message:id}));if(error){toast.error('Unable to delete message');return;}setMessages(prev=>everyone?prev.map(m=>m.id===id?{...m,deleted_for_everyone:true}:m):prev.filter(m=>m.id!==id));if(selected.current)void refreshConversations(false,selected.current);};
 const blockUser=async(id:string)=>{if(userRef.current)await mutate(supabase.from('blocked_users').upsert({blocker_id:userRef.current,blocked_id:id},{onConflict:'blocker_id,blocked_id',ignoreDuplicates:true}));};
 const unblockUser=async(id:string)=>{if(userRef.current)await mutate(supabase.from('blocked_users').delete().eq('blocker_id',userRef.current).eq('blocked_id',id));};
 const isBlocked=async(id:string)=>{if(!userRef.current)return false;const {data}=await supabase.from('blocked_users').select('id').eq('blocker_id',userRef.current).eq('blocked_id',id).limit(1);return !!data?.length;};
 const deleteConversation=async(id:string)=>{const {error}=await supabase.from('conversations').delete().eq('id',id);if(error){toast.error('Unable to delete conversation');return;}if(selected.current===id)setCurrentConversation(null);void refreshConversations();};
 useEffect(()=>{let alive=true;void supabase.auth.getUser().then(({data})=>{if(alive){userRef.current=data.user?.id||null;setUserId(userRef.current);void refreshConversations();}});return()=>{alive=false;};},[refreshConversations]);
 useEffect(()=>{setMessages([]);searchRef.current='';acked.current.clear();if(currentConversation){void fetchMessages(currentConversation);if(!conversationRef.current.some(c=>c.id===currentConversation))void refreshConversations(false,currentConversation);}},[currentConversation,fetchMessages,refreshConversations]);
 useEffect(()=>{
  if(!userId)return;let timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{clearTimeout(timer);timer=setTimeout(()=>void refreshConversations(),350);};
  const channel=supabase.channel(`messaging-inbox-${userId}-${crypto.randomUUID()}`).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:`receiver_id=eq.${userId}`},payload=>{const m=payload.new as Message;void acknowledge(m.conversation_id,[m.id],false);refresh();}).on('postgres_changes',{event:'*',schema:'public',table:'conversation_participants',filter:`user_id=eq.${userId}`},refresh).subscribe();
  const reconnect=()=>{void refreshConversations();if(selected.current)void fetchMessages(selected.current);};window.addEventListener('online',reconnect);
  const interval=setInterval(()=>{if(document.visibilityState==='visible')void refreshConversations();},60000);
  return()=>{clearTimeout(timer);clearInterval(interval);window.removeEventListener('online',reconnect);void supabase.removeChannel(channel);};
 },[userId,refreshConversations,fetchMessages,acknowledge]);
 useEffect(()=>{if(!currentConversation)return;let timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{clearTimeout(timer);timer=setTimeout(()=>void fetchMessages(currentConversation),150);};
  const channel=supabase.channel(`messaging-chat-${currentConversation}-${crypto.randomUUID()}`).on('postgres_changes',{event:'*',schema:'public',table:'messages',filter:`conversation_id=eq.${currentConversation}`},refresh).subscribe(status=>{if(status==='SUBSCRIBED')refresh();});
  const interval=setInterval(()=>{if(document.visibilityState==='visible')refresh();},15000);
  return()=>{clearTimeout(timer);clearInterval(interval);void supabase.removeChannel(channel);};
 },[currentConversation,fetchMessages]);
 return {conversations,currentConversation,setCurrentConversation,messages,loading,hasOlder,hasMoreConversations,loadOlder:()=>currentConversation?fetchMessages(currentConversation,true):Promise.resolve(),loadConversations:()=>refreshConversations(true),searchMessages:(q:string)=>currentConversation?fetchMessages(currentConversation,false,q):Promise.resolve(),acknowledge,sendMessage,retryMessage,editMessage,deleteConversation,addReaction,removeReaction,deleteMessage,blockUser,unblockUser,isBlocked,refreshConversations,getTotalUnreadCount:()=>conversations.reduce((s,c)=>s+(c.unread_count||0),0)};
};
