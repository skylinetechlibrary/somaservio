
-- Add processing message and completion timestamp to exam_orders
ALTER TABLE public.exam_orders
  ADD COLUMN IF NOT EXISTS processing_message TEXT,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE;

-- Allow exam boards to update orders for their own exam board (process them)
CREATE POLICY "Exam boards can update their orders"
ON public.exam_orders
FOR UPDATE
TO authenticated
USING (
  exam_board_id IN (
    SELECT id FROM public.exam_boards WHERE user_id = auth.uid()
  )
)
WITH CHECK (
  exam_board_id IN (
    SELECT id FROM public.exam_boards WHERE user_id = auth.uid()
  )
);

-- Allow users to update their own order (e.g. confirm received)
CREATE POLICY "Users can update their own orders"
ON public.exam_orders
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Trigger to notify user when exam board updates order status
CREATE OR REPLACE FUNCTION public.notify_on_exam_order_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  board_name TEXT;
BEGIN
  IF NEW.order_status IS DISTINCT FROM OLD.order_status THEN
    SELECT eb.board_name INTO board_name
    FROM public.exam_boards eb WHERE eb.id = NEW.exam_board_id;

    IF NEW.order_status = 'processed' THEN
      INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
      VALUES (
        NEW.user_id,
        'exam_order',
        NEW.id,
        'exam_order',
        COALESCE(board_name, 'Exam board') || ' processed your order: ' || COALESCE(NEW.processing_message, '')
      );
    ELSIF NEW.order_status = 'completed' THEN
      -- notify exam board owner
      INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
      SELECT eb.user_id, 'exam_order', NEW.id, 'exam_order',
             NEW.user_name || ' confirmed delivery of their order'
      FROM public.exam_boards eb WHERE eb.id = NEW.exam_board_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_exam_order_status ON public.exam_orders;
CREATE TRIGGER trg_notify_exam_order_status
AFTER UPDATE ON public.exam_orders
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_exam_order_status_change();
