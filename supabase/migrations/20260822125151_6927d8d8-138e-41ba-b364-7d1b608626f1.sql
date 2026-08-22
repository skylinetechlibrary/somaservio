ALTER TABLE public.courses
  ADD CONSTRAINT courses_owner_id_profiles_fkey
  FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE CASCADE;