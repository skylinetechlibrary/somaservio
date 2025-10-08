-- Update RLS policies to allow exam boards to manage their own resources regardless of status

-- Drop the old policies that only allow managing pending resources
DROP POLICY IF EXISTS "Exam boards can update their pending resources" ON public.resources;
DROP POLICY IF EXISTS "Exam boards can delete their pending resources" ON public.resources;

-- Create new policies that allow exam boards to manage their own resources regardless of status
CREATE POLICY "Exam boards can update their own resources"
ON public.resources
FOR UPDATE
USING (
  exam_board_id IN (
    SELECT id FROM exam_boards WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Exam boards can delete their own resources"
ON public.resources
FOR DELETE
USING (
  exam_board_id IN (
    SELECT id FROM exam_boards WHERE user_id = auth.uid()
  )
);