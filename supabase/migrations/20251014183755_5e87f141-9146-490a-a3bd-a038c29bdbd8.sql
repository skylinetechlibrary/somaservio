-- Create exam_prices table for storing pricing by level, class, and subject
CREATE TABLE IF NOT EXISTS public.exam_prices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_board_id UUID NOT NULL,
  level TEXT NOT NULL,
  class TEXT NOT NULL,
  subject TEXT NOT NULL,
  price NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(exam_board_id, level, class, subject)
);

-- Enable RLS
ALTER TABLE public.exam_prices ENABLE ROW LEVEL SECURITY;

-- RLS Policies for exam_prices
CREATE POLICY "Exam boards can view their own prices"
  ON public.exam_prices
  FOR SELECT
  USING (exam_board_id IN (
    SELECT id FROM exam_boards WHERE user_id = auth.uid()
  ));

CREATE POLICY "Exam boards can insert their own prices"
  ON public.exam_prices
  FOR INSERT
  WITH CHECK (exam_board_id IN (
    SELECT id FROM exam_boards WHERE user_id = auth.uid()
  ));

CREATE POLICY "Exam boards can update their own prices"
  ON public.exam_prices
  FOR UPDATE
  USING (exam_board_id IN (
    SELECT id FROM exam_boards WHERE user_id = auth.uid()
  ));

CREATE POLICY "Exam boards can delete their own prices"
  ON public.exam_prices
  FOR DELETE
  USING (exam_board_id IN (
    SELECT id FROM exam_boards WHERE user_id = auth.uid()
  ));

CREATE POLICY "Admins can view all prices"
  ON public.exam_prices
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'));

-- Add trigger for updated_at
CREATE TRIGGER update_exam_prices_updated_at
  BEFORE UPDATE ON public.exam_prices
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Update exam_orders to add more fields for order management
ALTER TABLE public.exam_orders 
ADD COLUMN IF NOT EXISTS order_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS quantity INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS processed_at TIMESTAMP WITH TIME ZONE;