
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
  SELECT sl.school_id, sl.curriculum_id, sl.class_id, sl.level
  FROM public.school_learners sl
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
my_curricula AS (
  SELECT curriculum_id FROM me WHERE curriculum_id IS NOT NULL
  UNION SELECT curriculum_id FROM learner_rows WHERE curriculum_id IS NOT NULL
  UNION SELECT c FROM employment_rows er, unnest(coalesce(er.curriculum_ids, '{}'::uuid[])) AS c
  UNION SELECT sc.curriculum_id FROM public.school_classes sc
         WHERE sc.school_id IN (SELECT school_id FROM my_schools) AND sc.curriculum_id IS NOT NULL
),
teacher_class_uuids AS (
  SELECT DISTINCT c::uuid AS class_row_id
  FROM teacher_rows tr, unnest(coalesce(tr.class_ids, '{}'::text[])) AS c
  WHERE c ~ '^[0-9a-fA-F-]{36}$'
),
-- school_classes rows that belong to this user (as learner or teacher)
my_class_rows AS (
  SELECT sc.*
  FROM public.school_classes sc
  WHERE sc.id IN (SELECT class_id FROM learner_rows WHERE class_id IS NOT NULL)
     OR sc.id IN (SELECT class_row_id FROM teacher_class_uuids)
),
-- resolve to canonical curriculum classes; name/level matching is always scoped
-- to the user's own curricula, so identical class names in other countries never match
my_class_ids AS (
  SELECT DISTINCT curriculum_class_id FROM (
    SELECT mcr.curriculum_class_id FROM my_class_rows mcr WHERE mcr.curriculum_class_id IS NOT NULL
    UNION
    SELECT cc.id
    FROM my_class_rows mcr
    JOIN public.curriculum_classes cc
      ON cc.curriculum_id IN (SELECT curriculum_id FROM my_curricula)
     AND coalesce(cc.is_active, true)
     AND (
       lower(cc.name) = lower(mcr.name)
       OR (mcr.class_level IS NOT NULL AND cc.legacy_class_level = mcr.class_level)
     )
    WHERE mcr.curriculum_class_id IS NULL
  ) x WHERE curriculum_class_id IS NOT NULL
),
-- subject names assigned to this user
my_subject_names AS (
  SELECT DISTINCT lower(ss.name) AS name
  FROM my_class_rows mcr, unnest(coalesce(mcr.subject_ids, '{}'::uuid[])) AS sid
  JOIN public.school_subjects ss ON ss.id = sid
  UNION
  SELECT lower(s) FROM teacher_rows tr, unnest(coalesce(tr.subjects, '{}'::text[])) AS s
  UNION
  SELECT lower(s) FROM employment_rows er, unnest(coalesce(er.subjects, '{}'::text[])) AS s
),
class_subject_ids AS (
  SELECT DISTINCT cs.id AS curriculum_subject_id
  FROM public.curriculum_subjects cs
  WHERE cs.curriculum_class_id IN (SELECT curriculum_class_id FROM my_class_ids)
    AND coalesce(cs.is_active, true)
),
my_subject_ids AS (
  SELECT DISTINCT curriculum_subject_id FROM (
    SELECT ss.curriculum_subject_id
    FROM my_class_rows mcr, unnest(coalesce(mcr.subject_ids, '{}'::uuid[])) AS sid
    JOIN public.school_subjects ss ON ss.id = sid
    WHERE ss.curriculum_subject_id IS NOT NULL
    UNION
    SELECT cs.id
    FROM public.curriculum_subjects cs
    WHERE coalesce(cs.is_active, true)
      AND lower(cs.name) IN (SELECT name FROM my_subject_names)
      AND (
        cs.curriculum_class_id IN (SELECT curriculum_class_id FROM my_class_ids)
        OR cs.curriculum_id IN (SELECT curriculum_id FROM my_curricula)
      )
  ) y WHERE curriculum_subject_id IS NOT NULL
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
  SELECT v.curriculum_subject_id
  FROM public.saved_videos sv JOIN public.videos v ON v.id = sv.video_id
  WHERE sv.user_id = auth.uid() AND v.curriculum_subject_id IS NOT NULL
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
    s.views, s.unique_viewers, s.completion_rate,
    s.replays, s.quick_skips, s.saves, s.shares, s.comments, s.likes,
    s.negative_feedback,
    coalesce(i.shown, 0) AS shown,
    w.view_count AS my_views,
    w.completed AS my_completed,
    w.max_seconds AS my_seconds,
    (SELECT count(*) FROM public.videos v2
      WHERE coalesce(v2.owner_user_id, v2.user_id) = coalesce(v.owner_user_id, v.user_id)
        AND v2.deleted = false) AS creator_video_count
  FROM public.videos v
  LEFT JOIN public.content_engagement_stats s
    ON s.content_type = 'video' AND s.content_id = v.id
  LEFT JOIN impressions i ON i.content_id = v.id
  LEFT JOIN watch w ON w.content_id = v.id
  WHERE v.deleted = false
    AND coalesce(v.is_draft, false) = false
    AND coalesce(v.status, 'published') NOT IN ('suspended','removed','rejected')
    AND coalesce(v.visibility, 'public') = 'public'
    AND (v.published_at IS NULL OR v.published_at <= now())
    AND (v.scheduled_at IS NULL OR v.scheduled_at <= now())
    AND coalesce(v.owner_user_id, v.user_id) IS DISTINCT FROM auth.uid()
    AND NOT EXISTS (SELECT 1 FROM blocked b WHERE b.user_id = coalesce(v.owner_user_id, v.user_id))
    AND NOT EXISTS (SELECT 1 FROM hidden_creators h WHERE h.creator_id = coalesce(v.owner_user_id, v.user_id))
    AND NOT EXISTS (
      SELECT 1 FROM public.content_feedback cf
      WHERE cf.user_id = auth.uid() AND cf.content_type = 'video' AND cf.content_id = v.id
        AND cf.feedback IN ('not_interested','reported')
    )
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
      CASE WHEN c.curriculum_class_id IN (SELECT curriculum_class_id FROM my_class_ids) THEN 50 ELSE 0 END
      + CASE WHEN c.curriculum_subject_id IN (SELECT curriculum_subject_id FROM my_subject_ids) THEN 32 ELSE 0 END
      + CASE WHEN c.curriculum_subject_id IN (SELECT curriculum_subject_id FROM class_subject_ids)
                  AND c.curriculum_subject_id NOT IN (SELECT curriculum_subject_id FROM my_subject_ids)
             THEN 14 ELSE 0 END
      + CASE WHEN c.curriculum_id IN (SELECT curriculum_id FROM my_curricula) THEN 22 ELSE 0 END
      + CASE WHEN c.level IS NOT NULL AND c.level = (SELECT education_level FROM me) THEN 12 ELSE 0 END
      + CASE WHEN c.country_id IS NOT NULL AND c.country_id = (SELECT country_id FROM me) THEN 10 ELSE 0 END
      + CASE WHEN c.published_school_id IN (SELECT school_id FROM my_schools) THEN 20 ELSE 0 END
      + CASE WHEN c.creator_id IN (SELECT user_id FROM my_teachers) THEN 18 ELSE 0 END
      + CASE WHEN c.creator_id IN (SELECT user_id FROM my_follows) THEN 15 ELSE 0 END
      + CASE WHEN c.curriculum_subject_id IN (SELECT curriculum_subject_id FROM saved) THEN 8 ELSE 0 END
      + least(18, coalesce(c.completion_rate, 0) * 18)
      + least(10, ln(1 + coalesce(c.unique_viewers, 0)) * 2.5)
      + least(6, coalesce(c.replays, 0) * 1.5)
      + least(6, coalesce(c.saves, 0) * 1.0)
      + least(5, coalesce(c.shares, 0) * 0.8)
      + least(4, coalesce(c.comments, 0) * 0.5)
      + least(3, ln(1 + coalesce(c.likes, 0)) * 0.8)
      + 10 * exp(-1 * (extract(epoch FROM (now() - c.created_at)) / 86400.0) / 30.0)
      + CASE WHEN c.creator_video_count <= 5 AND c.created_at > now() - interval '45 days' THEN 8 ELSE 0 END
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
      WHEN c.curriculum_subject_id IN (SELECT curriculum_subject_id FROM saved) THEN 'saved_topic'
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
  SELECT f.*, row_number() OVER (PARTITION BY f.is_relevant ORDER BY f.final_score DESC) AS bucket_rank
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
