ALTER TABLE public.school_teacher_employments
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.school_teacher_employments
  DROP CONSTRAINT school_teacher_employments_user_id_fkey;

ALTER TABLE public.school_teacher_employments
  ADD CONSTRAINT school_teacher_employments_user_id_fkey
  FOREIGN KEY (user_id)
  REFERENCES auth.users(id)
  ON DELETE SET NULL;