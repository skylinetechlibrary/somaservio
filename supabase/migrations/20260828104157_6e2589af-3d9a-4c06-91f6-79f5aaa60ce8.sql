ALTER TABLE public.school_media
  ADD COLUMN IF NOT EXISTS is_downloadable boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS likes_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS share_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS download_count integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.school_media_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  media_id uuid NOT NULL REFERENCES public.school_media(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (media_id, user_id)
);

GRANT SELECT ON public.school_media_likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.school_media_likes TO authenticated;
GRANT ALL ON public.school_media_likes TO service_role;

ALTER TABLE public.school_media_likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view media likes"
  ON public.school_media_likes FOR SELECT USING (true);

CREATE POLICY "Users can like media"
  ON public.school_media_likes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unlike their own like"
  ON public.school_media_likes FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.school_media_likes_count_trg()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.school_media SET likes_count = likes_count + 1 WHERE id = NEW.media_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.school_media SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = OLD.media_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_school_media_likes_count ON public.school_media_likes;
CREATE TRIGGER trg_school_media_likes_count
AFTER INSERT OR DELETE ON public.school_media_likes
FOR EACH ROW EXECUTE FUNCTION public.school_media_likes_count_trg();

CREATE OR REPLACE FUNCTION public.increment_school_media_stat(_media_id uuid, _stat text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _stat = 'share' THEN
    UPDATE public.school_media SET share_count = share_count + 1 WHERE id = _media_id;
  ELSIF _stat = 'download' THEN
    UPDATE public.school_media SET download_count = download_count + 1 WHERE id = _media_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_school_media_stat(uuid, text) TO anon, authenticated;