-- Add exam board submission fields to resources table
ALTER TABLE public.resources
ADD COLUMN IF NOT EXISTS description TEXT,
ADD COLUMN IF NOT EXISTS exam_board_id UUID REFERENCES public.exam_boards(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_resources_status ON public.resources(status);
CREATE INDEX IF NOT EXISTS idx_resources_exam_board ON public.resources(exam_board_id);

-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can view resources" ON public.resources;
DROP POLICY IF EXISTS "Anyone can upload resources" ON public.resources;
DROP POLICY IF EXISTS "Anyone can update resources" ON public.resources;
DROP POLICY IF EXISTS "Anyone can delete resources" ON public.resources;

-- New RLS policies for exam board workflow
CREATE POLICY "Anyone can view approved resources"
  ON public.resources
  FOR SELECT
  USING (status = 'approved');

CREATE POLICY "Exam boards can view their own resources"
  ON public.resources
  FOR SELECT
  USING (exam_board_id IN (
    SELECT id FROM public.exam_boards WHERE user_id = auth.uid()
  ));

CREATE POLICY "Admins can view all resources"
  ON public.resources
  FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Exam boards can create resources"
  ON public.resources
  FOR INSERT
  WITH CHECK (
    public.has_role(auth.uid(), 'exam_board')
    AND exam_board_id IN (
      SELECT id FROM public.exam_boards WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Exam boards can update their pending resources"
  ON public.resources
  FOR UPDATE
  USING (
    status = 'pending'
    AND exam_board_id IN (
      SELECT id FROM public.exam_boards WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can update any resource"
  ON public.resources
  FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Exam boards can delete their pending resources"
  ON public.resources
  FOR DELETE
  USING (
    status = 'pending'
    AND exam_board_id IN (
      SELECT id FROM public.exam_boards WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can delete any resource"
  ON public.resources
  FOR DELETE
  USING (public.has_role(auth.uid(), 'admin'));