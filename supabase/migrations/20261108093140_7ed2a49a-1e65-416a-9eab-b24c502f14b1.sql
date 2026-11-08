REVOKE EXECUTE ON FUNCTION public.is_school_teacher_any(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_school_teacher_any(uuid, uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.teacher_assigned_class_keys(uuid, uuid) FROM PUBLIC, anon, authenticated;