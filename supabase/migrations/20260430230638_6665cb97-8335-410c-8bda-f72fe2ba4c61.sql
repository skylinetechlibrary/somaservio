-- 1. Merge duplicate 1-to-1 conversations
WITH pair_keys AS (
  SELECT
    c.id AS conversation_id,
    c.created_at,
    (SELECT string_agg(cp.user_id::text, '|' ORDER BY cp.user_id)
       FROM public.conversation_participants cp WHERE cp.conversation_id = c.id) AS pair_key,
    (SELECT count(*) FROM public.conversation_participants cp WHERE cp.conversation_id = c.id) AS participant_count
  FROM public.conversations c
  WHERE c.is_group = false
),
valid_pairs AS (SELECT * FROM pair_keys WHERE participant_count = 2 AND pair_key IS NOT NULL),
ranked AS (
  SELECT conversation_id, pair_key, created_at,
    FIRST_VALUE(conversation_id) OVER (PARTITION BY pair_key ORDER BY created_at ASC, conversation_id ASC) AS keep_id
  FROM valid_pairs
),
mapping AS (SELECT conversation_id AS dup_id, keep_id FROM ranked WHERE conversation_id <> keep_id)
UPDATE public.messages m SET conversation_id = mp.keep_id
FROM mapping mp WHERE m.conversation_id = mp.dup_id;

-- delete duplicate conversations (cascades remove their participants)
WITH pair_keys AS (
  SELECT c.id AS conversation_id, c.created_at,
    (SELECT string_agg(cp.user_id::text, '|' ORDER BY cp.user_id)
       FROM public.conversation_participants cp WHERE cp.conversation_id = c.id) AS pair_key,
    (SELECT count(*) FROM public.conversation_participants cp WHERE cp.conversation_id = c.id) AS participant_count
  FROM public.conversations c WHERE c.is_group = false
),
valid_pairs AS (SELECT * FROM pair_keys WHERE participant_count = 2 AND pair_key IS NOT NULL),
ranked AS (
  SELECT conversation_id, pair_key, created_at,
    FIRST_VALUE(conversation_id) OVER (PARTITION BY pair_key ORDER BY created_at ASC, conversation_id ASC) AS keep_id
  FROM valid_pairs
),
mapping AS (SELECT conversation_id AS dup_id FROM ranked WHERE conversation_id <> keep_id)
DELETE FROM public.conversations c USING mapping mp WHERE c.id = mp.dup_id;

-- 2. dm_pair_key column + unique index
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS dm_pair_key text;

CREATE OR REPLACE FUNCTION public.refresh_dm_pair_key(_conversation_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_is_group boolean; v_key text; v_count int;
BEGIN
  SELECT is_group INTO v_is_group FROM public.conversations WHERE id = _conversation_id;
  IF v_is_group IS NULL OR v_is_group = true THEN
    UPDATE public.conversations SET dm_pair_key = NULL WHERE id = _conversation_id;
    RETURN;
  END IF;
  SELECT count(*), string_agg(user_id::text, '|' ORDER BY user_id) INTO v_count, v_key
  FROM public.conversation_participants WHERE conversation_id = _conversation_id;
  IF v_count = 2 THEN
    UPDATE public.conversations SET dm_pair_key = v_key WHERE id = _conversation_id;
  ELSE
    UPDATE public.conversations SET dm_pair_key = NULL WHERE id = _conversation_id;
  END IF;
END; $$;

DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT id FROM public.conversations WHERE is_group = false LOOP
    PERFORM public.refresh_dm_pair_key(r.id);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.trg_refresh_dm_pair_key()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN PERFORM public.refresh_dm_pair_key(OLD.conversation_id); RETURN OLD;
  ELSE PERFORM public.refresh_dm_pair_key(NEW.conversation_id); RETURN NEW; END IF;
END; $$;

DROP TRIGGER IF EXISTS conversation_participants_dm_key ON public.conversation_participants;
CREATE TRIGGER conversation_participants_dm_key
AFTER INSERT OR UPDATE OR DELETE ON public.conversation_participants
FOR EACH ROW EXECUTE FUNCTION public.trg_refresh_dm_pair_key();

CREATE UNIQUE INDEX IF NOT EXISTS conversations_dm_pair_key_unique
  ON public.conversations (dm_pair_key) WHERE dm_pair_key IS NOT NULL;

-- 3. Race-safe RPC using canonical key
CREATE OR REPLACE FUNCTION public.get_or_create_conversation(other_user_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  existing_conversation_id UUID;
  new_conversation_id UUID;
  v_pair_key text;
BEGIN
  SELECT string_agg(uid::text, '|' ORDER BY uid) INTO v_pair_key
  FROM (SELECT auth.uid() AS uid UNION SELECT other_user_id) s;

  SELECT id INTO existing_conversation_id
  FROM public.conversations
  WHERE is_group = false AND dm_pair_key = v_pair_key
  LIMIT 1;
  IF existing_conversation_id IS NOT NULL THEN RETURN existing_conversation_id; END IF;

  INSERT INTO public.conversations (is_group, created_by) VALUES (false, auth.uid())
  RETURNING id INTO new_conversation_id;

  INSERT INTO public.conversation_participants (conversation_id, user_id, is_admin)
  VALUES (new_conversation_id, auth.uid(), false), (new_conversation_id, other_user_id, false);

  BEGIN
    PERFORM public.refresh_dm_pair_key(new_conversation_id);
  EXCEPTION WHEN unique_violation THEN
    DELETE FROM public.conversation_participants WHERE conversation_id = new_conversation_id;
    DELETE FROM public.conversations WHERE id = new_conversation_id;
    SELECT id INTO existing_conversation_id FROM public.conversations
    WHERE is_group = false AND dm_pair_key = v_pair_key LIMIT 1;
    RETURN existing_conversation_id;
  END;

  RETURN new_conversation_id;
END;
$function$;