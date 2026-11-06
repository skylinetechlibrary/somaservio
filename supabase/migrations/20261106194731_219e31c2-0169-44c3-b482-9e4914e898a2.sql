LOCK TABLE public.video_likes IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.videos IN SHARE ROW EXCLUSIVE MODE;

CREATE OR REPLACE FUNCTION public.lock_video_like_parent()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.video_id IS DISTINCT FROM OLD.video_id OR NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
    RAISE EXCEPTION 'Like identities cannot be changed';
  END IF;
  PERFORM id FROM public.videos WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.video_id ELSE NEW.video_id END FOR UPDATE;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.lock_video_like_parent() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER lock_video_like_parent BEFORE INSERT OR UPDATE OR DELETE ON public.video_likes FOR EACH ROW EXECUTE FUNCTION public.lock_video_like_parent();

CREATE OR REPLACE FUNCTION public.video_likes_bump_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target uuid;
BEGIN
  target := CASE WHEN TG_OP = 'DELETE' THEN OLD.video_id ELSE NEW.video_id END;
  UPDATE public.videos SET likes_count = (SELECT count(DISTINCT user_id) FROM public.video_likes WHERE video_id = target) WHERE id = target;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.video_likes_bump_count() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guard_video_like_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.likes_count := (SELECT count(DISTINCT user_id) FROM public.video_likes WHERE video_id = NEW.id);
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.guard_video_like_count() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_video_like_count BEFORE INSERT OR UPDATE OF likes_count ON public.videos FOR EACH ROW EXECUTE FUNCTION public.guard_video_like_count();
UPDATE public.videos v SET likes_count = (SELECT count(DISTINCT user_id) FROM public.video_likes l WHERE l.video_id = v.id) WHERE likes_count IS DISTINCT FROM (SELECT count(DISTINCT user_id) FROM public.video_likes l WHERE l.video_id = v.id);

CREATE OR REPLACE FUNCTION public.set_video_like(_video_id uuid, _liked boolean)
RETURNS TABLE(liked boolean, likes_count bigint)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE viewer uuid := auth.uid();
BEGIN
  IF viewer IS NULL THEN RAISE EXCEPTION 'Login required' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.videos WHERE id = _video_id AND NOT deleted AND NOT is_draft) THEN
    RAISE EXCEPTION 'Video unavailable' USING ERRCODE = '42501';
  END IF;
  IF _liked THEN
    INSERT INTO public.video_likes(video_id,user_id) VALUES (_video_id,viewer) ON CONFLICT(video_id,user_id) DO NOTHING;
  ELSE
    DELETE FROM public.video_likes WHERE video_id=_video_id AND user_id=viewer;
  END IF;
  RETURN QUERY SELECT EXISTS(SELECT 1 FROM public.video_likes WHERE video_id=_video_id AND user_id=viewer), v.likes_count::bigint FROM public.videos v WHERE v.id=_video_id;
END; $$;
REVOKE ALL ON FUNCTION public.set_video_like(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_video_like(uuid,boolean) TO authenticated, service_role;