import { useEffect,useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
const lastWrite=new Map<string,{time:number;typing:boolean}>();
export const useTypingIndicator=(conversationId:string|null)=>{
 const [users,setUsers]=useState<string[]>([]);
 useEffect(()=>{setUsers([]);if(!conversationId)return;let alive=true;const active=new Map<string,number>();
 const channel=supabase.channel(`typing-${conversationId}-${crypto.randomUUID()}`).on('postgres_changes',{event:'*',schema:'public',table:'typing_indicators',filter:`conversation_id=eq.${conversationId}`},async payload=>{const row=payload.new as {user_id?:string;is_typing?:boolean};if(!row.user_id)return;const {data}=await supabase.auth.getSession();if(!alive||row.user_id===data.session?.user.id)return;if(row.is_typing)active.set(row.user_id,Date.now());else active.delete(row.user_id);setUsers([...active.keys()]);}).subscribe();
 const expiry=setInterval(()=>{for(const [id,time] of active)if(Date.now()-time>5000)active.delete(id);if(alive)setUsers([...active.keys()]);},1000);
 return()=>{alive=false;clearInterval(expiry);void supabase.removeChannel(channel);};
 },[conversationId]);return users;
};
export const sendTypingIndicator=async(conversationId:string,isTyping:boolean)=>{
 const previous=lastWrite.get(conversationId);if(previous&&previous.typing===isTyping&&Date.now()-previous.time<3000)return;
 const {data}=await supabase.auth.getSession();const user=data.session?.user;if(!user)return;
 lastWrite.set(conversationId,{time:Date.now(),typing:isTyping});
 await supabase.from('typing_indicators').upsert({conversation_id:conversationId,user_id:user.id,is_typing:isTyping,updated_at:new Date().toISOString()},{onConflict:'conversation_id,user_id'});
};
