
CREATE OR REPLACE FUNCTION public.generate_teacher_uid(school_code_param text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
DECLARE
  new_uid TEXT;
  counter INTEGER := 1;
BEGIN
  LOOP
    new_uid := 'TCH-' || school_code_param || '-' || LPAD(counter::TEXT, 4, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.school_teachers WHERE teacher_uid = new_uid);
    counter := counter + 1;
  END LOOP;
  RETURN new_uid;
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_secret_code()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
DECLARE
  new_code TEXT;
  chars TEXT := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  i INTEGER;
BEGIN
  LOOP
    new_code := '';
    FOR i IN 1..8 LOOP
      new_code := new_code || SUBSTR(chars, FLOOR(RANDOM() * LENGTH(chars) + 1)::INTEGER, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.school_learners WHERE secret_code = new_code)
          AND NOT EXISTS (SELECT 1 FROM public.school_teachers WHERE secret_code = new_code);
  END LOOP;
  RETURN new_code;
END;
$$;
