ALTER TABLE public.anthems ADD COLUMN IF NOT EXISTS saves_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.anthem_saves_count_trg()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.anthems SET saves_count = saves_count + 1 WHERE id = NEW.anthem_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.anthems SET saves_count = GREATEST(saves_count - 1, 0) WHERE id = OLD.anthem_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS anthem_saves_count ON public.anthem_saves;
CREATE TRIGGER anthem_saves_count
AFTER INSERT OR DELETE ON public.anthem_saves
FOR EACH ROW EXECUTE FUNCTION public.anthem_saves_count_trg();

UPDATE public.anthems a
SET saves_count = COALESCE((SELECT count(*) FROM public.anthem_saves s WHERE s.anthem_id = a.id), 0);