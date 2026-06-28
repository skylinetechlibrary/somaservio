
CREATE TABLE IF NOT EXISTS public.r2_migration_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  source_bucket TEXT NOT NULL,
  source_path TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  size_bytes BIGINT,
  content_type TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  error TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (source_bucket, source_path)
);

CREATE INDEX IF NOT EXISTS idx_r2_migration_log_status ON public.r2_migration_log (status);
CREATE INDEX IF NOT EXISTS idx_r2_migration_log_bucket ON public.r2_migration_log (source_bucket);

GRANT SELECT ON public.r2_migration_log TO authenticated;
GRANT ALL ON public.r2_migration_log TO service_role;

ALTER TABLE public.r2_migration_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view migration log"
  ON public.r2_migration_log FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_r2_migration_log_updated_at
  BEFORE UPDATE ON public.r2_migration_log
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
