CREATE OR REPLACE FUNCTION public.update_conversation_timestamp()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.conversations
  SET updated_at = now()
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.update_conversation_timestamp() FROM PUBLIC, anon, authenticated;

UPDATE public.conversations AS c
SET updated_at = activity.latest_message_at
FROM (
  SELECT conversation_id, max(created_at) AS latest_message_at
  FROM public.messages
  GROUP BY conversation_id
) AS activity
WHERE c.id = activity.conversation_id
  AND c.updated_at < activity.latest_message_at;