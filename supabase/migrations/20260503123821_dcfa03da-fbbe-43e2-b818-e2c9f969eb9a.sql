CREATE POLICY "Users can create their own order items"
ON public.exam_order_items
FOR INSERT
TO authenticated
WITH CHECK (
  order_id IN (
    SELECT id FROM public.exam_orders WHERE user_id = auth.uid()
  )
);