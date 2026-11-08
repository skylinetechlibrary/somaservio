import { ShellSidebarToggle,ShellHeaderActions } from '@/components/layout/ShellNavSlots';
import { useState,useEffect } from 'react';
import { useNavigate,useSearchParams } from 'react-router-dom';
import { useMessaging,Message } from '@/hooks/useMessaging';
import { useUpdatePresence } from '@/hooks/usePresence';
import { ConversationList } from '@/components/messaging/ConversationList';
import { ChatWindow } from '@/components/messaging/ChatWindow';
import { NewChatDialog } from '@/components/messaging/NewChatDialog';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog,DialogContent,DialogTitle } from '@/components/ui/dialog';
import { Moon,Sun,MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { messageMediaBlob,uploadMessageMedia } from '@/lib/messaging-media';
import Navigation from '@/components/Navigation';
import '@/components/messaging/messaging.css';
/** `embedded` renders the chats inside another portal frame (no app header controls or bottom bar). */
const Messages=({embedded=false}:{embedded?:boolean}={})=>{
 const navigate=useNavigate(),[params]=useSearchParams(),[userId,setUserId]=useState<string|null>(null),[newChat,setNewChat]=useState(false),[forward,setForward]=useState<Message|null>(null),[forwarding,setForwarding]=useState(false),[theme,setTheme]=useState(()=>localStorage.getItem('soma-chat-theme')||'dark');
 const chat=useMessaging();useUpdatePresence();
 useEffect(()=>{void supabase.auth.getUser().then(async({data})=>{if(!data.user){navigate('/auth');return;}setUserId(data.user.id);const recipient=params.get('user');if(recipient){const {data:id,error}=await supabase.rpc('get_or_create_conversation',{other_user_id:recipient});if(error)toast.error('This person cannot currently be messaged');else if(id)chat.setCurrentConversation(id);}});},[params,navigate]);
 const selected=chat.conversations.find(c=>c.id===chat.currentConversation);
 return <><main className="messaging-shell" data-chat-theme={theme} data-embedded={embedded||undefined}><header className="shrink-0 border-b px-3 py-2 flex items-center justify-between bg-card"><div className="flex items-center gap-2">{!embedded&&<ShellSidebarToggle/>}<MessageCircle className="h-5 w-5 text-primary"/><h1 className="font-bold text-base">Messages</h1></div><div className="flex items-center gap-1"><Button variant="ghost" size="icon" aria-label={theme==='dark'?'Switch chats to light theme':'Switch chats to dark theme'} onClick={()=>{const next=theme==='dark'?'light':'dark';setTheme(next);localStorage.setItem('soma-chat-theme',next);}}>{theme==='dark'?<Sun className="h-4 w-4"/>:<Moon className="h-4 w-4"/>}</Button>{!embedded&&<ShellHeaderActions/>}</div></header>
 <div className="grid grid-cols-1 md:grid-cols-[320px_minmax(0,1fr)] lg:grid-cols-[350px_minmax(0,1fr)] flex-1 min-h-0 overflow-hidden">
 <div className={`min-h-0 ${chat.currentConversation?'hidden md:block':''}`}>{userId&&<ConversationList conversations={chat.conversations} currentConversation={chat.currentConversation} onSelectConversation={chat.setCurrentConversation} onNewChat={()=>setNewChat(true)} onDeleteConversation={chat.deleteConversation} currentUserId={userId} hasMore={chat.hasMoreConversations} onLoadMore={()=>void chat.loadConversations()}/>}</div>
 <div className={`min-h-0 overflow-hidden ${!chat.currentConversation?'hidden md:flex':'flex'}`}>{selected&&userId?<ChatWindow key={selected.id} conversation={selected} messages={chat.messages} currentUserId={userId} onBack={()=>chat.setCurrentConversation(null)} onSend={async(...args)=>{await chat.sendMessage(selected.id,...args);}} onAddReaction={chat.addReaction} onRemoveReaction={chat.removeReaction} onDeleteMessage={chat.deleteMessage} onEditMessage={chat.editMessage} onBlockUser={chat.blockUser} onUnblockUser={chat.unblockUser} isBlocked={chat.isBlocked} onForward={setForward} onRetry={m=>void chat.retryMessage(m).catch(()=>{})} hasOlder={chat.hasOlder} loading={chat.loading} onLoadOlder={chat.loadOlder} onSearch={q=>void chat.searchMessages(q)} onRead={ids=>void chat.acknowledge(selected.id,ids,true)}/>:<div className="chat-canvas w-full flex flex-col items-center justify-center gap-4 text-muted-foreground"><MessageCircle className="h-16 w-16 text-primary/50"/><h2 className="font-semibold text-lg">SOMA KONNECT</h2><Button variant="outline" onClick={()=>setNewChat(true)}>New private chat</Button></div>}</div></div>
 <NewChatDialog open={newChat} onOpenChange={setNewChat} onChatCreated={id=>{chat.setCurrentConversation(id);void chat.refreshConversations(false,id);}}/>
 <Dialog open={!!forward} onOpenChange={v=>{if(!v)setForward(null);}}><DialogContent><DialogTitle>Forward message</DialogTitle><div className="max-h-80 overflow-y-auto">{chat.conversations.map(c=><Button key={c.id} variant="ghost" className="w-full justify-start" disabled={forwarding} onClick={async()=>{if(!forward)return;setForwarding(true);try{let media=forward.media_url;if(media){const blob=await messageMediaBlob(media);media=await uploadMessageMedia(new File([blob],forward.file_name||'attachment',{type:blob.type}),c.id,()=>{});}await chat.sendMessage(c.id,forward.content,forward.message_type,media,forward.file_name,forward.file_size,forward.voice_duration,undefined,true);setForward(null);toast.success('Message forwarded');}catch{toast.error('Forwarding failed');}finally{setForwarding(false);}}}>{c.participants.filter(p=>p.user_id!==userId).map(p=>`${p.user?.first_name||''} ${p.user?.last_name||''}`).join(', ')}</Button>)}</div></DialogContent></Dialog>
 </main>
 {!embedded&&<Navigation/>}</>;
};export default Messages;
