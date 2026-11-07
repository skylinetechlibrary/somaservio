ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS reply_to_id uuid, ADD COLUMN IF NOT EXISTS forwarded boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS delivered_at timestamptz;
CREATE INDEX IF NOT EXISTS messages_conversation_cursor_idx ON public.messages(conversation_id,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS messages_receiver_unread_idx ON public.messages(receiver_id,conversation_id,created_at) WHERE NOT is_read;
CREATE INDEX IF NOT EXISTS participants_user_conversation_idx ON public.conversation_participants(user_id,conversation_id);
CREATE INDEX IF NOT EXISTS conversations_activity_cursor_idx ON public.conversations(updated_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS messages_media_url_idx ON public.messages(media_url) WHERE media_url IS NOT NULL;
CREATE POLICY "Messaging member write boundary" ON public.messages AS RESTRICTIVE FOR ALL TO authenticated USING(public.user_is_in_conversation(conversation_id)) WITH CHECK(public.user_is_in_conversation(conversation_id));
CREATE POLICY "Reaction membership boundary" ON public.message_reactions AS RESTRICTIVE FOR ALL TO authenticated USING(EXISTS(SELECT 1 FROM public.messages m WHERE m.id=message_id)) WITH CHECK(user_id=auth.uid() AND EXISTS(SELECT 1 FROM public.messages m WHERE m.id=message_id AND NOT m.deleted_for_everyone));
CREATE POLICY "Receipt recipient boundary" ON public.message_read_receipts AS RESTRICTIVE FOR ALL TO authenticated USING(EXISTS(SELECT 1 FROM public.messages m WHERE m.id=message_id)) WITH CHECK(user_id=auth.uid() AND EXISTS(SELECT 1 FROM public.messages m WHERE m.id=message_id AND m.receiver_id=auth.uid()));
CREATE POLICY "Typing membership boundary" ON public.typing_indicators AS RESTRICTIVE FOR ALL TO authenticated USING(public.user_is_in_conversation(conversation_id)) WITH CHECK(user_id=auth.uid() AND public.user_is_in_conversation(conversation_id));
CREATE POLICY "No self joining unknown conversations" ON public.conversation_participants AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(public.user_is_in_conversation(conversation_id));
CREATE OR REPLACE FUNCTION public.messaging_guard_message() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id OR NEW.sender_id IS DISTINCT FROM OLD.sender_id OR NEW.receiver_id IS DISTINCT FROM OLD.receiver_id OR NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.media_url IS DISTINCT FROM OLD.media_url OR NEW.message_type IS DISTINCT FROM OLD.message_type OR NEW.file_name IS DISTINCT FROM OLD.file_name OR NEW.file_size IS DISTINCT FROM OLD.file_size OR NEW.voice_duration IS DISTINCT FROM OLD.voice_duration OR NEW.reply_to_id IS DISTINCT FROM OLD.reply_to_id OR NEW.forwarded IS DISTINCT FROM OLD.forwarded THEN RAISE EXCEPTION 'Message identity and destination cannot change'; END IF;
  IF NEW.content IS DISTINCT FROM OLD.content OR NEW.encrypted_content IS DISTINCT FROM OLD.encrypted_content THEN
   IF auth.uid() IS DISTINCT FROM OLD.sender_id OR OLD.message_type<>'text' OR OLD.created_at<now()-interval '3 minutes' THEN RAISE EXCEPTION 'Only the sender may edit recent text'; END IF;
   NEW.edited_at:=now();
  END IF;
  IF NEW.deleted_for_everyone IS DISTINCT FROM OLD.deleted_for_everyone AND auth.uid() IS DISTINCT FROM OLD.sender_id THEN RAISE EXCEPTION 'Only the sender may remove a message for everyone'; END IF;
  IF NEW.deleted_by IS DISTINCT FROM OLD.deleted_by AND (NOT coalesce(NEW.deleted_by,'{}'::uuid[]) @> coalesce(OLD.deleted_by,'{}'::uuid[]) OR EXISTS(SELECT 1 FROM unnest(coalesce(NEW.deleted_by,'{}'::uuid[])) u WHERE NOT u=ANY(coalesce(OLD.deleted_by,'{}'::uuid[])) AND u IS DISTINCT FROM auth.uid())) THEN RAISE EXCEPTION 'Can only hide messages for yourself'; END IF;
 END IF;
 IF length(coalesce(NEW.content,''))>10000 OR length(coalesce(NEW.file_name,''))>255 OR coalesce(NEW.file_size,0)>52428800 OR coalesce(NEW.file_size,0)<0 THEN RAISE EXCEPTION 'Message exceeds allowed limits'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER messaging_guard_message BEFORE INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.messaging_guard_message();
CREATE OR REPLACE FUNCTION public.messaging_guard_participant() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id OR NEW.is_admin IS DISTINCT FROM OLD.is_admin OR NEW.joined_at IS DISTINCT FROM OLD.joined_at THEN RAISE EXCEPTION 'Participant identity and permissions cannot change'; END IF; RETURN NEW; END $$;
CREATE TRIGGER messaging_guard_participant BEFORE UPDATE ON public.conversation_participants FOR EACH ROW EXECUTE FUNCTION public.messaging_guard_participant();
CREATE OR REPLACE FUNCTION public.get_or_create_conversation(other_user_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result uuid; pair text;
BEGIN
 IF auth.uid() IS NULL OR other_user_id IS NULL OR other_user_id=auth.uid() OR NOT public.can_message_user(other_user_id) THEN RAISE EXCEPTION 'Messaging permission required'; END IF;
 SELECT string_agg(u::text,'|' ORDER BY u) INTO pair FROM unnest(ARRAY[auth.uid(),other_user_id]) u;
 PERFORM pg_advisory_xact_lock(hashtextextended(pair,0));
 SELECT c.id INTO result FROM public.conversations c JOIN public.conversation_participants p ON p.conversation_id=c.id AND p.user_id=auth.uid() WHERE NOT c.is_group AND c.dm_pair_key=pair LIMIT 1;
 IF result IS NOT NULL THEN RETURN result; END IF;
 INSERT INTO public.conversations(is_group,created_by) VALUES(false,auth.uid()) RETURNING id INTO result;
 INSERT INTO public.conversation_participants(conversation_id,user_id,is_admin) VALUES(result,auth.uid(),false),(result,other_user_id,false);
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.messaging_send(p_id uuid,p_conversation uuid,p_content text,p_type text DEFAULT 'text',p_media text DEFAULT NULL,p_name text DEFAULT NULL,p_size bigint DEFAULT NULL,p_duration integer DEFAULT NULL,p_reply uuid DEFAULT NULL,p_forwarded boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE recipient uuid; result public.messages; total integer;
BEGIN
 IF auth.uid() IS NULL OR NOT public.user_is_in_conversation(p_conversation) THEN RAISE EXCEPTION 'Conversation unavailable'; END IF;
 SELECT count(*) INTO total FROM public.conversation_participants WHERE conversation_id=p_conversation;
 IF total<>2 OR NOT EXISTS(SELECT 1 FROM public.conversations WHERE id=p_conversation AND NOT is_group) THEN RAISE EXCEPTION 'Private conversations only'; END IF;
 SELECT user_id INTO recipient FROM public.conversation_participants WHERE conversation_id=p_conversation AND user_id<>auth.uid();
 IF recipient IS NULL OR NOT public.can_message_user(recipient) THEN RAISE EXCEPTION 'Messaging permission required or user blocked'; END IF;
 SELECT * INTO result FROM public.messages WHERE id=p_id;
 IF FOUND THEN IF result.sender_id<>auth.uid() OR result.conversation_id<>p_conversation THEN RAISE EXCEPTION 'Message identifier unavailable'; END IF; RETURN to_jsonb(result); END IF;
 IF p_type NOT IN ('text','image','voice','file','share') OR (p_type='text' AND length(trim(coalesce(p_content,'')))=0) THEN RAISE EXCEPTION 'Invalid message'; END IF;
 IF p_reply IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.messages WHERE id=p_reply AND conversation_id=p_conversation AND NOT deleted_for_everyone) THEN RAISE EXCEPTION 'Reply unavailable'; END IF;
 IF p_media IS NOT NULL AND (p_media !~ '^r2://message-(images|voice|files)/' OR split_part(p_media,'/',4)<>auth.uid()::text OR split_part(p_media,'/',5)<>p_conversation::text OR p_media ~ '(^|/)\.\.(/|$)') THEN RAISE EXCEPTION 'Invalid private attachment'; END IF;
 INSERT INTO public.messages(id,conversation_id,sender_id,receiver_id,content,is_encrypted,message_type,media_url,file_name,file_size,voice_duration,reply_to_id,forwarded) VALUES(p_id,p_conversation,auth.uid(),recipient,coalesce(p_content,''),false,p_type,p_media,p_name,p_size,p_duration,p_reply,p_forwarded) ON CONFLICT(id) DO NOTHING RETURNING * INTO result;
 IF result.id IS NULL THEN SELECT * INTO result FROM public.messages WHERE id=p_id AND sender_id=auth.uid() AND conversation_id=p_conversation; IF result.id IS NULL THEN RAISE EXCEPTION 'Message identifier unavailable'; END IF; END IF;
 RETURN to_jsonb(result);
END $$;
CREATE OR REPLACE FUNCTION public.messaging_ack(p_conversation uuid,p_ids uuid[],p_read boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.user_is_in_conversation(p_conversation) OR cardinality(p_ids)>100 THEN RAISE EXCEPTION 'Invalid receipt'; END IF;
 UPDATE public.messages SET delivered_at=coalesce(delivered_at,now()),is_read=is_read OR p_read WHERE conversation_id=p_conversation AND receiver_id=auth.uid() AND id=ANY(p_ids);
 IF p_read THEN
 INSERT INTO public.message_read_receipts(message_id,user_id,read_at) SELECT id,auth.uid(),now() FROM public.messages WHERE conversation_id=p_conversation AND receiver_id=auth.uid() AND id=ANY(p_ids) ON CONFLICT(message_id,user_id) DO NOTHING;
 UPDATE public.conversation_participants SET last_read_at=now() WHERE conversation_id=p_conversation AND user_id=auth.uid();
 END IF;
END $$;
CREATE OR REPLACE FUNCTION public.messaging_hide(p_message uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.messages WHERE id=p_message AND public.user_is_in_conversation(conversation_id)) THEN RAISE EXCEPTION 'Message unavailable'; END IF;
 UPDATE public.messages SET deleted_by=array_append(coalesce(deleted_by,'{}'),auth.uid()) WHERE id=p_message AND NOT auth.uid()=ANY(coalesce(deleted_by,'{}'));
END $$;
CREATE OR REPLACE FUNCTION public.messaging_conversations(p_before timestamptz DEFAULT NULL,p_before_id uuid DEFAULT NULL,p_limit integer DEFAULT 30,p_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(item ORDER BY activity DESC,conversation_id DESC),'[]'::jsonb) FROM (
 SELECT c.id conversation_id,c.updated_at activity,to_jsonb(c)||jsonb_build_object('participants',(SELECT jsonb_agg(to_jsonb(cp)||jsonb_build_object('user',(SELECT jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_url',p.avatar_url,'is_verified',p.is_verified) FROM public.profiles p WHERE p.id=cp.user_id))) FROM public.conversation_participants cp WHERE cp.conversation_id=c.id),'last_message',(SELECT to_jsonb(m) FROM public.messages m WHERE m.conversation_id=c.id AND NOT auth.uid()=ANY(coalesce(m.deleted_by,'{}')) ORDER BY m.created_at DESC,m.id DESC LIMIT 1),'unread_count',(SELECT count(*) FROM public.messages m WHERE m.conversation_id=c.id AND m.receiver_id=auth.uid() AND NOT m.is_read AND NOT m.deleted_for_everyone AND NOT auth.uid()=ANY(coalesce(m.deleted_by,'{}')))) item
 FROM public.conversations c WHERE auth.uid() IS NOT NULL AND NOT c.is_group AND public.user_is_in_conversation(c.id) AND (p_id IS NULL OR c.id=p_id) AND (p_before IS NULL OR (c.updated_at,c.id)<(p_before,coalesce(p_before_id,'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid))) ORDER BY c.updated_at DESC,c.id DESC LIMIT least(greatest(p_limit,1),50)
 ) q;
$$;
CREATE OR REPLACE FUNCTION public.messaging_history(p_conversation uuid,p_before timestamptz DEFAULT NULL,p_before_id uuid DEFAULT NULL,p_limit integer DEFAULT 50,p_search text DEFAULT NULL) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(item ORDER BY stamp,mid),'[]'::jsonb) FROM (
 SELECT m.id mid,m.created_at stamp,to_jsonb(m)||jsonb_build_object('sender',(SELECT jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_url',p.avatar_url,'is_verified',p.is_verified) FROM public.profiles p WHERE p.id=m.sender_id),'reactions',(SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]') FROM public.message_reactions r WHERE r.message_id=m.id),'read_by',(SELECT coalesce(jsonb_agg(jsonb_build_object('user_id',r.user_id,'read_at',r.read_at)),'[]') FROM public.message_read_receipts r WHERE r.message_id=m.id),'reply_preview',(SELECT jsonb_build_object('id',r.id,'content',CASE WHEN r.deleted_for_everyone THEN 'Message deleted' ELSE r.content END,'message_type',r.message_type) FROM public.messages r WHERE r.id=m.reply_to_id AND r.conversation_id=m.conversation_id AND NOT auth.uid()=ANY(coalesce(r.deleted_by,'{}')))) item
 FROM public.messages m WHERE auth.uid() IS NOT NULL AND m.conversation_id=p_conversation AND public.user_is_in_conversation(p_conversation) AND NOT auth.uid()=ANY(coalesce(m.deleted_by,'{}')) AND (p_before IS NULL OR (m.created_at,m.id)<(p_before,coalesce(p_before_id,'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid))) AND (p_search IS NULL OR m.content ILIKE '%'||left(p_search,200)||'%') ORDER BY m.created_at DESC,m.id DESC LIMIT least(greatest(p_limit,1),100)
 ) q;
$$;
CREATE OR REPLACE FUNCTION public.messaging_attachment_allowed(p_bucket text,p_path text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND p_bucket IN ('message-images','message-voice','message-files') AND p_path !~ '(^|/)\.\.(/|$)' AND EXISTS(SELECT 1 FROM public.messages m WHERE public.user_is_in_conversation(m.conversation_id) AND NOT m.deleted_for_everyone AND NOT auth.uid()=ANY(coalesce(m.deleted_by,'{}')) AND (m.media_url='r2://'||p_bucket||'/'||p_path OR m.media_url LIKE '%/r2-public/'||p_bucket||'/'||p_path OR m.media_url LIKE '%/object/public/'||p_bucket||'/'||p_path OR m.media_url LIKE '%/object/sign/'||p_bucket||'/'||p_path||'%'));
$$;
CREATE POLICY "Private messaging storage boundary" ON storage.objects AS RESTRICTIVE FOR SELECT TO public USING(bucket_id NOT IN ('message-images','message-voice','message-files') OR public.messaging_attachment_allowed(bucket_id,name));
REVOKE ALL ON FUNCTION public.messaging_send(uuid,uuid,text,text,text,text,bigint,integer,uuid,boolean),public.messaging_ack(uuid,uuid[],boolean),public.messaging_hide(uuid),public.messaging_conversations(timestamptz,uuid,integer,uuid),public.messaging_history(uuid,timestamptz,uuid,integer,text),public.messaging_attachment_allowed(text,text),public.get_or_create_conversation(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.messaging_send(uuid,uuid,text,text,text,text,bigint,integer,uuid,boolean),public.messaging_ack(uuid,uuid[],boolean),public.messaging_hide(uuid),public.messaging_conversations(timestamptz,uuid,integer,uuid),public.messaging_history(uuid,timestamptz,uuid,integer,text),public.messaging_attachment_allowed(text,text),public.get_or_create_conversation(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.messaging_guard_message(),public.messaging_guard_participant() FROM PUBLIC,anon,authenticated;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['messages','message_reactions','message_read_receipts','conversation_participants'] LOOP IF NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename=t) THEN EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I',t); END IF; END LOOP; END $$;