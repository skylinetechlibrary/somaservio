DROP FUNCTION IF EXISTS public.get_teacher_learners(uuid);

CREATE FUNCTION public.get_teacher_learners(_school_id uuid)
 RETURNS TABLE(id uuid, full_name text, learner_uid text, class_id uuid, class_name text, stream text, level text, gender text, status text, auth_user_id uuid, user_id uuid, created_at timestamp with time zone, avatar_url text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  _uid uuid := auth.uid();
  _keys text[];
BEGIN
  IF _uid IS NULL OR NOT public.is_school_teacher_any(_uid, _school_id) THEN
    RETURN;
  END IF;
  _keys := public.teacher_assigned_class_keys(_uid, _school_id);
  RETURN QUERY
    SELECT l.id, l.full_name, l.learner_uid, l.class_id, coalesce(l.class_name, c.name),
           l.stream, l.level, l.gender, l.status, l.auth_user_id, l.user_id, l.created_at,
           p.avatar_url
      FROM public.school_learners l
      LEFT JOIN public.school_classes c ON c.id = l.class_id
      LEFT JOIN public.profiles p ON p.id = coalesce(l.auth_user_id, l.user_id)
     WHERE l.school_id = _school_id
       AND l.status = 'active'
       AND (
         cardinality(_keys) = 0
         OR public.normalize_class_label(l.class_name) = ANY (_keys)
         OR public.normalize_class_label(c.name) = ANY (_keys)
       )
     ORDER BY l.full_name;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_teacher_learners(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_teacher_learners(uuid) TO authenticated;