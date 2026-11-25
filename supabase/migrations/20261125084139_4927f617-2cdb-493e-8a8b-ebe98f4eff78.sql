CREATE OR REPLACE FUNCTION public.generate_secret_code()
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  new_code TEXT;
  chars TEXT := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b INTEGER;
  rnd BYTEA;
  j INTEGER;
BEGIN
  LOOP
    new_code := '';
    WHILE length(new_code) < 8 LOOP
      rnd := extensions.gen_random_bytes(16);
      FOR j IN 0..15 LOOP
        b := get_byte(rnd, j);
        IF b < 248 AND length(new_code) < 8 THEN  -- 248 = 31*8, avoids modulo bias
          new_code := new_code || substr(chars, (b % 31) + 1, 1);
        END IF;
      END LOOP;
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.school_learners WHERE secret_code = new_code)
          AND NOT EXISTS (SELECT 1 FROM public.school_teachers WHERE secret_code = new_code);
  END LOOP;
  RETURN new_code;
END;
$function$;