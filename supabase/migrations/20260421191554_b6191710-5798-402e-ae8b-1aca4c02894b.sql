-- Recreate the public view with security_invoker so it respects caller's RLS
DROP VIEW IF EXISTS public.exam_boards_public;

CREATE VIEW public.exam_boards_public
WITH (security_invoker = true) AS
SELECT
  id,
  board_name,
  description,
  logo_url,
  is_verified,
  created_at,
  updated_at,
  user_id
FROM public.exam_boards
WHERE is_verified = true;

GRANT SELECT ON public.exam_boards_public TO anon, authenticated;