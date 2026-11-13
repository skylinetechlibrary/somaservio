-- 1) Server-only ownership binding for generic stored files
CREATE TABLE IF NOT EXISTS public.r2_object_owners (
  bucket text NOT NULL,
  object_path text NOT NULL,
  owner_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bucket, object_path)
);
REVOKE ALL ON public.r2_object_owners FROM anon, authenticated;
GRANT ALL ON public.r2_object_owners TO service_role;
ALTER TABLE public.r2_object_owners ENABLE ROW LEVEL SECURITY;
-- No policies: only the server (service role) reads or writes ownership.
CREATE INDEX IF NOT EXISTS r2_object_owners_owner_idx ON public.r2_object_owners (owner_id);

-- Backfill owners of existing library files from their records.
INSERT INTO public.r2_object_owners (bucket, object_path, owner_id)
SELECT DISTINCT ON (r.file_path) 'library-resources', r.file_path, COALESCE(r.uploaded_by_user_id, r.uploader_id)
FROM public.resources r
WHERE r.file_path IS NOT NULL AND r.file_path <> '' AND r.file_path !~ '^https?://'
  AND COALESCE(r.uploaded_by_user_id, r.uploader_id) IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.r2_object_owners (bucket, object_path, owner_id)
SELECT DISTINCT ON (r.thumbnail_path) 'thumbnails', r.thumbnail_path, COALESCE(r.uploaded_by_user_id, r.uploader_id)
FROM public.resources r
WHERE r.thumbnail_path IS NOT NULL AND r.thumbnail_path <> '' AND r.thumbnail_path !~ '^https?://'
  AND COALESCE(r.uploaded_by_user_id, r.uploader_id) IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.r2_object_owners (bucket, object_path, owner_id)
SELECT DISTINCT ON (a.file_path) 'library-resources', a.file_path, a.uploader_id
FROM public.resource_attachments a
WHERE a.file_path IS NOT NULL AND a.file_path <> '' AND a.file_path !~ '^https?://' AND a.uploader_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- 2) Watch-session aggregate: a viewer can only ever update their own session row
CREATE OR REPLACE FUNCTION public.record_video_watch_session(
  _video_id uuid, _session_id text, _user_id uuid, _watched_seconds integer,
  _duration_seconds integer, _completed boolean, _country text, _device text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_owner uuid;
BEGIN
  IF _video_id IS NULL OR _session_id IS NULL OR length(_session_id) = 0 OR length(_session_id) > 64 THEN
    RETURN;
  END IF;
  -- Owner comes from the video itself, never from the request.
  SELECT user_id INTO v_owner FROM public.videos WHERE id = _video_id;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO public.video_watch_sessions AS s
    (video_id, owner_id, user_id, session_id, watched_seconds, duration_seconds, completed, last_heartbeat_at, country, device)
  VALUES
    (_video_id, v_owner, _user_id, _session_id, GREATEST(0, LEAST(COALESCE(_watched_seconds, 0), 86400)),
     CASE WHEN _duration_seconds IS NULL THEN NULL ELSE GREATEST(0, LEAST(_duration_seconds, 86400)) END,
     COALESCE(_completed, false), now(), left(_country, 8), left(_device, 32))
  ON CONFLICT (video_id, session_id) DO UPDATE SET
    watched_seconds = EXCLUDED.watched_seconds,
    duration_seconds = COALESCE(EXCLUDED.duration_seconds, s.duration_seconds),
    completed = s.completed OR EXCLUDED.completed,
    last_heartbeat_at = now(),
    country = EXCLUDED.country,
    device = EXCLUDED.device,
    updated_at = now()
  -- Only the same viewer (same account, or same signed-out session) may update the row.
  WHERE s.user_id IS NOT DISTINCT FROM EXCLUDED.user_id;
END; $$;
REVOKE ALL ON FUNCTION public.record_video_watch_session(uuid, text, uuid, integer, integer, boolean, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_video_watch_session(uuid, text, uuid, integer, integer, boolean, text, text) TO service_role;

-- 3) Learners can no longer edit their own enrollment rows (e.g. un-revoke access).
-- Progress is written by the set_course_lesson_progress function.
DROP POLICY IF EXISTS "Learners update own enrollment state" ON public.course_enrollments;

-- 4) A buyer can no longer mark their own order as paid. Course managers
-- (owner, school publishers) or platform admins confirm payment manually.
CREATE OR REPLACE FUNCTION public.confirm_demo_course_payment(_order_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); o record; eid uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO o FROM public.course_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF NOT public.can_manage_course(o.course_id) THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF o.learner_id = uid AND NOT public.has_role(uid, 'admin') THEN
    RAISE EXCEPTION 'Payment must be confirmed by the course team';
  END IF;
  IF o.status = 'cancelled' THEN RAISE EXCEPTION 'Order cancelled'; END IF;
  IF o.status = 'paid' THEN
    SELECT id INTO eid FROM public.course_enrollments WHERE course_id = o.course_id AND learner_id = o.learner_id;
    RETURN eid;
  END IF;

  UPDATE public.course_orders SET status = 'paid', updated_at = now() WHERE id = _order_id;
  INSERT INTO public.course_payments(order_id, course_id, learner_id, amount, currency, provider, status, is_demo)
  VALUES (_order_id, o.course_id, o.learner_id, o.amount, o.currency, 'demo', 'succeeded', true);

  INSERT INTO public.course_enrollments(course_id, learner_id, order_id)
  VALUES (o.course_id, o.learner_id, _order_id)
  ON CONFLICT (course_id, learner_id) DO UPDATE SET status = 'active', order_id = EXCLUDED.order_id
  RETURNING id INTO eid;
  RETURN eid;
END; $$;
REVOKE ALL ON FUNCTION public.confirm_demo_course_payment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_demo_course_payment(uuid) TO authenticated, service_role;