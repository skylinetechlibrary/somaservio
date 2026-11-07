ALTER FUNCTION public.messaging_history(uuid,timestamptz,uuid,integer,text) SECURITY INVOKER;
ALTER FUNCTION public.messaging_conversations(timestamptz,uuid,integer,uuid) SECURITY INVOKER;
ALTER FUNCTION public.messaging_attachment_allowed(text,text) SECURITY INVOKER;
ALTER FUNCTION public.messaging_send(uuid,uuid,text,text,text,text,bigint,integer,uuid,boolean) SECURITY INVOKER;
CREATE OR REPLACE FUNCTION public.messaging_insert_boundary() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF auth.role()='authenticated' THEN
 IF NEW.sender_id IS DISTINCT FROM auth.uid() OR NOT public.user_is_in_conversation(NEW.conversation_id) OR NOT EXISTS(SELECT 1 FROM public.conversation_participants p WHERE p.conversation_id=NEW.conversation_id AND p.user_id=NEW.receiver_id AND p.user_id<>auth.uid()) OR NOT public.can_message_user(NEW.receiver_id) THEN RAISE EXCEPTION 'Invalid recipient or messaging permission'; END IF;
 NEW.is_read:=false; NEW.delivered_at:=NULL;
 IF NEW.reply_to_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.messages WHERE id=NEW.reply_to_id AND conversation_id=NEW.conversation_id) THEN RAISE EXCEPTION 'Invalid reply'; END IF;
 END IF; RETURN NEW; END $$;
CREATE TRIGGER messaging_insert_boundary BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.messaging_insert_boundary();
CREATE OR REPLACE FUNCTION public.messaging_receipt_boundary() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF current_user='authenticated' AND (NEW.is_read IS DISTINCT FROM OLD.is_read OR NEW.delivered_at IS DISTINCT FROM OLD.delivered_at) THEN RAISE EXCEPTION 'Use recipient receipt action'; END IF; RETURN NEW; END $$;
CREATE TRIGGER messaging_receipt_boundary BEFORE UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.messaging_receipt_boundary();
REVOKE ALL ON FUNCTION public.messaging_insert_boundary(),public.messaging_receipt_boundary() FROM PUBLIC,anon,authenticated;
COMMENT ON FUNCTION public.messaging_ack(uuid,uuid[],boolean) IS 'Intentional authenticated RPC: requires membership, updates only auth.uid recipient rows, bounded id batch; no arbitrary owner input.';
COMMENT ON FUNCTION public.messaging_hide(uuid) IS 'Intentional authenticated RPC: checks membership and only appends auth.uid to hidden-user list; no other user can be hidden.';