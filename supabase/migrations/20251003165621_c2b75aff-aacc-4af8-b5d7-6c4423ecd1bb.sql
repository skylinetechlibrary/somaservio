-- Ensure profiles exist for all job user_ids to avoid FK violations
INSERT INTO public.profiles (id, first_name, last_name)
SELECT DISTINCT j.user_id, '', ''
FROM public.jobs j
LEFT JOIN public.profiles p ON p.id = j.user_id
WHERE p.id IS NULL;

-- Add the missing foreign key so PostgREST can infer the relationship
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class r ON r.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = r.relnamespace
    WHERE c.conname = 'jobs_user_id_fkey'
      AND n.nspname = 'public'
      AND r.relname = 'jobs'
  ) THEN
    ALTER TABLE public.jobs
    ADD CONSTRAINT jobs_user_id_fkey
    FOREIGN KEY (user_id)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;
  END IF;
END $$;