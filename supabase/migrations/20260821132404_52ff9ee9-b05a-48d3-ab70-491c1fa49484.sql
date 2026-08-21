
-- =========================================================
-- SOMA KONNECT RECOMMENDATION ENGINE (intelligence layer)
-- =========================================================

-- 1. Explicit user feedback -------------------------------------------------
CREATE TABLE IF NOT EXISTS public.content_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  content_type text NOT NULL CHECK (content_type IN ('video','live','resource')),
  content_id uuid NOT NULL,
  creator_id uuid,
  feedback text NOT NULL CHECK (feedback IN ('not_interested','hide_creator','reported')),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, content_type, content_id, feedback)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_feedback TO authenticated;
GRANT ALL ON public.content_feedback TO service_role;
ALTER TABLE public.content_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own content feedback"
  ON public.content_feedback FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS idx_content_feedback_user ON public.content_feedback (user_id, content_type, content_id);
CREATE INDEX IF NOT EXISTS idx_content_feedback_creator ON public.content_feedback (user_id, creator_id);

CREATE TRIGGER trg_content_feedback_updated_at
  BEFORE UPDATE ON public.content_feedback
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. Impressions (fatigue control) -----------------------------------------
CREATE TABLE IF NOT EXISTS public.recommendation_impressions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  content_type text NOT NULL,
  content_id uuid NOT NULL,
  surface text NOT NULL,
  score numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.recommendation_impressions TO authenticated;
GRANT ALL ON public.recommendation_impressions TO service_role;
ALTER TABLE public.recommendation_impressions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read their own impressions"
  ON public.recommendation_impressions FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Users log their own impressions"
  ON public.recommendation_impressions FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS idx_rec_impressions_user_content
  ON public.recommendation_impressions (user_id, content_id, created_at DESC);

-- 3. Aggregated engagement stats -------------------------------------------
CREATE TABLE IF NOT EXISTS public.content_engagement_stats (
  content_type text NOT NULL,
  content_id uuid NOT NULL,
  views bigint NOT NULL DEFAULT 0,
  unique_viewers bigint NOT NULL DEFAULT 0,
  completions bigint NOT NULL DEFAULT 0,
  replays bigint NOT NULL DEFAULT 0,
  avg_watch_seconds numeric NOT NULL DEFAULT 0,
  completion_rate numeric NOT NULL DEFAULT 0,
  quick_skips bigint NOT NULL DEFAULT 0,
  likes bigint NOT NULL DEFAULT 0,
  comments bigint NOT NULL DEFAULT 0,
  shares bigint NOT NULL DEFAULT 0,
  saves bigint NOT NULL DEFAULT 0,
  negative_feedback bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (content_type, content_id)
);

GRANT SELECT ON public.content_engagement_stats TO anon, authenticated;
GRANT ALL ON public.content_engagement_stats TO service_role;
ALTER TABLE public.content_engagement_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Aggregate engagement stats are public"
  ON public.content_engagement_stats FOR SELECT USING (true);

-- Refresh helper: aggregates only, no per-user data is exposed.
CREATE OR REPLACE FUNCTION public.refresh_content_engagement_stats(_force boolean DEFAULT false)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _last timestamptz;
  _rows integer;
BEGIN
  SELECT max(updated_at) INTO _last FROM public.content_engagement_stats;
  IF NOT _force AND _last IS NOT NULL AND _last > now() - interval '5 minutes' THEN
    RETURN 0;
  END IF;

  WITH ev AS (
    SELECT
      ce.content_type,
      ce.content_id,
      count(*) FILTER (WHERE ce.event_type = 'view')                                     AS views,
      count(DISTINCT coalesce(ce.user_id::text, ce.session_id))                          AS unique_viewers,
      count(*) FILTER (WHERE ce.event_type = 'complete')                                 AS completions,
      coalesce(avg(nullif(ce.seconds, 0)) FILTER (WHERE ce.event_type IN ('heartbeat','complete')), 0) AS avg_watch_seconds,
      count(*) FILTER (WHERE ce.event_type = 'view' AND coalesce(ce.seconds, 0) < 10)    AS quick_skips
    FROM public.content_events ce
    WHERE ce.created_at > now() - interval '180 days'
      AND ce.content_id IS NOT NULL
    GROUP BY 1, 2
  ), vid AS (
    SELECT 'video'::text AS content_type, v.id AS content_id,
           coalesce(v.likes_count,0)::bigint AS likes,
           coalesce(v.comments_count,0)::bigint AS comments,
           coalesce(v.shares_count,0)::bigint AS shares,
           coalesce(v.bookmarks_count,0)::bigint AS saves
    FROM public.videos v
    WHERE v.deleted = false
  ), neg AS (
    SELECT cf.content_type, cf.content_id, count(*)::bigint AS negative_feedback
    FROM public.content_feedback cf
    WHERE cf.feedback IN ('not_interested','reported')
    GROUP BY 1, 2
  ), merged AS (
    SELECT
      coalesce(ev.content_type, vid.content_type) AS content_type,
      coalesce(ev.content_id, vid.content_id)     AS content_id,
      coalesce(ev.views, 0)                       AS views,
      coalesce(ev.unique_viewers, 0)              AS unique_viewers,
      coalesce(ev.completions, 0)                 AS completions,
      greatest(0, coalesce(ev.views,0) - coalesce(ev.unique_viewers,0)) AS replays,
      coalesce(ev.avg_watch_seconds, 0)           AS avg_watch_seconds,
      CASE WHEN coalesce(ev.views,0) > 0
           THEN least(1, coalesce(ev.completions,0)::numeric / ev.views)
           ELSE 0 END                             AS completion_rate,
      coalesce(ev.quick_skips, 0)                 AS quick_skips,
      coalesce(vid.likes, 0)                      AS likes,
      coalesce(vid.comments, 0)                   AS comments,
      coalesce(vid.shares, 0)                     AS shares,
      coalesce(vid.saves, 0)                      AS saves
    FROM ev
    FULL OUTER JOIN vid
      ON vid.content_type = ev.content_type AND vid.content_id = ev.content_id
  )
  INSERT INTO public.content_engagement_stats AS s (
    content_type, content_id, views, unique_viewers, completions, replays,
    avg_watch_seconds, completion_rate, quick_skips, likes, comments, shares,
    saves, negative_feedback, updated_at
  )
  SELECT m.content_type, m.content_id, m.views, m.unique_viewers, m.completions, m.replays,
         m.avg_watch_seconds, m.completion_rate, m.quick_skips, m.likes, m.comments, m.shares,
         m.saves, coalesce(n.negative_feedback, 0), now()
  FROM merged m
  LEFT JOIN neg n ON n.content_type = m.content_type AND n.content_id = m.content_id
  WHERE m.content_id IS NOT NULL
  ON CONFLICT (content_type, content_id) DO UPDATE SET
    views = EXCLUDED.views,
    unique_viewers = EXCLUDED.unique_viewers,
    completions = EXCLUDED.completions,
    replays = EXCLUDED.replays,
    avg_watch_seconds = EXCLUDED.avg_watch_seconds,
    completion_rate = EXCLUDED.completion_rate,
    quick_skips = EXCLUDED.quick_skips,
    likes = EXCLUDED.likes,
    comments = EXCLUDED.comments,
    shares = EXCLUDED.shares,
    saves = EXCLUDED.saves,
    negative_feedback = EXCLUDED.negative_feedback,
    updated_at = now();

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_content_engagement_stats(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refresh_content_engagement_stats(boolean) TO authenticated, service_role;

-- 4. Personal watch signals (own rows only) ---------------------------------
CREATE OR REPLACE FUNCTION public.my_watch_signals()
RETURNS TABLE (content_id uuid, view_count integer, max_seconds integer, completed boolean, last_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ce.content_id,
         count(*) FILTER (WHERE ce.event_type = 'view')::int,
         coalesce(max(ce.seconds), 0)::int,
         bool_or(ce.event_type = 'complete'),
         max(ce.created_at)
  FROM public.content_events ce
  WHERE ce.user_id = auth.uid()
    AND ce.content_type = 'video'
    AND ce.content_id IS NOT NULL
    AND auth.uid() IS NOT NULL
  GROUP BY ce.content_id;
$$;

REVOKE ALL ON FUNCTION public.my_watch_signals() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_watch_signals() TO authenticated, service_role;

-- 5. Indexes for candidate queries -----------------------------------------
CREATE INDEX IF NOT EXISTS idx_videos_reco_class ON public.videos (curriculum_class_id) WHERE deleted = false;
CREATE INDEX IF NOT EXISTS idx_videos_reco_subject ON public.videos (curriculum_subject_id) WHERE deleted = false;
CREATE INDEX IF NOT EXISTS idx_videos_reco_country ON public.videos (country_id) WHERE deleted = false;
CREATE INDEX IF NOT EXISTS idx_videos_reco_created ON public.videos (created_at DESC) WHERE deleted = false;
CREATE INDEX IF NOT EXISTS idx_content_events_user_content ON public.content_events (user_id, content_type, content_id);
CREATE INDEX IF NOT EXISTS idx_live_sessions_active ON public.live_sessions (is_active, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_scheduled_sessions_upcoming ON public.scheduled_sessions (scheduled_for);

-- 6. Video recommendation engine -------------------------------------------
CREATE OR REPLACE FUNCTION public.recommend_videos(
  _surface text DEFAULT 'for_you',
  _school_id uuid DEFAULT NULL,
  _limit integer DEFAULT 20,
  _offset integer DEFAULT 0
)
RETURNS TABLE (
  video_id uuid,
  score numeric,
  relevant boolean,
  reason text,
  reason_code text
)
LANGUAGE sql
STABLE
AS $$
WITH me AS (
  SELECT p.id, p.country_id, p.curriculum_id, p.education_level
  FROM public.profiles p
  WHERE p.id = auth.uid()
),
learner_rows AS (
  SELECT sl.school_id, sl.curriculum_id, sc.curriculum_class_id, sc.subject_ids
  FROM public.school_learners sl
  LEFT JOIN public.school_classes sc ON sc.id = sl.class_id
  WHERE (sl.auth_user_id = auth.uid() OR sl.user_id = auth.uid())
    AND sl.status = 'active'
    AND (_school_id IS NULL OR sl.school_id = _school_id)
),
teacher_rows AS (
  SELECT st.school_id, st.class_ids, st.subjects
  FROM public.school_teachers st
  WHERE st.user_id = auth.uid()
    AND coalesce(st.status, 'active') = 'active'
    AND (_school_id IS NULL OR st.school_id = _school_id)
),
employment_rows AS (
  SELECT e.school_id, e.curriculum_ids, e.subjects
  FROM public.school_teacher_employments e
  WHERE e.user_id = auth.uid()
    AND coalesce(e.status, 'active') = 'active'
    AND (_school_id IS NULL OR e.school_id = _school_id)
),
my_schools AS (
  SELECT school_id FROM learner_rows
  UNION SELECT school_id FROM teacher_rows
  UNION SELECT school_id FROM employment_rows
),
teacher_class_uuids AS (
  SELECT DISTINCT c::uuid AS class_row_id
  FROM teacher_rows tr, unnest(coalesce(tr.class_ids, '{}'::text[])) AS c
  WHERE c ~ '^[0-9a-fA-F-]{36}$'
),
my_class_ids AS (
  SELECT curriculum_class_id FROM learner_rows WHERE curriculum_class_id IS NOT NULL
  UNION
  SELECT sc.curriculum_class_id
  FROM public.school_classes sc
  JOIN teacher_class_uuids t ON t.class_row_id = sc.id
  WHERE sc.curriculum_class_id IS NOT NULL
),
learner_subject_ids AS (
  SELECT DISTINCT ss.curriculum_subject_id
  FROM learner_rows lr, unnest(coalesce(lr.subject_ids, '{}'::uuid[])) AS sid
  JOIN public.school_subjects ss ON ss.id = sid
  WHERE ss.curriculum_subject_id IS NOT NULL
),
teacher_subject_ids AS (
  SELECT DISTINCT ss.curriculum_subject_id
  FROM public.school_subjects ss
  WHERE ss.curriculum_subject_id IS NOT NULL
    AND ss.school_id IN (SELECT school_id FROM my_schools)
    AND lower(ss.name) IN (
      SELECT lower(s) FROM teacher_rows tr, unnest(coalesce(tr.subjects, '{}'::text[])) AS s
      UNION
      SELECT lower(s) FROM employment_rows er, unnest(coalesce(er.subjects, '{}'::text[])) AS s
    )
),
class_subject_ids AS (
  SELECT DISTINCT cs.id AS curriculum_subject_id
  FROM public.curriculum_subjects cs
  WHERE cs.curriculum_class_id IN (SELECT curriculum_class_id FROM my_class_ids)
    AND coalesce(cs.is_active, true)
),
my_subject_ids AS (
  SELECT curriculum_subject_id FROM learner_subject_ids
  UNION SELECT curriculum_subject_id FROM teacher_subject_ids
),
my_curricula AS (
  SELECT curriculum_id FROM me WHERE curriculum_id IS NOT NULL
  UNION SELECT curriculum_id FROM learner_rows WHERE curriculum_id IS NOT NULL
  UNION
  SELECT c::uuid FROM employment_rows er, unnest(coalesce(er.curriculum_ids, '{}'::uuid[])) AS c
),
my_teachers AS (
  SELECT DISTINCT st.user_id
  FROM public.school_teachers st
  WHERE st.school_id IN (SELECT school_id FROM my_schools)
    AND st.user_id IS NOT NULL
    AND coalesce(st.status, 'active') = 'active'
  UNION
  SELECT DISTINCT e.user_id
  FROM public.school_teacher_employments e
  WHERE e.school_id IN (SELECT school_id FROM my_schools)
    AND coalesce(e.status, 'active') = 'active'
),
my_follows AS (
  SELECT f.following_id AS user_id FROM public.followers f WHERE f.follower_id = auth.uid()
),
saved AS (
  SELECT v.curriculum_subject_id, v.topic_id, v.subject
  FROM public.saved_videos sv JOIN public.videos v ON v.id = sv.video_id
  WHERE sv.user_id = auth.uid()
),
watch AS (
  SELECT * FROM public.my_watch_signals()
),
hidden_creators AS (
  SELECT DISTINCT cf.creator_id FROM public.content_feedback cf
  WHERE cf.user_id = auth.uid() AND cf.feedback = 'hide_creator' AND cf.creator_id IS NOT NULL
),
blocked AS (
  SELECT b.blocked_id AS user_id FROM public.blocked_users b WHERE b.blocker_id = auth.uid()
  UNION
  SELECT b.blocker_id FROM public.blocked_users b WHERE b.blocked_id = auth.uid()
),
impressions AS (
  SELECT ri.content_id, count(*) AS shown
  FROM public.recommendation_impressions ri
  WHERE ri.user_id = auth.uid() AND ri.created_at > now() - interval '7 days'
  GROUP BY ri.content_id
),
candidates AS (
  SELECT
    v.id,
    coalesce(v.owner_user_id, v.user_id) AS creator_id,
    v.published_school_id,
    v.created_at,
    v.curriculum_class_id,
    v.curriculum_subject_id,
    v.curriculum_id,
    v.country_id,
    v.level,
    v.subject,
    s.views, s.unique_viewers, s.completion_rate, s.avg_watch_seconds,
    s.replays, s.quick_skips, s.saves, s.shares, s.comments, s.likes,
    s.negative_feedback,
    coalesce(i.shown, 0) AS shown,
    w.view_count AS my_views,
    w.completed AS my_completed,
    w.max_seconds AS my_seconds,
    cf.feedback AS my_feedback,
    (SELECT count(*) FROM public.videos v2
      WHERE coalesce(v2.owner_user_id, v2.user_id) = coalesce(v.owner_user_id, v.user_id)
        AND v2.deleted = false) AS creator_video_count
  FROM public.videos v
  LEFT JOIN public.content_engagement_stats s
    ON s.content_type = 'video' AND s.content_id = v.id
  LEFT JOIN impressions i ON i.content_id = v.id
  LEFT JOIN watch w ON w.content_id = v.id
  LEFT JOIN public.content_feedback cf
    ON cf.user_id = auth.uid() AND cf.content_type = 'video' AND cf.content_id = v.id
       AND cf.feedback IN ('not_interested','reported')
  WHERE v.deleted = false
    AND coalesce(v.is_draft, false) = false
    AND coalesce(v.status, 'published') NOT IN ('suspended','removed','rejected')
    AND coalesce(v.visibility, 'public') = 'public'
    AND (v.published_at IS NULL OR v.published_at <= now())
    AND (v.scheduled_at IS NULL OR v.scheduled_at <= now())
    AND coalesce(v.owner_user_id, v.user_id) IS DISTINCT FROM auth.uid()
    AND coalesce(v.owner_user_id, v.user_id) NOT IN (SELECT user_id FROM blocked)
    AND coalesce(v.owner_user_id, v.user_id) NOT IN (SELECT creator_id FROM hidden_creators)
    AND cf.id IS NULL
    -- school privacy: school content only leaks out of approved, active schools
    AND (
      v.published_school_id IS NULL
      OR v.published_school_id IN (SELECT school_id FROM my_schools)
      OR EXISTS (
        SELECT 1 FROM public.schools sch
        WHERE sch.id = v.published_school_id
          AND sch.status = 'approved'
          AND coalesce(sch.is_active, true)
      )
    )
    -- country / curriculum gating: curriculum-specific content stays in its curriculum,
    -- globally applicable content (no curriculum binding) may cross borders
    AND (
      v.curriculum_id IS NULL
      OR v.curriculum_id IN (SELECT curriculum_id FROM my_curricula)
      OR NOT EXISTS (SELECT 1 FROM my_curricula)
    )
    AND (
      v.country_id IS NULL
      OR v.country_id = (SELECT country_id FROM me)
      OR v.curriculum_class_id IS NULL
    )
),
scored AS (
  SELECT
    c.*,
    (
      -- RELEVANCE (educational hierarchy, ID-based only)
      CASE WHEN c.curriculum_class_id IN (SELECT curriculum_class_id FROM my_class_ids) THEN 50 ELSE 0 END
      + CASE WHEN c.curriculum_subject_id IN (SELECT curriculum_subject_id FROM my_subject_ids) THEN 32 ELSE 0 END
      + CASE WHEN c.curriculum_subject_id IN (SELECT curriculum_subject_id FROM class_subject_ids)
                  AND c.curriculum_subject_id NOT IN (SELECT curriculum_subject_id FROM my_subject_ids)
             THEN 14 ELSE 0 END
      + CASE WHEN c.curriculum_id IN (SELECT curriculum_id FROM my_curricula) THEN 22 ELSE 0 END
      + CASE WHEN c.level IS NOT NULL AND c.level = (SELECT education_level FROM me) THEN 12 ELSE 0 END
      + CASE WHEN c.country_id IS NOT NULL AND c.country_id = (SELECT country_id FROM me) THEN 10 ELSE 0 END
      -- SOCIAL / INSTITUTIONAL GRAPH
      + CASE WHEN c.published_school_id IN (SELECT school_id FROM my_schools) THEN 20 ELSE 0 END
      + CASE WHEN c.creator_id IN (SELECT user_id FROM my_teachers) THEN 18 ELSE 0 END
      + CASE WHEN c.creator_id IN (SELECT user_id FROM my_follows) THEN 15 ELSE 0 END
      + CASE WHEN c.curriculum_subject_id IN (SELECT curriculum_subject_id FROM saved WHERE curriculum_subject_id IS NOT NULL) THEN 8 ELSE 0 END
      -- QUALITY (completion & sustained watching dominate raw popularity)
      + least(18, coalesce(c.completion_rate, 0) * 18)
      + least(10, ln(1 + coalesce(c.unique_viewers, 0)) * 2.5)
      + least(6, coalesce(c.replays, 0) * 1.5)
      + least(6, coalesce(c.saves, 0) * 1.0)
      + least(5, coalesce(c.shares, 0) * 0.8)
      + least(4, coalesce(c.comments, 0) * 0.5)
      + least(3, ln(1 + coalesce(c.likes, 0)) * 0.8)  -- likes deliberately capped
      -- FRESHNESS
      + 10 * exp(-1 * (extract(epoch FROM (now() - c.created_at)) / 86400.0) / 30.0)
      -- NEW-CREATOR FAIRNESS
      + CASE WHEN c.creator_video_count <= 5 AND c.created_at > now() - interval '45 days' THEN 8 ELSE 0 END
      -- PENALTIES
      - least(20, coalesce(c.shown, 0) * 4)
      - least(15, coalesce(c.negative_feedback, 0) * 3)
      - CASE WHEN coalesce(c.quick_skips, 0) > 0 AND coalesce(c.views, 0) > 0
             THEN least(10, (c.quick_skips::numeric / c.views) * 10) ELSE 0 END
      - CASE WHEN coalesce(c.my_completed, false) THEN 25 ELSE 0 END
      - CASE WHEN coalesce(c.my_views, 0) > 0 AND coalesce(c.my_seconds, 0) < 10 THEN 20 ELSE 0 END
    )::numeric AS raw_score,
    (
      c.curriculum_class_id IN (SELECT curriculum_class_id FROM my_class_ids)
      OR c.curriculum_subject_id IN (SELECT curriculum_subject_id FROM my_subject_ids)
      OR c.curriculum_subject_id IN (SELECT curriculum_subject_id FROM class_subject_ids)
      OR c.published_school_id IN (SELECT school_id FROM my_schools)
      OR c.creator_id IN (SELECT user_id FROM my_teachers)
    ) AS is_relevant,
    CASE
      WHEN c.creator_id IN (SELECT user_id FROM my_teachers) THEN 'teacher'
      WHEN c.published_school_id IN (SELECT school_id FROM my_schools) THEN 'school'
      WHEN c.curriculum_class_id IN (SELECT curriculum_class_id FROM my_class_ids) THEN 'class'
      WHEN c.curriculum_subject_id IN (SELECT curriculum_subject_id FROM my_subject_ids) THEN 'subject'
      WHEN c.creator_id IN (SELECT user_id FROM my_follows) THEN 'following'
      WHEN c.curriculum_subject_id IN (SELECT curriculum_subject_id FROM saved WHERE curriculum_subject_id IS NOT NULL) THEN 'saved_topic'
      WHEN c.curriculum_id IN (SELECT curriculum_id FROM my_curricula) THEN 'curriculum'
      ELSE 'discovery'
    END AS reason_code
  FROM candidates c
),
surfaced AS (
  SELECT * FROM scored s
  WHERE CASE _surface
    WHEN 'class'      THEN s.curriculum_class_id IN (SELECT curriculum_class_id FROM my_class_ids)
    WHEN 'subjects'   THEN s.curriculum_subject_id IN (SELECT curriculum_subject_id FROM my_subject_ids)
                            OR s.curriculum_subject_id IN (SELECT curriculum_subject_id FROM class_subject_ids)
    WHEN 'teachers'   THEN s.creator_id IN (SELECT user_id FROM my_teachers)
    WHEN 'school'     THEN s.published_school_id IN (SELECT school_id FROM my_schools)
    WHEN 'following'  THEN s.creator_id IN (SELECT user_id FROM my_follows)
    WHEN 'continue'   THEN coalesce(s.my_seconds, 0) >= 15 AND coalesce(s.my_completed, false) = false
    WHEN 'discovery'  THEN s.is_relevant = false
    ELSE true
  END
),
diversified AS (
  SELECT
    s.*,
    row_number() OVER (PARTITION BY s.creator_id ORDER BY s.raw_score DESC) AS creator_rank,
    row_number() OVER (PARTITION BY s.published_school_id ORDER BY s.raw_score DESC) AS school_rank
  FROM surfaced s
),
final AS (
  SELECT
    d.id,
    d.reason_code,
    d.is_relevant,
    (d.raw_score
      - greatest(0, d.creator_rank - 2) * 12
      - CASE WHEN d.published_school_id IS NOT NULL THEN greatest(0, d.school_rank - 3) * 6 ELSE 0 END
    )::numeric AS final_score
  FROM diversified d
),
ranked AS (
  SELECT
    f.*,
    row_number() OVER (PARTITION BY f.is_relevant ORDER BY f.final_score DESC) AS bucket_rank
  FROM final f
)
SELECT
  r.id,
  round(r.final_score, 3),
  r.is_relevant,
  CASE r.reason_code
    WHEN 'teacher'     THEN 'From your teacher'
    WHEN 'school'      THEN 'From your school'
    WHEN 'class'       THEN 'Recommended for your class'
    WHEN 'subject'     THEN 'Recommended for your subjects'
    WHEN 'following'   THEN 'Because you follow this creator'
    WHEN 'saved_topic' THEN 'Related to your saved topics'
    WHEN 'curriculum'  THEN 'Matches your curriculum'
    ELSE 'Recommended for you'
  END,
  r.reason_code
FROM ranked r
ORDER BY
  CASE WHEN _surface = 'for_you'
       THEN CASE WHEN r.is_relevant THEN r.bucket_rank / 0.7 ELSE r.bucket_rank / 0.3 END
       ELSE r.bucket_rank END,
  r.final_score DESC
LIMIT greatest(1, least(coalesce(_limit, 20), 100))
OFFSET greatest(0, coalesce(_offset, 0));
$$;

REVOKE ALL ON FUNCTION public.recommend_videos(text, uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recommend_videos(text, uuid, integer, integer) TO authenticated, service_role;

-- 7. Live lesson recommendations -------------------------------------------
CREATE OR REPLACE FUNCTION public.recommend_live_sessions(
  _school_id uuid DEFAULT NULL,
  _limit integer DEFAULT 10
)
RETURNS TABLE (
  session_id uuid,
  kind text,
  status_label text,
  title text,
  subject text,
  class_level text,
  teacher_id uuid,
  school_id uuid,
  room_name text,
  starts_at timestamptz,
  score numeric,
  reason text
)
LANGUAGE sql
STABLE
AS $$
WITH me AS (
  SELECT p.id, p.country_id, p.curriculum_id, p.education_level
  FROM public.profiles p WHERE p.id = auth.uid()
),
my_schools AS (
  SELECT sl.school_id FROM public.school_learners sl
   WHERE (sl.auth_user_id = auth.uid() OR sl.user_id = auth.uid()) AND sl.status = 'active'
     AND (_school_id IS NULL OR sl.school_id = _school_id)
  UNION
  SELECT st.school_id FROM public.school_teachers st
   WHERE st.user_id = auth.uid() AND coalesce(st.status,'active') = 'active'
     AND (_school_id IS NULL OR st.school_id = _school_id)
  UNION
  SELECT e.school_id FROM public.school_teacher_employments e
   WHERE e.user_id = auth.uid() AND coalesce(e.status,'active') = 'active'
     AND (_school_id IS NULL OR e.school_id = _school_id)
),
my_subjects AS (
  SELECT DISTINCT lower(ss.name) AS name
  FROM public.school_subjects ss
  WHERE ss.school_id IN (SELECT school_id FROM my_schools) AND coalesce(ss.is_active, true)
),
my_teachers AS (
  SELECT DISTINCT st.user_id FROM public.school_teachers st
   WHERE st.school_id IN (SELECT school_id FROM my_schools) AND st.user_id IS NOT NULL
  UNION
  SELECT DISTINCT e.user_id FROM public.school_teacher_employments e
   WHERE e.school_id IN (SELECT school_id FROM my_schools)
),
my_follows AS (
  SELECT f.following_id AS user_id FROM public.followers f WHERE f.follower_id = auth.uid()
),
my_class_names AS (
  SELECT DISTINCT lower(sc.name) AS name
  FROM public.school_classes sc
  WHERE sc.school_id IN (SELECT school_id FROM my_schools)
),
live AS (
  SELECT ls.id, 'live'::text AS kind,
         'LIVE NOW'::text AS status_label,
         ls.title, ls.subject, ls.class_level, ls.teacher_id, ls.school_id, ls.room_name,
         coalesce(ls.started_at, ls.created_at) AS starts_at,
         100::numeric AS base
  FROM public.live_sessions ls
  WHERE ls.is_active = true
    AND ls.ended_at IS NULL
    AND coalesce(ls.started_at, ls.created_at) > now() - interval '6 hours'
    AND (
      coalesce(ls.restricted_to_school, false) = false
      OR ls.school_id IN (SELECT school_id FROM my_schools)
    )
    AND (ls.school_id IS NULL
         OR ls.school_id IN (SELECT school_id FROM my_schools)
         OR EXISTS (SELECT 1 FROM public.schools s WHERE s.id = ls.school_id AND s.status = 'approved'))
),
upcoming AS (
  SELECT ss.id, 'scheduled'::text AS kind,
         CASE WHEN ss.scheduled_for <= now() + interval '60 minutes' THEN 'STARTING SOON' ELSE 'UPCOMING' END AS status_label,
         ss.title, ss.subject, ss.class_level, ss.teacher_id, NULL::uuid AS school_id, ss.room_name,
         ss.scheduled_for AS starts_at,
         CASE WHEN ss.scheduled_for <= now() + interval '60 minutes' THEN 60 ELSE 30 END::numeric AS base
  FROM public.scheduled_sessions ss
  WHERE coalesce(ss.is_started, false) = false
    AND coalesce(ss.is_cancelled, false) = false
    AND ss.scheduled_for > now() - interval '10 minutes'
    AND ss.scheduled_for < now() + interval '30 days'
),
merged AS (SELECT * FROM live UNION ALL SELECT * FROM upcoming)
SELECT
  m.id, m.kind, m.status_label, m.title, m.subject, m.class_level, m.teacher_id, m.school_id, m.room_name, m.starts_at,
  round((
    m.base
    + CASE WHEN m.school_id IN (SELECT school_id FROM my_schools) THEN 25 ELSE 0 END
    + CASE WHEN m.teacher_id IN (SELECT user_id FROM my_teachers) THEN 22 ELSE 0 END
    + CASE WHEN m.teacher_id IN (SELECT user_id FROM my_follows) THEN 15 ELSE 0 END
    + CASE WHEN m.subject IS NOT NULL AND lower(m.subject) IN (SELECT name FROM my_subjects) THEN 18 ELSE 0 END
    + CASE WHEN m.class_level IS NOT NULL AND lower(m.class_level) IN (SELECT name FROM my_class_names) THEN 16 ELSE 0 END
    + CASE WHEN m.class_level IS NOT NULL AND m.class_level = (SELECT education_level FROM me) THEN 8 ELSE 0 END
  )::numeric, 3) AS score,
  CASE
    WHEN m.school_id IN (SELECT school_id FROM my_schools) THEN 'Live lesson from your school'
    WHEN m.teacher_id IN (SELECT user_id FROM my_teachers) THEN 'Live lesson from your teacher'
    WHEN m.teacher_id IN (SELECT user_id FROM my_follows) THEN 'From a creator you follow'
    WHEN m.subject IS NOT NULL AND lower(m.subject) IN (SELECT name FROM my_subjects) THEN 'Matches your subjects'
    ELSE 'Recommended live lesson'
  END AS reason
FROM merged m
WHERE NOT EXISTS (
  SELECT 1 FROM public.content_feedback cf
  WHERE cf.user_id = auth.uid() AND cf.content_type = 'live' AND cf.content_id = m.id
    AND cf.feedback IN ('not_interested','reported')
)
ORDER BY score DESC, m.starts_at ASC
LIMIT greatest(1, least(coalesce(_limit, 10), 50));
$$;

REVOKE ALL ON FUNCTION public.recommend_live_sessions(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recommend_live_sessions(uuid, integer) TO authenticated, service_role;

SELECT public.refresh_content_engagement_stats(true);
