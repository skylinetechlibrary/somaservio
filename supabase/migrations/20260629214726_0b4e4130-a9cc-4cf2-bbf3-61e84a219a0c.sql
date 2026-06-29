
CREATE POLICY "School owners can insert school anthems"
ON public.anthems FOR INSERT TO authenticated
WITH CHECK (
  category = 'school'
  AND uploader_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.schools s
    WHERE s.owner_id = auth.uid()
      AND s.name = anthems.tribe_or_kingdom
  )
);

CREATE POLICY "School owners can update their school anthems"
ON public.anthems FOR UPDATE TO authenticated
USING (
  category = 'school'
  AND EXISTS (
    SELECT 1 FROM public.schools s
    WHERE s.owner_id = auth.uid() AND s.name = anthems.tribe_or_kingdom
  )
);

CREATE POLICY "School owners can delete their school anthems"
ON public.anthems FOR DELETE TO authenticated
USING (
  category = 'school'
  AND EXISTS (
    SELECT 1 FROM public.schools s
    WHERE s.owner_id = auth.uid() AND s.name = anthems.tribe_or_kingdom
  )
);
