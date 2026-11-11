-- The audience check only reads the caller's own enrollment rows and public
-- class names, both already readable by the learner, so it runs as the caller.
ALTER FUNCTION public.learner_can_access_school_assessment(uuid, uuid, text, text) SECURITY INVOKER;