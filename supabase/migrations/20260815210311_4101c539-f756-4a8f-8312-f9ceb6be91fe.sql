CREATE TABLE IF NOT EXISTS public.learner_preferences (
  user_id uuid PRIMARY KEY,
  additional_class_ids text[] NOT NULL DEFAULT '{}',
  additional_subjects text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learner_preferences TO authenticated;
GRANT ALL ON public.learner_preferences TO service_role;

ALTER TABLE public.learner_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own learning preferences"
ON public.learner_preferences FOR ALL TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE TRIGGER learner_preferences_updated_at
BEFORE UPDATE ON public.learner_preferences
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();