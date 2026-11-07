-- ===== Restricted words =====
CREATE OR REPLACE FUNCTION public.comment_restriction_normalize(t text, joined boolean)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT btrim(regexp_replace(
    CASE WHEN joined
      THEN regexp_replace(lower(coalesce(t, '')), '[^[:alnum:][:space:]]+', '', 'g')
      ELSE regexp_replace(lower(coalesce(t, '')), '[^[:alnum:]]+', ' ', 'g')
    END,
    '[[:space:]]+', ' ', 'g'))
$$;

CREATE TABLE public.creator_comment_restrictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL,
  word text NOT NULL,
  normalized_word text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (creator_id, normalized_word)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creator_comment_restrictions TO authenticated;
GRANT ALL ON public.creator_comment_restrictions TO service_role;
ALTER TABLE public.creator_comment_restrictions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Creators manage their own restricted words" ON public.creator_comment_restrictions
  FOR ALL TO authenticated USING (auth.uid() = creator_id) WITH CHECK (auth.uid() = creator_id);

CREATE OR REPLACE FUNCTION public.creator_comment_restrictions_before_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.word := btrim(coalesce(NEW.word, ''));
  NEW.normalized_word := public.comment_restriction_normalize(NEW.word, true);
  IF NEW.normalized_word = '' THEN RAISE EXCEPTION 'Enter a word to restrict'; END IF;
  IF length(NEW.word) > 60 THEN RAISE EXCEPTION 'Restricted words must be 60 characters or fewer'; END IF;
  IF TG_OP = 'INSERT' AND (SELECT count(*) FROM public.creator_comment_restrictions WHERE creator_id = NEW.creator_id) >= 300 THEN
    RAISE EXCEPTION 'You can restrict up to 300 words';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.creator_id IS DISTINCT FROM OLD.creator_id THEN RAISE EXCEPTION 'Restricted word owner cannot change'; END IF;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER creator_comment_restrictions_before_write
  BEFORE INSERT OR UPDATE ON public.creator_comment_restrictions
  FOR EACH ROW EXECUTE FUNCTION public.creator_comment_restrictions_before_write();

CREATE OR REPLACE FUNCTION public.comment_has_restricted_word(_creator uuid, _content text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.creator_comment_restrictions r
    WHERE r.creator_id = _creator
      AND (
        (' ' || public.comment_restriction_normalize(_content, false) || ' ') LIKE ('% ' || r.normalized_word || ' %')
        OR (' ' || public.comment_restriction_normalize(_content, true) || ' ') LIKE ('% ' || r.normalized_word || ' %')
      )
  )
$$;
REVOKE EXECUTE ON FUNCTION public.comment_has_restricted_word(uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.video_comment_enforce_restrictions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE owner uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.content IS NOT DISTINCT FROM OLD.content THEN RETURN NEW; END IF;
  SELECT user_id INTO owner FROM public.videos WHERE id = NEW.video_id;
  IF owner IS NOT NULL AND public.comment_has_restricted_word(owner, NEW.content) THEN
    RAISE EXCEPTION 'Your comment contains a word restricted by this creator.' USING HINT = 'COMMENT_RESTRICTED';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER video_comment_enforce_restrictions
  BEFORE INSERT OR UPDATE OF content ON public.video_comments
  FOR EACH ROW EXECUTE FUNCTION public.video_comment_enforce_restrictions();

-- ===== Hide / unhide moderation =====
CREATE OR REPLACE FUNCTION public.is_video_owner(_video_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.videos WHERE id = _video_id AND user_id = auth.uid())
$$;

CREATE OR REPLACE FUNCTION public.video_comment_before_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE parent_video uuid;
BEGIN
 IF TG_OP='DELETE' THEN PERFORM 1 FROM public.videos WHERE id=OLD.video_id FOR UPDATE; RETURN OLD; END IF;
 IF TG_OP='UPDATE' AND (NEW.video_id IS DISTINCT FROM OLD.video_id OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.parent_id IS DISTINCT FROM OLD.parent_id) THEN RAISE EXCEPTION 'Comment ownership and thread cannot change'; END IF;
 IF TG_OP='UPDATE' AND NEW.is_hidden IS DISTINCT FROM OLD.is_hidden
    AND coalesce(current_setting('soma.comment_moderation', true), '') <> 'on'
    AND NOT coalesce(public.has_role(auth.uid(), 'admin'::app_role), false) THEN
   RAISE EXCEPTION 'Only the video creator can hide or unhide comments';
 END IF;
 PERFORM 1 FROM public.videos WHERE id=NEW.video_id FOR UPDATE;
 IF NEW.parent_id IS NOT NULL THEN
  SELECT video_id INTO parent_video FROM public.video_comments WHERE id=NEW.parent_id AND NOT coalesce(is_hidden,false);
  IF parent_video IS DISTINCT FROM NEW.video_id THEN RAISE EXCEPTION 'Reply must belong to the same visible video thread'; END IF;
 END IF;
 IF TG_OP='INSERT' THEN NEW.likes_count:=0; NEW.is_hidden:=false;
 ELSE NEW.likes_count:=(SELECT count(*) FROM public.video_comment_likes WHERE comment_id=NEW.id); NEW.updated_at:=now(); END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.set_video_comment_hidden(p_comment_id uuid, p_hidden boolean)
RETURNS TABLE(comment_id uuid, is_hidden boolean, hidden_count integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_video uuid; v_owner uuid; v_current boolean; v_count integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Please sign in to moderate comments'; END IF;
  SELECT c.video_id, coalesce(c.is_hidden, false) INTO v_video, v_current FROM public.video_comments c WHERE c.id = p_comment_id;
  IF v_video IS NULL THEN RAISE EXCEPTION 'Comment not found'; END IF;
  SELECT v.user_id INTO v_owner FROM public.videos v WHERE v.id = v_video FOR UPDATE;
  IF v_owner IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Only the video creator can hide or unhide its comments'; END IF;
  IF p_hidden AND NOT v_current THEN
    SELECT count(*) INTO v_count FROM public.video_comments c WHERE c.video_id = v_video AND coalesce(c.is_hidden, false);
    IF v_count >= 6 THEN
      RAISE EXCEPTION 'You can hide up to 6 comments per video. Unhide a comment before hiding another.' USING HINT = 'HIDE_LIMIT';
    END IF;
  END IF;
  IF p_hidden IS DISTINCT FROM v_current THEN
    PERFORM set_config('soma.comment_moderation', 'on', true);
    UPDATE public.video_comments c SET is_hidden = p_hidden WHERE c.id = p_comment_id;
    PERFORM set_config('soma.comment_moderation', 'off', true);
  END IF;
  SELECT count(*)::int INTO v_count FROM public.video_comments c WHERE c.video_id = v_video AND coalesce(c.is_hidden, false);
  RETURN QUERY SELECT p_comment_id, p_hidden, v_count;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_video_comment_hidden(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_video_comment_hidden(uuid, boolean) TO authenticated;

DROP POLICY IF EXISTS "Anyone can view video comments" ON public.video_comments;
CREATE POLICY "View visible comments; creators see hidden ones" ON public.video_comments
  FOR SELECT USING (
    NOT coalesce(is_hidden, false)
    OR public.is_video_owner(video_id)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );

-- ===== Accurate bookmarks and views =====
CREATE OR REPLACE FUNCTION public.saved_videos_bump_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN target := OLD.video_id; ELSE target := NEW.video_id; END IF;
  UPDATE public.videos SET bookmarks_count = (SELECT count(*) FROM public.saved_videos WHERE video_id = target) WHERE id = target;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.video_views_bump_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.videos
    SET views_count = GREATEST(COALESCE(views_count, 0) + 1, (SELECT count(*) FROM public.video_views WHERE video_id = NEW.video_id))
  WHERE id = NEW.video_id;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.guard_video_bookmark_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.bookmarks_count := (SELECT count(*) FROM public.saved_videos WHERE video_id = NEW.id);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_video_bookmark_count ON public.videos;
CREATE TRIGGER guard_video_bookmark_count BEFORE UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.guard_video_bookmark_count();

-- Repair existing counts from real records
UPDATE public.videos v SET
  bookmarks_count = (SELECT count(*) FROM public.saved_videos s WHERE s.video_id = v.id),
  views_count = GREATEST(COALESCE(v.views_count, 0), (SELECT count(*) FROM public.video_views w WHERE w.video_id = v.id));

CREATE OR REPLACE FUNCTION public.get_creator_engagement()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH v AS (
    SELECT id, COALESCE(views_count, 0)::bigint AS views FROM public.videos
    WHERE auth.uid() IS NOT NULL AND user_id = auth.uid() AND NOT COALESCE(deleted, false)
  ), vb AS (
    SELECT s.video_id AS id, count(*)::bigint AS n FROM public.saved_videos s WHERE s.video_id IN (SELECT id FROM v) GROUP BY 1
  ), r AS (
    SELECT id, COALESCE(preview_count, 0)::bigint AS views FROM public.resources
    WHERE auth.uid() IS NOT NULL AND (uploader_id = auth.uid() OR uploaded_by_user_id = auth.uid())
  ), rb AS (
    SELECT s.resource_id AS id, count(*)::bigint AS n FROM public.saved_resources s WHERE s.resource_id IN (SELECT id FROM r) GROUP BY 1
  )
  SELECT jsonb_build_object(
    'video_views', (SELECT COALESCE(sum(views), 0) FROM v),
    'video_bookmarks', (SELECT COALESCE(sum(n), 0) FROM vb),
    'resource_views', (SELECT COALESCE(sum(views), 0) FROM r),
    'resource_bookmarks', (SELECT COALESCE(sum(n), 0) FROM rb),
    'videos', (SELECT COALESCE(jsonb_object_agg(v.id, jsonb_build_object('views', v.views, 'bookmarks', COALESCE(vb.n, 0))), '{}'::jsonb) FROM v LEFT JOIN vb ON vb.id = v.id),
    'resources', (SELECT COALESCE(jsonb_object_agg(r.id, jsonb_build_object('views', r.views, 'bookmarks', COALESCE(rb.n, 0))), '{}'::jsonb) FROM r LEFT JOIN rb ON rb.id = r.id)
  )
$$;
REVOKE EXECUTE ON FUNCTION public.get_creator_engagement() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_creator_engagement() TO authenticated;

-- Uploaders can always see their own resources (e.g. while pending review)
DROP POLICY IF EXISTS "Uploaders can view their own resources" ON public.resources;
CREATE POLICY "Uploaders can view their own resources" ON public.resources
  FOR SELECT TO authenticated USING (auth.uid() = uploader_id OR auth.uid() = uploaded_by_user_id);