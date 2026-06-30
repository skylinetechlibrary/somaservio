
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS content_hash text,
  ADD COLUMN IF NOT EXISTS original_filename text,
  ADD COLUMN IF NOT EXISTS file_size bigint,
  ADD COLUMN IF NOT EXISTS resolution text,
  ADD COLUMN IF NOT EXISTS codec text,
  ADD COLUMN IF NOT EXISTS processing_status text DEFAULT 'ready',
  ADD COLUMN IF NOT EXISTS copyright_acknowledged_at timestamptz;
CREATE INDEX IF NOT EXISTS videos_content_hash_idx ON public.videos(content_hash);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS banner_url text,
  ADD COLUMN IF NOT EXISTS social_links jsonb DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.copyright_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL,
  content_type text NOT NULL,
  content_id uuid NOT NULL,
  original_url text,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.copyright_claims TO authenticated;
GRANT ALL ON public.copyright_claims TO service_role;

ALTER TABLE public.copyright_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reporters can view their own claims"
  ON public.copyright_claims FOR SELECT TO authenticated
  USING (auth.uid() = reporter_id OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated can create claims"
  ON public.copyright_claims FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Admins can update claims"
  ON public.copyright_claims FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER copyright_claims_updated_at
  BEFORE UPDATE ON public.copyright_claims
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
