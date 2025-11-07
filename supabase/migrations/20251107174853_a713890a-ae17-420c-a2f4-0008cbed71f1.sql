-- Create exam_order_items table for multi-item orders
CREATE TABLE IF NOT EXISTS public.exam_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.exam_orders(id) ON DELETE CASCADE,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  level TEXT NOT NULL,
  class TEXT NOT NULL,
  subject TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC NOT NULL,
  subtotal NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on exam_order_items
ALTER TABLE public.exam_order_items ENABLE ROW LEVEL SECURITY;

-- Policies for exam_order_items
CREATE POLICY "Users can view their own order items"
  ON public.exam_order_items
  FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM public.exam_orders WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Exam boards can view their order items"
  ON public.exam_order_items
  FOR SELECT
  USING (
    exam_id IN (
      SELECT id FROM public.exams 
      WHERE exam_board_id IN (
        SELECT id FROM public.exam_boards WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Admins can view all order items"
  ON public.exam_order_items
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Add total_amount to exam_orders for easier querying
ALTER TABLE public.exam_orders 
ADD COLUMN IF NOT EXISTS total_amount NUMERIC DEFAULT 0;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_exam_order_items_order_id ON public.exam_order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_exam_order_items_exam_id ON public.exam_order_items(exam_id);