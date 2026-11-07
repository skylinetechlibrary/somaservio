CREATE OR REPLACE FUNCTION public.messaging_insert_boundary() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF auth.role()='authenticated' THEN
 IF NEW.sender_id IS DISTINCT FROM auth.uid() OR NOT public.user_is_in_conversation(NEW.conversation_id) OR NOT EXISTS(SELECT 1 FROM public.conversation_participants p WHERE p.conversation_id=NEW.conversation_id AND p.user_id=NEW.receiver_id AND p.user_id<>auth.uid()) OR NOT public.can_message_user(NEW.receiver_id) THEN RAISE EXCEPTION 'Invalid recipient or messaging permission'; END IF;
 NEW.is_read:=false; NEW.delivered_at:=NULL;
 IF NEW.reply_to_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.messages WHERE id=NEW.reply_to_id AND conversation_id=NEW.conversation_id) THEN RAISE EXCEPTION 'Invalid reply'; END IF;
 IF NEW.media_url IS NOT NULL AND (NEW.media_url !~ '^r2://message-(images|voice|files)/' OR split_part(NEW.media_url,'/',4)<>auth.uid()::text OR split_part(NEW.media_url,'/',5)<>NEW.conversation_id::text OR NEW.media_url ~ '(^|/)\.\.(/|$)' OR NEW.media_url ~ '[%\\]' OR length(NEW.media_url)>500) THEN RAISE EXCEPTION 'Invalid private attachment owner'; END IF;
 END IF; RETURN NEW; END $$;