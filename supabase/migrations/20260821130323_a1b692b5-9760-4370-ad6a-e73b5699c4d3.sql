
REVOKE ALL ON FUNCTION public.set_school_teacher_status(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.remove_teacher_from_school(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.remove_learner_from_school(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_school_teacher_status(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_teacher_from_school(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_learner_from_school(uuid) TO authenticated;
