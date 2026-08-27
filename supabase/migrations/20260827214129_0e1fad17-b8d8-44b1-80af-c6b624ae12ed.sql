
ALTER TABLE public.school_downloads ADD COLUMN IF NOT EXISTS is_downloadable boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.school_review_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.school_reviews(id) ON DELETE CASCADE,
  school_id uuid NOT NULL,
  user_id uuid NOT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.school_review_replies TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_review_replies TO authenticated;
GRANT ALL ON public.school_review_replies TO service_role;
ALTER TABLE public.school_review_replies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Replies are viewable by everyone" ON public.school_review_replies FOR SELECT USING (true);
CREATE POLICY "Users can create their own replies" ON public.school_review_replies FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own replies" ON public.school_review_replies FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users or school owners can delete replies" ON public.school_review_replies FOR DELETE TO authenticated USING (auth.uid() = user_id OR public.is_school_owner(school_id, auth.uid()));

CREATE TABLE IF NOT EXISTS public.school_review_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.school_reviews(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (review_id, user_id)
);
GRANT SELECT ON public.school_review_likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.school_review_likes TO authenticated;
GRANT ALL ON public.school_review_likes TO service_role;
ALTER TABLE public.school_review_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Likes are viewable by everyone" ON public.school_review_likes FOR SELECT USING (true);
CREATE POLICY "Users can like reviews" ON public.school_review_likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can remove their own likes" ON public.school_review_likes FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.notify_on_review_like()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target uuid;
BEGIN
  SELECT user_id INTO target FROM public.school_reviews WHERE id = NEW.review_id;
  IF target IS NOT NULL AND target <> NEW.user_id THEN
    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    VALUES (target, 'review_like', NEW.review_id, 'school_review', 'Someone liked your school review');
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_notify_on_review_like ON public.school_review_likes;
CREATE TRIGGER trg_notify_on_review_like AFTER INSERT ON public.school_review_likes
FOR EACH ROW EXECUTE FUNCTION public.notify_on_review_like();

CREATE OR REPLACE FUNCTION public.notify_on_review_reply()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target uuid;
BEGIN
  SELECT user_id INTO target FROM public.school_reviews WHERE id = NEW.review_id;
  IF target IS NOT NULL AND target <> NEW.user_id THEN
    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    VALUES (target, 'review_reply', NEW.review_id, 'school_review', 'Someone replied to your school review');
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_notify_on_review_reply ON public.school_review_replies;
CREATE TRIGGER trg_notify_on_review_reply AFTER INSERT ON public.school_review_replies
FOR EACH ROW EXECUTE FUNCTION public.notify_on_review_reply();
