import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@/index.css';
import '@/components/messaging/messaging.css';
import { ConversationList } from '@/components/messaging/ConversationList';
import { MessageInput } from '@/components/messaging/MessageInput';
const u=(id:string,f:string,l:string,v:boolean)=>({user_id:id,user:{first_name:f,last_name:l,username:f.toLowerCase(),avatar_url:null,is_verified:v}});
const now=new Date().toISOString();
const convs:any[]=[
 {id:'1',is_group:false,unread_count:0,participants:[u('me','Me','X',false),u('a','catrinah','bae',true)],last_message:{message_type:'voice',content:'',created_at:now}},
 {id:'2',is_group:false,unread_count:2,participants:[u('me','Me','X',false),u('b','aiskillmaster','Academy',true)],last_message:{message_type:'text',content:'yes mr. I will be honored to be your partner',created_at:'2026-08-29T10:00:00Z'}},
 {id:'3',is_group:false,unread_count:0,participants:[u('me','Me','X',false),u('c','SERUNJOGI','ALLAN',true)],last_message:{message_type:'image',content:'',created_at:'2026-06-30T10:00:00Z'}},
 {id:'4',is_group:false,unread_count:0,participants:[u('me','Me','X',false),u('d','Kiruuta','Sseremba',false)],last_message:null},
];
const theme=new URLSearchParams(location.search).get('theme')||'light';
createRoot(document.getElementById('root')!).render(<MemoryRouter><main className="messaging-shell" data-chat-theme={theme}><div className="flex-1 min-h-0"><ConversationList conversations={convs} currentConversation={null} onSelectConversation={()=>{}} onNewChat={()=>{}} onDeleteConversation={()=>{}} currentUserId="me"/></div><MessageInput conversationId="1" onSend={async()=>{}}/></main></MemoryRouter>);
