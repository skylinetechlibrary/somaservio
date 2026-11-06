CREATE TABLE public.video_comment_likes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 comment_id uuid NOT NULL REFERENCES public.video_comments(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 education_level text,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(comment_id,user_id)
);
GRANT SELECT, INSERT, DELETE ON public.video_comment_likes TO authenticated;
GRANT ALL ON public.video_comment_likes TO service_role;
ALTER TABLE public.video_comment_likes ENABLE ROW LEVEL SECURITY;
CREATE INDEX video_comment_likes_level_idx ON public.video_comment_likes(education_level);
CREATE POLICY "Own accessible comment likes" ON public.video_comment_likes FOR SELECT TO authenticated USING (user_id=auth.uid() AND EXISTS(SELECT 1 FROM public.video_comments c JOIN public.videos v ON v.id=c.video_id WHERE c.id=comment_id AND NOT coalesce(c.is_hidden,false)));
CREATE POLICY "Like accessible comments as self" ON public.video_comment_likes FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid() AND EXISTS(SELECT 1 FROM public.video_comments c JOIN public.videos v ON v.id=c.video_id WHERE c.id=comment_id AND NOT coalesce(c.is_hidden,false)));
CREATE POLICY "Unlike own comments" ON public.video_comment_likes FOR DELETE TO authenticated USING(user_id=auth.uid());
CREATE POLICY "Level isolation: video_comment_likes" ON public.video_comment_likes AS RESTRICTIVE FOR ALL TO authenticated USING(EXISTS(SELECT 1 FROM public.video_comments c JOIN public.videos v ON v.id=c.video_id WHERE c.id=comment_id)) WITH CHECK(EXISTS(SELECT 1 FROM public.video_comments c JOIN public.videos v ON v.id=c.video_id WHERE c.id=comment_id));
CREATE POLICY "Comments inherit video access" ON public.video_comments AS RESTRICTIVE FOR ALL TO public USING(EXISTS(SELECT 1 FROM public.videos v WHERE v.id=video_id)) WITH CHECK(EXISTS(SELECT 1 FROM public.videos v WHERE v.id=video_id));
CREATE OR REPLACE FUNCTION public.video_comment_before_write() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE parent_video uuid;
BEGIN
 IF TG_OP='DELETE' THEN PERFORM 1 FROM public.videos WHERE id=OLD.video_id FOR UPDATE; RETURN OLD; END IF;
 IF TG_OP='UPDATE' AND (NEW.video_id IS DISTINCT FROM OLD.video_id OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.parent_id IS DISTINCT FROM OLD.parent_id) THEN RAISE EXCEPTION 'Comment ownership and thread cannot change'; END IF;
 PERFORM 1 FROM public.videos WHERE id=NEW.video_id FOR UPDATE;
 IF NEW.parent_id IS NOT NULL THEN
  SELECT video_id INTO parent_video FROM public.video_comments WHERE id=NEW.parent_id AND NOT coalesce(is_hidden,false);
  IF parent_video IS DISTINCT FROM NEW.video_id THEN RAISE EXCEPTION 'Reply must belong to the same visible video thread'; END IF;
 END IF;
 IF TG_OP='INSERT' THEN NEW.likes_count:=0;
 ELSE NEW.likes_count:=(SELECT count(*) FROM public.video_comment_likes WHERE comment_id=NEW.id); NEW.updated_at:=now(); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER video_comment_before_write BEFORE INSERT OR UPDATE OR DELETE ON public.video_comments FOR EACH ROW EXECUTE FUNCTION public.video_comment_before_write();
CREATE OR REPLACE FUNCTION public.video_comments_bump_count() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid;
BEGIN
 IF TG_OP='DELETE' THEN target:=OLD.video_id; ELSE target:=NEW.video_id; END IF;
 UPDATE public.videos SET comments_count=(SELECT count(*) FROM public.video_comments WHERE video_id=target AND NOT coalesce(is_hidden,false)) WHERE id=target;
 RETURN NULL;
END $$;
CREATE TRIGGER video_comments_visibility_count AFTER UPDATE OF is_hidden ON public.video_comments FOR EACH ROW EXECUTE FUNCTION public.video_comments_bump_count();
CREATE OR REPLACE FUNCTION public.video_comment_like_before_write() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid; video_target uuid; level_value text;
BEGIN
 IF TG_OP='DELETE' THEN target:=OLD.comment_id; ELSE target:=NEW.comment_id; END IF;
 SELECT c.video_id,v.level INTO video_target,level_value FROM public.video_comments c JOIN public.videos v ON v.id=c.video_id WHERE c.id=target;
 PERFORM 1 FROM public.videos WHERE id=video_target FOR UPDATE;
 PERFORM 1 FROM public.video_comments WHERE id=target FOR UPDATE;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 NEW.education_level:=level_value; RETURN NEW;
END $$;
CREATE TRIGGER video_comment_like_before_write BEFORE INSERT OR DELETE ON public.video_comment_likes FOR EACH ROW EXECUTE FUNCTION public.video_comment_like_before_write();
CREATE OR REPLACE FUNCTION public.video_comment_like_count() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid;
BEGIN
 IF TG_OP='DELETE' THEN target:=OLD.comment_id; ELSE target:=NEW.comment_id; END IF;
 UPDATE public.video_comments SET likes_count=(SELECT count(*) FROM public.video_comment_likes WHERE comment_id=target) WHERE id=target;
 RETURN NULL;
END $$;
CREATE TRIGGER video_comment_like_count AFTER INSERT OR DELETE ON public.video_comment_likes FOR EACH ROW EXECUTE FUNCTION public.video_comment_like_count();
CREATE OR REPLACE FUNCTION public.set_video_comment_like(p_comment_id uuid,p_liked boolean) RETURNS TABLE(liked boolean,likes_count integer) LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Login required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.video_comments c JOIN public.videos v ON v.id=c.video_id WHERE c.id=p_comment_id AND NOT coalesce(c.is_hidden,false)) THEN RAISE EXCEPTION 'Comment unavailable'; END IF;
 IF p_liked THEN INSERT INTO public.video_comment_likes(comment_id,user_id) VALUES(p_comment_id,auth.uid()) ON CONFLICT(comment_id,user_id) DO NOTHING;
 ELSE DELETE FROM public.video_comment_likes WHERE comment_id=p_comment_id AND user_id=auth.uid(); END IF;
 RETURN QUERY SELECT EXISTS(SELECT 1 FROM public.video_comment_likes l WHERE l.comment_id=p_comment_id AND l.user_id=auth.uid()),c.likes_count FROM public.video_comments c WHERE c.id=p_comment_id;
END $$;
REVOKE ALL ON FUNCTION public.set_video_comment_like(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_video_comment_like(uuid,boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.video_comment_before_write(),public.video_comments_bump_count(),public.video_comment_like_before_write(),public.video_comment_like_count() FROM PUBLIC,anon,authenticated;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='video_comments') THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.video_comments; END IF; END $$;