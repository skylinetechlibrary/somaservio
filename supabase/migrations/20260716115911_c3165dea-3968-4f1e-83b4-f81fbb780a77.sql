
-- Extend school_media with metadata for public Memo page
ALTER TABLE public.school_media
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'others',
  ADD COLUMN IF NOT EXISTS album text,
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS class_id text,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS cover_url text,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS image_path text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS school_media_school_category_idx ON public.school_media(school_id, category);
CREATE INDEX IF NOT EXISTS school_media_school_album_idx ON public.school_media(school_id, album);

CREATE OR REPLACE FUNCTION public.school_media_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS school_media_touch_updated_at ON public.school_media;
CREATE TRIGGER school_media_touch_updated_at
BEFORE UPDATE ON public.school_media
FOR EACH ROW EXECUTE FUNCTION public.school_media_touch_updated_at();
