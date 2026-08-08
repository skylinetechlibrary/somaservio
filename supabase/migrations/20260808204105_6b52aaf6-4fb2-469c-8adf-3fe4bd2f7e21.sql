-- Make referencing columns nullable where needed
ALTER TABLE public.conversations ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.live_blocked_users ALTER COLUMN blocked_by DROP NOT NULL;
ALTER TABLE public.school_quizzes ALTER COLUMN teacher_id DROP NOT NULL;

ALTER TABLE public.conversations DROP CONSTRAINT conversations_created_by_fkey;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.live_blocked_users DROP CONSTRAINT live_blocked_users_blocked_by_fkey;
ALTER TABLE public.live_blocked_users ADD CONSTRAINT live_blocked_users_blocked_by_fkey
  FOREIGN KEY (blocked_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.resources DROP CONSTRAINT resources_reviewed_by_fkey;
ALTER TABLE public.resources ADD CONSTRAINT resources_reviewed_by_fkey
  FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.school_quizzes DROP CONSTRAINT school_quizzes_teacher_id_fkey;
ALTER TABLE public.school_quizzes ADD CONSTRAINT school_quizzes_teacher_id_fkey
  FOREIGN KEY (teacher_id) REFERENCES auth.users(id) ON DELETE SET NULL;