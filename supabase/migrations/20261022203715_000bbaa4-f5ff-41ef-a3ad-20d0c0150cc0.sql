ALTER TABLE public.content_feedback
  DROP CONSTRAINT content_feedback_content_type_check,
  ADD CONSTRAINT content_feedback_content_type_check
    CHECK (content_type IN ('video', 'live', 'resource', 'job'));
COMMENT ON CONSTRAINT content_feedback_content_type_check ON public.content_feedback IS
  'Supported feedback targets, including job reports; existing feedback values and ownership policies are unchanged.';