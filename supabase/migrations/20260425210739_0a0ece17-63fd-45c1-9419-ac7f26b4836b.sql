CREATE OR REPLACE VIEW public.exam_boards_public
WITH (security_invoker=on) AS
SELECT
  id,
  board_name,
  description,
  logo_url,
  is_verified,
  created_at,
  updated_at,
  user_id
FROM public.exam_boards;