import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { MessageBubble } from '@/components/messaging/MessageBubble';
import { MessageInput } from '@/components/messaging/MessageInput';
import { VoicePlayer } from '@/components/messaging/VoicePlayer';
import { Toaster } from 'sonner';
import '@/components/messaging/messaging.css';
const sender = { first_name: 'catrinah', last_name: 'bae', avatar_url: '', is_verified: true };
const base = { conversation_id: 'c', is_encrypted: false, deleted_for_everyone: false, created_at: new Date().toISOString() };
export function mount(el: HTMLElement) {
  const noop = () => {};
  createRoot(el).render(<MemoryRouter><div className="messaging-shell" data-chat-theme="dark" style={{ height: 900 }}>
    <div className="chat-canvas flex-1 p-3 overflow-auto">
      <MessageBubble message={{ ...base, id: '1', sender_id: 'o', content: 'I can bring eventually everything', message_type: 'text', sender }} isOwn={false} onAddReaction={noop} onRemoveReaction={noop} onDelete={noop} onReply={m => { (window as any).replied = m.id; }} />
      <MessageBubble message={{ ...base, id: '2', sender_id: 'me', content: 'Sure, sending now', message_type: 'text', is_read: true }} isOwn onAddReaction={noop} onRemoveReaction={noop} onDelete={noop} />
      <MessageBubble message={{ ...base, id: '3', sender_id: 'me', content: '', message_type: 'file', media_url: 'r2://message-files/u/c/x.pdf', file_name: 'Project Proposal.pdf', file_size: 2516582, is_read: true }} isOwn onAddReaction={noop} onRemoveReaction={noop} onDelete={noop} />
      <div className="flex justify-start py-1"><div className="chat-bubble px-2 py-1.5"><VoicePlayer peaks={Array.from({length:40},(_,i)=>0.15+Math.abs(Math.sin(i/3))*0.8)} duration={24} side={<span className="h-10 w-10 rounded-full bg-muted block" />} meta={<span className="text-[10px]">11:14 PM</span>} /></div></div>
      <div className="flex justify-end py-1"><div className="chat-bubble px-2 py-1.5" data-own="true"><VoicePlayer peaks={Array.from({length:40},(_,i)=>0.15+Math.abs(Math.cos(i/4))*0.8)} duration={71} sidePosition="left" side={<span className="h-10 w-10 rounded-full bg-muted block" />} meta={<span className="text-[10px]">10:29 PM ✓✓</span>} /></div></div>
    </div>
    <MessageInput conversationId="c" onSend={async (...a) => { (window as any).sent = a; }} />
  </div><Toaster /></MemoryRouter>);
}
