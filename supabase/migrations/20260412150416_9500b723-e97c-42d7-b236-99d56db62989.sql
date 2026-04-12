ALTER TABLE public.resources
  ADD COLUMN IF NOT EXISTS subject_id UUID REFERENCES public.syllabus_subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS theme TEXT,
  ADD COLUMN IF NOT EXISTS theme_id UUID REFERENCES public.syllabus_themes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS topic TEXT,
  ADD COLUMN IF NOT EXISTS topic_id UUID REFERENCES public.syllabus_topics(id) ON DELETE SET NULL;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS term TEXT,
  ADD COLUMN IF NOT EXISTS subject_id UUID REFERENCES public.syllabus_subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS theme TEXT,
  ADD COLUMN IF NOT EXISTS theme_id UUID REFERENCES public.syllabus_themes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS topic_name TEXT,
  ADD COLUMN IF NOT EXISTS topic_id UUID REFERENCES public.syllabus_topics(id) ON DELETE SET NULL;

ALTER TABLE public.school_quizzes
  ADD COLUMN IF NOT EXISTS class_level TEXT,
  ADD COLUMN IF NOT EXISTS subject_id UUID REFERENCES public.syllabus_subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS term TEXT,
  ADD COLUMN IF NOT EXISTS theme TEXT,
  ADD COLUMN IF NOT EXISTS theme_id UUID REFERENCES public.syllabus_themes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS topic TEXT,
  ADD COLUMN IF NOT EXISTS topic_id UUID REFERENCES public.syllabus_topics(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_resources_subject_id ON public.resources(subject_id);
CREATE INDEX IF NOT EXISTS idx_resources_theme_id ON public.resources(theme_id);
CREATE INDEX IF NOT EXISTS idx_resources_topic_id ON public.resources(topic_id);
CREATE INDEX IF NOT EXISTS idx_resources_term_lookup ON public.resources(term);

CREATE INDEX IF NOT EXISTS idx_videos_subject_id ON public.videos(subject_id);
CREATE INDEX IF NOT EXISTS idx_videos_theme_id ON public.videos(theme_id);
CREATE INDEX IF NOT EXISTS idx_videos_topic_id ON public.videos(topic_id);
CREATE INDEX IF NOT EXISTS idx_videos_term_lookup ON public.videos(term);
CREATE INDEX IF NOT EXISTS idx_videos_category_term_lookup ON public.videos(category, term);

CREATE INDEX IF NOT EXISTS idx_school_quizzes_class_level_lookup ON public.school_quizzes(class_level);
CREATE INDEX IF NOT EXISTS idx_school_quizzes_subject_id ON public.school_quizzes(subject_id);
CREATE INDEX IF NOT EXISTS idx_school_quizzes_theme_id ON public.school_quizzes(theme_id);
CREATE INDEX IF NOT EXISTS idx_school_quizzes_topic_id ON public.school_quizzes(topic_id);
CREATE INDEX IF NOT EXISTS idx_school_quizzes_term_lookup ON public.school_quizzes(term);