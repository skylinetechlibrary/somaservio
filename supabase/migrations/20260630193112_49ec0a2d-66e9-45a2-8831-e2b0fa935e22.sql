
-- ============ content_events ============
CREATE TABLE IF NOT EXISTS public.content_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  session_id text,
  content_type text NOT NULL CHECK (content_type IN ('video','resource','anthem','live')),
  content_id uuid NOT NULL,
  owner_id uuid,
  event_type text NOT NULL CHECK (event_type IN ('view','watch_heartbeat','complete','download','share','like')),
  seconds integer DEFAULT 0,
  position integer DEFAULT 0,
  referrer text,
  path text,
  device text,
  os text,
  browser text,
  country text,
  region text,
  city text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT INSERT ON public.content_events TO anon, authenticated;
GRANT SELECT ON public.content_events TO authenticated;
GRANT ALL ON public.content_events TO service_role;

CREATE INDEX IF NOT EXISTS content_events_owner_idx ON public.content_events(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS content_events_content_idx ON public.content_events(content_type, content_id, created_at DESC);
CREATE INDEX IF NOT EXISTS content_events_user_idx ON public.content_events(user_id, created_at DESC);

ALTER TABLE public.content_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert events"
  ON public.content_events FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Owners can read their content events"
  ON public.content_events FOR SELECT
  TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

-- ============ video_watch_sessions ============
CREATE TABLE IF NOT EXISTS public.video_watch_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL,
  owner_id uuid,
  user_id uuid,
  session_id text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_heartbeat_at timestamptz NOT NULL DEFAULT now(),
  watched_seconds integer NOT NULL DEFAULT 0,
  duration_seconds integer,
  completed boolean NOT NULL DEFAULT false,
  device text,
  country text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (video_id, session_id)
);

GRANT INSERT, UPDATE, SELECT ON public.video_watch_sessions TO anon, authenticated;
GRANT ALL ON public.video_watch_sessions TO service_role;

CREATE INDEX IF NOT EXISTS vws_owner_idx ON public.video_watch_sessions(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS vws_video_idx ON public.video_watch_sessions(video_id);

ALTER TABLE public.video_watch_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Insert watch session"
  ON public.video_watch_sessions FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Update own watch session by session_id"
  ON public.video_watch_sessions FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Read watch sessions if owner or self"
  ON public.video_watch_sessions FOR SELECT
  TO authenticated
  USING (owner_id = auth.uid() OR user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER vws_updated_at
  BEFORE UPDATE ON public.video_watch_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ videos.school_id ============
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS school_id uuid;
CREATE INDEX IF NOT EXISTS videos_school_idx ON public.videos(school_id);

-- ============ comments moderation flags ============
ALTER TABLE public.video_comments ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.anthem_comments ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;

-- ============ Realtime ============
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.video_comments;
  EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.anthem_comments;
  EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;
