
-- Syllabus subjects per class level
CREATE TABLE public.syllabus_subjects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  class_level TEXT NOT NULL,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (class_level, name)
);

ALTER TABLE public.syllabus_subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view syllabus subjects"
  ON public.syllabus_subjects FOR SELECT USING (true);

CREATE POLICY "Admins can insert syllabus subjects"
  ON public.syllabus_subjects FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update syllabus subjects"
  ON public.syllabus_subjects FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete syllabus subjects"
  ON public.syllabus_subjects FOR DELETE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_syllabus_subjects_class ON public.syllabus_subjects(class_level);

-- Syllabus themes (optional grouping within subject+term)
CREATE TABLE public.syllabus_themes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subject_id UUID NOT NULL REFERENCES public.syllabus_subjects(id) ON DELETE CASCADE,
  term TEXT NOT NULL,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (subject_id, term, name)
);

ALTER TABLE public.syllabus_themes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view syllabus themes"
  ON public.syllabus_themes FOR SELECT USING (true);

CREATE POLICY "Admins can insert syllabus themes"
  ON public.syllabus_themes FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update syllabus themes"
  ON public.syllabus_themes FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete syllabus themes"
  ON public.syllabus_themes FOR DELETE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_syllabus_themes_subject ON public.syllabus_themes(subject_id);
CREATE INDEX idx_syllabus_themes_term ON public.syllabus_themes(term);

-- Syllabus topics
CREATE TABLE public.syllabus_topics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subject_id UUID NOT NULL REFERENCES public.syllabus_subjects(id) ON DELETE CASCADE,
  term TEXT NOT NULL,
  theme_id UUID REFERENCES public.syllabus_themes(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.syllabus_topics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view syllabus topics"
  ON public.syllabus_topics FOR SELECT USING (true);

CREATE POLICY "Admins can insert syllabus topics"
  ON public.syllabus_topics FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update syllabus topics"
  ON public.syllabus_topics FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete syllabus topics"
  ON public.syllabus_topics FOR DELETE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_syllabus_topics_subject ON public.syllabus_topics(subject_id);
CREATE INDEX idx_syllabus_topics_term ON public.syllabus_topics(term);
CREATE INDEX idx_syllabus_topics_theme ON public.syllabus_topics(theme_id);

-- Trigger for updated_at
CREATE TRIGGER update_syllabus_subjects_updated_at
  BEFORE UPDATE ON public.syllabus_subjects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_syllabus_themes_updated_at
  BEFORE UPDATE ON public.syllabus_themes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_syllabus_topics_updated_at
  BEFORE UPDATE ON public.syllabus_topics
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
