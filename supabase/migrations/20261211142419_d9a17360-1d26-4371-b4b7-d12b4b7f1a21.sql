CREATE UNIQUE INDEX IF NOT EXISTS profiles_phone_digits_unique
  ON public.profiles ((regexp_replace(phone, '\D', '', 'g')))
  WHERE phone IS NOT NULL AND regexp_replace(phone, '\D', '', 'g') <> '';

CREATE OR REPLACE FUNCTION public.check_signup_availability(p_email text DEFAULT NULL, p_phone text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'email_taken', CASE WHEN COALESCE(trim(p_email),'') = '' THEN false ELSE EXISTS (
      SELECT 1 FROM public.profiles WHERE lower(email) = lower(trim(p_email))) END,
    'phone_taken', CASE WHEN length(regexp_replace(COALESCE(p_phone,''), '\D', '', 'g')) < 7 THEN false ELSE EXISTS (
      SELECT 1 FROM public.profiles WHERE phone IS NOT NULL
        AND regexp_replace(phone, '\D', '', 'g') = regexp_replace(p_phone, '\D', '', 'g')) END
  );
$$;
GRANT EXECUTE ON FUNCTION public.check_signup_availability(text, text) TO anon, authenticated;

ALTER TABLE public.curriculum_classes ADD COLUMN IF NOT EXISTS short_name text;

UPDATE public.curriculum_classes c SET short_name = sub.s FROM (
  SELECT id,
    CASE
      WHEN name ~* '^(primary|senior|year|grade|form|standard)\s+' THEN
        upper(left(split_part(name,' ',1),1)) || '.' ||
        COALESCE(
          CASE lower(split_part(name,' ',2))
            WHEN 'one' THEN '1' WHEN 'two' THEN '2' WHEN 'three' THEN '3' WHEN 'four' THEN '4'
            WHEN 'five' THEN '5' WHEN 'six' THEN '6' WHEN 'seven' THEN '7' WHEN 'eight' THEN '8'
            WHEN 'nine' THEN '9' WHEN 'ten' THEN '10' WHEN 'eleven' THEN '11' WHEN 'twelve' THEN '12'
          END,
          NULLIF(split_part(name,' ',2),'')
        )
      WHEN name ~* '^baby' THEN 'Baby'
      WHEN name ~* '^middle' THEN 'Middle'
      WHEN name ~* '^top' THEN 'Top'
      ELSE NULL
    END AS s
  FROM public.curriculum_classes
) sub WHERE c.id = sub.id AND c.short_name IS NULL;