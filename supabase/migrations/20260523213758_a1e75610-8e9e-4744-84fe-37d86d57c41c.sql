
-- ========= ANTHEMS =========
CREATE TABLE public.anthems (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT UNIQUE,
  category TEXT NOT NULL DEFAULT 'national',
  region TEXT,
  tribe_or_kingdom TEXT,
  language TEXT,
  cover_url TEXT,
  audio_url TEXT NOT NULL,
  video_url TEXT,
  lyrics TEXT,
  translation TEXT,
  meaning TEXT,
  duration_seconds INTEGER DEFAULT 0,
  uploader_id UUID,
  is_published BOOLEAN NOT NULL DEFAULT true,
  views INTEGER NOT NULL DEFAULT 0,
  likes_count INTEGER NOT NULL DEFAULT 0,
  downloads_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_anthems_category ON public.anthems(category);
CREATE INDEX idx_anthems_region ON public.anthems(region);
CREATE INDEX idx_anthems_created_at ON public.anthems(created_at DESC);

ALTER TABLE public.anthems ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published anthems"
  ON public.anthems FOR SELECT
  USING (is_published = true OR uploader_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert anthems"
  ON public.anthems FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update anthems"
  ON public.anthems FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete anthems"
  ON public.anthems FOR DELETE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_anthems_updated_at
  BEFORE UPDATE ON public.anthems
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ========= LIKES =========
CREATE TABLE public.anthem_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anthem_id UUID NOT NULL REFERENCES public.anthems(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(anthem_id, user_id)
);
ALTER TABLE public.anthem_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read likes" ON public.anthem_likes FOR SELECT USING (true);
CREATE POLICY "Users insert own likes" ON public.anthem_likes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own likes" ON public.anthem_likes FOR DELETE USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.anthem_likes_count_trg()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.anthems SET likes_count = likes_count + 1 WHERE id = NEW.anthem_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.anthems SET likes_count = GREATEST(0, likes_count - 1) WHERE id = OLD.anthem_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER trg_anthem_likes_count
AFTER INSERT OR DELETE ON public.anthem_likes
FOR EACH ROW EXECUTE FUNCTION public.anthem_likes_count_trg();

-- ========= SAVES =========
CREATE TABLE public.anthem_saves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anthem_id UUID NOT NULL REFERENCES public.anthems(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(anthem_id, user_id)
);
ALTER TABLE public.anthem_saves ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own saves" ON public.anthem_saves FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own saves" ON public.anthem_saves FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own saves" ON public.anthem_saves FOR DELETE USING (auth.uid() = user_id);

-- ========= COMMENTS =========
CREATE TABLE public.anthem_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anthem_id UUID NOT NULL REFERENCES public.anthems(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.anthem_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read comments" ON public.anthem_comments FOR SELECT USING (true);
CREATE POLICY "Users insert own comments" ON public.anthem_comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own comments" ON public.anthem_comments FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own comments" ON public.anthem_comments FOR DELETE USING (auth.uid() = user_id);

-- ========= STORAGE =========
INSERT INTO storage.buckets (id, name, public) VALUES ('anthem-covers', 'anthem-covers', true)
  ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('anthem-audio', 'anthem-audio', true)
  ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read anthem covers" ON storage.objects FOR SELECT USING (bucket_id = 'anthem-covers');
CREATE POLICY "Auth upload anthem covers" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'anthem-covers' AND auth.role() = 'authenticated');
CREATE POLICY "Auth update anthem covers" ON storage.objects FOR UPDATE USING (bucket_id = 'anthem-covers' AND auth.role() = 'authenticated');
CREATE POLICY "Auth delete anthem covers" ON storage.objects FOR DELETE USING (bucket_id = 'anthem-covers' AND auth.role() = 'authenticated');

CREATE POLICY "Public read anthem audio" ON storage.objects FOR SELECT USING (bucket_id = 'anthem-audio');
CREATE POLICY "Auth upload anthem audio" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'anthem-audio' AND auth.role() = 'authenticated');
CREATE POLICY "Auth update anthem audio" ON storage.objects FOR UPDATE USING (bucket_id = 'anthem-audio' AND auth.role() = 'authenticated');
CREATE POLICY "Auth delete anthem audio" ON storage.objects FOR DELETE USING (bucket_id = 'anthem-audio' AND auth.role() = 'authenticated');
