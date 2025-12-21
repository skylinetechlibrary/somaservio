-- Add counters for shares/bookmarks
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS shares_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bookmarks_count INTEGER NOT NULL DEFAULT 0;

-- Track shares (for analytics + counter trigger)
CREATE TABLE IF NOT EXISTS public.video_shares (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  video_id UUID NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.video_shares ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
CREATE POLICY "Users can share videos"
  ON public.video_shares FOR INSERT
  WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
CREATE POLICY "Users can view their own shares"
  ON public.video_shares FOR SELECT
  USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_video_shares_video_id ON public.video_shares(video_id);

-- Trigger helpers: keep videos.*_count in sync
CREATE OR REPLACE FUNCTION public.video_likes_bump_count()
RETURNS TRIGGER AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    UPDATE public.videos
      SET likes_count = GREATEST(0, COALESCE(likes_count, 0) + 1)
    WHERE id = NEW.video_id;
    RETURN NEW;
  ELSIF (TG_OP = 'DELETE') THEN
    UPDATE public.videos
      SET likes_count = GREATEST(0, COALESCE(likes_count, 0) - 1)
    WHERE id = OLD.video_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_video_likes_bump_count_insert ON public.video_likes;
CREATE TRIGGER trg_video_likes_bump_count_insert
AFTER INSERT ON public.video_likes
FOR EACH ROW EXECUTE FUNCTION public.video_likes_bump_count();

DROP TRIGGER IF EXISTS trg_video_likes_bump_count_delete ON public.video_likes;
CREATE TRIGGER trg_video_likes_bump_count_delete
AFTER DELETE ON public.video_likes
FOR EACH ROW EXECUTE FUNCTION public.video_likes_bump_count();

CREATE OR REPLACE FUNCTION public.video_comments_bump_count()
RETURNS TRIGGER AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    UPDATE public.videos
      SET comments_count = GREATEST(0, COALESCE(comments_count, 0) + 1)
    WHERE id = NEW.video_id;
    RETURN NEW;
  ELSIF (TG_OP = 'DELETE') THEN
    UPDATE public.videos
      SET comments_count = GREATEST(0, COALESCE(comments_count, 0) - 1)
    WHERE id = OLD.video_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_video_comments_bump_count_insert ON public.video_comments;
CREATE TRIGGER trg_video_comments_bump_count_insert
AFTER INSERT ON public.video_comments
FOR EACH ROW EXECUTE FUNCTION public.video_comments_bump_count();

DROP TRIGGER IF EXISTS trg_video_comments_bump_count_delete ON public.video_comments;
CREATE TRIGGER trg_video_comments_bump_count_delete
AFTER DELETE ON public.video_comments
FOR EACH ROW EXECUTE FUNCTION public.video_comments_bump_count();

CREATE OR REPLACE FUNCTION public.saved_videos_bump_count()
RETURNS TRIGGER AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    UPDATE public.videos
      SET bookmarks_count = GREATEST(0, COALESCE(bookmarks_count, 0) + 1)
    WHERE id = NEW.video_id;
    RETURN NEW;
  ELSIF (TG_OP = 'DELETE') THEN
    UPDATE public.videos
      SET bookmarks_count = GREATEST(0, COALESCE(bookmarks_count, 0) - 1)
    WHERE id = OLD.video_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_saved_videos_bump_count_insert ON public.saved_videos;
CREATE TRIGGER trg_saved_videos_bump_count_insert
AFTER INSERT ON public.saved_videos
FOR EACH ROW EXECUTE FUNCTION public.saved_videos_bump_count();

DROP TRIGGER IF EXISTS trg_saved_videos_bump_count_delete ON public.saved_videos;
CREATE TRIGGER trg_saved_videos_bump_count_delete
AFTER DELETE ON public.saved_videos
FOR EACH ROW EXECUTE FUNCTION public.saved_videos_bump_count();

CREATE OR REPLACE FUNCTION public.video_shares_bump_count()
RETURNS TRIGGER AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    UPDATE public.videos
      SET shares_count = GREATEST(0, COALESCE(shares_count, 0) + 1)
    WHERE id = NEW.video_id;
    RETURN NEW;
  ELSIF (TG_OP = 'DELETE') THEN
    UPDATE public.videos
      SET shares_count = GREATEST(0, COALESCE(shares_count, 0) - 1)
    WHERE id = OLD.video_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_video_shares_bump_count_insert ON public.video_shares;
CREATE TRIGGER trg_video_shares_bump_count_insert
AFTER INSERT ON public.video_shares
FOR EACH ROW EXECUTE FUNCTION public.video_shares_bump_count();

DROP TRIGGER IF EXISTS trg_video_shares_bump_count_delete ON public.video_shares;
CREATE TRIGGER trg_video_shares_bump_count_delete
AFTER DELETE ON public.video_shares
FOR EACH ROW EXECUTE FUNCTION public.video_shares_bump_count();

CREATE OR REPLACE FUNCTION public.video_views_bump_count()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.videos
    SET views_count = GREATEST(0, COALESCE(views_count, 0) + 1)
  WHERE id = NEW.video_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_video_views_bump_count_insert ON public.video_views;
CREATE TRIGGER trg_video_views_bump_count_insert
AFTER INSERT ON public.video_views
FOR EACH ROW EXECUTE FUNCTION public.video_views_bump_count();
