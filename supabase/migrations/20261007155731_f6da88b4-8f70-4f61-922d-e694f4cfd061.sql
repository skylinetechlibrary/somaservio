
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS poster_url text,
  ADD COLUMN IF NOT EXISTS hls_master_key text,
  ADD COLUMN IF NOT EXISTS source_width integer,
  ADD COLUMN IF NOT EXISTS source_height integer,
  ADD COLUMN IF NOT EXISTS source_audio_codec text,
  ADD COLUMN IF NOT EXISTS source_bitrate bigint,
  ADD COLUMN IF NOT EXISTS source_fps numeric(6,3),
  ADD COLUMN IF NOT EXISTS source_mime_type text,
  ADD COLUMN IF NOT EXISTS processing_job_id uuid,
  ADD COLUMN IF NOT EXISTS processed_at timestamptz,
  ADD COLUMN IF NOT EXISTS processed_size_bytes bigint,
  ADD COLUMN IF NOT EXISTS storage_savings_bytes bigint,
  ADD COLUMN IF NOT EXISTS original_cleanup_eligible boolean NOT NULL DEFAULT false;

CREATE TABLE public.media_processing_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type text NOT NULL CHECK (resource_type IN ('video','course_lesson','school_media','anthem')),
  media_id uuid NOT NULL,
  user_id uuid,
  school_id uuid,
  source_bucket text NOT NULL,
  source_object_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','queued','processing','completed','failed','cancelled')),
  stage text NOT NULL DEFAULT 'queued' CHECK (stage IN ('queued','downloading','inspecting','compressing','transcoding','packaging','uploading','verifying','cleanup','completed')),
  progress numeric(5,2) NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  source_width integer,
  source_height integer,
  source_duration numeric(12,3),
  source_video_codec text,
  source_audio_codec text,
  source_bitrate bigint,
  source_fps numeric(6,3),
  source_file_size bigint,
  source_mime_type text,
  requested_outputs jsonb NOT NULL DEFAULT '[]'::jsonb,
  completed_outputs jsonb NOT NULL DEFAULT '[]'::jsonb,
  error_message text,
  error_code text,
  retry_count integer NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  max_retries integer NOT NULL DEFAULT 3 CHECK (max_retries >= 0),
  worker_job_id text,
  queued_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  failed_at timestamptz,
  processing_duration_ms bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.media_processing_jobs TO authenticated;
GRANT ALL ON public.media_processing_jobs TO service_role;
ALTER TABLE public.media_processing_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Uploaders view own processing jobs" ON public.media_processing_jobs
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "School managers view school processing jobs" ON public.media_processing_jobs
  FOR SELECT TO authenticated USING (school_id IS NOT NULL AND public.can_manage_school(school_id));
CREATE POLICY "Admins view all processing jobs" ON public.media_processing_jobs
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE UNIQUE INDEX media_jobs_one_active_per_media
  ON public.media_processing_jobs (resource_type, media_id)
  WHERE status IN ('pending','queued','processing','completed');
CREATE INDEX media_jobs_status_idx ON public.media_processing_jobs (status, created_at);
CREATE INDEX media_jobs_media_idx ON public.media_processing_jobs (resource_type, media_id);
CREATE INDEX media_jobs_user_idx ON public.media_processing_jobs (user_id);
CREATE INDEX media_jobs_school_idx ON public.media_processing_jobs (school_id);
CREATE INDEX videos_processing_status_idx ON public.videos (processing_status);
CREATE INDEX videos_processing_job_idx ON public.videos (processing_job_id);

CREATE OR REPLACE FUNCTION public.media_jobs_before_write()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.status = 'queued' AND NEW.queued_at IS NULL THEN NEW.queued_at := now(); END IF;
  IF NEW.status = 'processing' AND NEW.started_at IS NULL THEN NEW.started_at := now(); END IF;
  IF NEW.status = 'completed' AND NEW.completed_at IS NULL THEN NEW.completed_at := now(); END IF;
  IF NEW.status = 'failed' AND NEW.failed_at IS NULL THEN NEW.failed_at := now(); END IF;
  IF NEW.started_at IS NOT NULL AND COALESCE(NEW.completed_at, NEW.failed_at) IS NOT NULL THEN
    NEW.processing_duration_ms := (EXTRACT(EPOCH FROM (COALESCE(NEW.completed_at, NEW.failed_at) - NEW.started_at)) * 1000)::bigint;
  END IF;
  IF NEW.retry_count > NEW.max_retries THEN
    RAISE EXCEPTION 'retry_count (%) exceeds max_retries (%)', NEW.retry_count, NEW.max_retries;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER media_jobs_before_write BEFORE INSERT OR UPDATE ON public.media_processing_jobs
  FOR EACH ROW EXECUTE FUNCTION public.media_jobs_before_write();

-- Server-only processing fields on videos: ordinary users cannot set/change them.
CREATE OR REPLACE FUNCTION public.guard_video_processing_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' OR current_user IN ('postgres','supabase_admin','service_role') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.poster_url := NULL; NEW.hls_master_key := NULL;
    NEW.source_width := NULL; NEW.source_height := NULL; NEW.source_audio_codec := NULL;
    NEW.source_bitrate := NULL; NEW.source_fps := NULL; NEW.source_mime_type := NULL;
    NEW.processing_job_id := NULL; NEW.processed_at := NULL;
    NEW.processed_size_bytes := NULL; NEW.storage_savings_bytes := NULL;
    NEW.original_cleanup_eligible := false;
  ELSE
    NEW.poster_url := OLD.poster_url; NEW.hls_master_key := OLD.hls_master_key;
    NEW.source_width := OLD.source_width; NEW.source_height := OLD.source_height;
    NEW.source_audio_codec := OLD.source_audio_codec; NEW.source_bitrate := OLD.source_bitrate;
    NEW.source_fps := OLD.source_fps; NEW.source_mime_type := OLD.source_mime_type;
    NEW.processing_job_id := OLD.processing_job_id; NEW.processed_at := OLD.processed_at;
    NEW.processed_size_bytes := OLD.processed_size_bytes; NEW.storage_savings_bytes := OLD.storage_savings_bytes;
    NEW.original_cleanup_eligible := OLD.original_cleanup_eligible;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_video_processing_fields BEFORE INSERT OR UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.guard_video_processing_fields();
