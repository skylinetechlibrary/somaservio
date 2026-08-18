ALTER TABLE public.countries ADD COLUMN IF NOT EXISTS dial_code TEXT;
UPDATE public.countries SET dial_code = '+256' WHERE code = 'UG' AND dial_code IS NULL;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT;

CREATE TABLE IF NOT EXISTS public.country_education_levels (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  country_id UUID NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  education_level TEXT NOT NULL REFERENCES public.education_levels(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (country_id, education_level)
);

GRANT SELECT ON public.country_education_levels TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.country_education_levels TO authenticated;
GRANT ALL ON public.country_education_levels TO service_role;

ALTER TABLE public.country_education_levels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view country education levels"
ON public.country_education_levels FOR SELECT USING (true);

CREATE POLICY "Admins manage country education levels"
ON public.country_education_levels FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_country_education_levels_updated_at
BEFORE UPDATE ON public.country_education_levels
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.country_education_levels (country_id, education_level, display_order)
SELECT c.id, e.id, e.display_order
FROM public.countries c
CROSS JOIN public.education_levels e
WHERE c.code = 'UG'
ON CONFLICT (country_id, education_level) DO NOTHING;