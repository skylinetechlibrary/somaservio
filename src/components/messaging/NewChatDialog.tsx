import { useState,useEffect } from 'react';
import { Dialog,DialogContent,DialogHeader,DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import OptimizedImage from '@/components/OptimizedImage';
import { toast } from 'sonner';
interface Identity {id:string;first_name:string;last_name:string;avatar_url?:string;username?:string}
interface Props {open:boolean;onOpenChange:(open:boolean)=>void;onChatCreated:(id:string)=>void}
export const NewChatDialog=({open,onOpenChange,onChatCreated}:Props)=>{
 const [users,setUsers]=useState<Identity[]>([]),[search,setSearch]=useState(''),[loading,setLoading]=useState(false);
 useEffect(()=>{if(!open)return;let alive=true;const fetchUsers=async()=>{setLoading(true);const {data:{user}}=await supabase.auth.getUser();if(!user)return;
 const {data,error}=await supabase.from('followers').select('follower_id,following_id').or(`follower_id.eq.${user.id},following_id.eq.${user.id}`).limit(100);
 if(error){toast.error('Unable to load contacts');setLoading(false);return;}
 const ids=[...new Set((data||[]).map(f=>f.follower_id===user.id?f.following_id:f.follower_id))];
 const identities=await Promise.all(ids.map(async id=>{const {data}=await supabase.rpc('get_public_profile',{_user_id:id});return data as unknown as Identity|null;}));
 if(alive){setUsers(identities.filter((u):u is Identity=>!!u));setLoading(false);}};void fetchUsers();return()=>{alive=false;};},[open]);
 const create=async(id:string)=>{const {data,error}=await supabase.rpc('get_or_create_conversation',{other_user_id:id});if(error||!data){toast.error('Follow this person to message them, or check blocking settings');return;}onChatCreated(data);onOpenChange(false);};
 return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>New private chat</DialogTitle></DialogHeader><Input placeholder="Search contacts…" aria-label="Search contacts" value={search} onChange={e=>setSearch(e.target.value)}/><div className="max-h-80 overflow-y-auto">{loading?<p className="py-8 text-center text-muted-foreground">Loading contacts…</p>:users.filter(u=>`${u.first_name} ${u.last_name} ${u.username||''}`.toLowerCase().includes(search.toLowerCase())).map(u=><Button key={u.id} variant="ghost" className="w-full h-auto p-3 justify-start gap-3" onClick={()=>void create(u.id)}><div className="h-10 w-10 shrink-0 rounded-full overflow-hidden bg-muted">{u.avatar_url?<OptimizedImage src={u.avatar_url} alt="" className="h-full w-full object-cover"/>:u.first_name?.[0]}</div><div className="text-left min-w-0"><p className="truncate">{u.first_name} {u.last_name}</p><p className="text-xs text-muted-foreground truncate">{u.username?`@${u.username}`:''}</p></div></Button>)}{!loading&&!users.length&&<p className="text-sm text-muted-foreground text-center py-6">No contacts available</p>}</div></DialogContent></Dialog>;
};
