
-- 1. Add paper_category to resources
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS paper_category TEXT;
CREATE INDEX IF NOT EXISTS idx_resources_paper_category ON public.resources(paper_category) WHERE paper_category IS NOT NULL;

-- 2. Resource types table (admin editable)
CREATE TABLE IF NOT EXISTS public.resource_types (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  display_order INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.resource_types TO anon, authenticated;
GRANT ALL ON public.resource_types TO authenticated;
GRANT ALL ON public.resource_types TO service_role;
ALTER TABLE public.resource_types ENABLE ROW LEVEL SECURITY;
CREATE POLICY "resource_types public read" ON public.resource_types FOR SELECT USING (true);
CREATE POLICY "resource_types admin write" ON public.resource_types FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Seed default resource types
INSERT INTO public.resource_types (id, name, display_order) VALUES
  ('lesson_notes','Lesson Notes',1),
  ('schemes_of_work','Schemes of Work',2),
  ('past_papers','Past Papers',3),
  ('work_books','Work Books',4),
  ('curriculum','Curriculum',5),
  ('uneb_reports','UNEB Reports',6),
  ('uneb_timetables','UNEB Timetables',7),
  ('reading_books','Reading Books',8),
  ('video_lessons','Video Lessons',9)
ON CONFLICT (id) DO NOTHING;

-- 3. Resource type filters (e.g. paper_category options)
CREATE TABLE IF NOT EXISTS public.resource_type_filters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL,
  filter_key TEXT NOT NULL,
  option_id TEXT NOT NULL,
  option_name TEXT NOT NULL,
  display_order INT NOT NULL DEFAULT 0,
  applies_to_classes TEXT[],
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (resource_type, filter_key, option_id)
);
GRANT SELECT ON public.resource_type_filters TO anon, authenticated;
GRANT ALL ON public.resource_type_filters TO authenticated;
GRANT ALL ON public.resource_type_filters TO service_role;
ALTER TABLE public.resource_type_filters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rtf public read" ON public.resource_type_filters FOR SELECT USING (true);
CREATE POLICY "rtf admin write" ON public.resource_type_filters FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Seed paper_category filter options
INSERT INTO public.resource_type_filters (resource_type, filter_key, option_id, option_name, display_order, applies_to_classes) VALUES
  ('past_papers','paper_category','bot','Beginning of Term (BOT)',1,NULL),
  ('past_papers','paper_category','mid','Mid-Term (MID)',2,NULL),
  ('past_papers','paper_category','eot','End of Term (EOT)',3,NULL),
  ('past_papers','paper_category','uneb','UNEB Past Papers',4, ARRAY['primary_seven','senior_four','senior_six']),
  ('past_papers','paper_category','mock','Mock Past Papers',5, ARRAY['primary_seven','senior_four','senior_six'])
ON CONFLICT (resource_type, filter_key, option_id) DO NOTHING;

-- updated_at triggers
CREATE TRIGGER trg_resource_types_updated BEFORE UPDATE ON public.resource_types
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_rtf_updated BEFORE UPDATE ON public.resource_type_filters
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
