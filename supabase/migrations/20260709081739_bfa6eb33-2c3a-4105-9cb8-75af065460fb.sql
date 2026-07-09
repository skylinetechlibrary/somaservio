
-- Extend resources with source attribution
ALTER TABLE public.resources
  ADD COLUMN IF NOT EXISTS source_type TEXT,
  ADD COLUMN IF NOT EXISTS source_name TEXT,
  ADD COLUMN IF NOT EXISTS source_ref_id UUID;

-- resource_attachments
CREATE TABLE IF NOT EXISTS public.resource_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_resource_id UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  uploader_id UUID NOT NULL,
  attachment_type TEXT NOT NULL DEFAULT 'marking_guide',
  title TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT,
  mime_type TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_resource_attachments_parent ON public.resource_attachments(parent_resource_id);

GRANT SELECT ON public.resource_attachments TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resource_attachments TO authenticated;
GRANT ALL ON public.resource_attachments TO service_role;

ALTER TABLE public.resource_attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Attachments visible when parent visible"
  ON public.resource_attachments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.resources r
      WHERE r.id = parent_resource_id
        AND (
          r.status = 'approved'
          OR r.uploader_id = auth.uid()
          OR r.uploaded_by_user_id = auth.uid()
          OR public.has_role(auth.uid(), 'admin'::app_role)
        )
    )
  );

CREATE POLICY "Owner can insert attachments"
  ON public.resource_attachments FOR INSERT
  WITH CHECK (
    uploader_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.resources r
      WHERE r.id = parent_resource_id
        AND (r.uploader_id = auth.uid() OR r.uploaded_by_user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
    )
  );

CREATE POLICY "Owner can update attachments"
  ON public.resource_attachments FOR UPDATE
  USING (
    uploader_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Owner can delete attachments"
  ON public.resource_attachments FOR DELETE
  USING (
    uploader_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role)
  );

CREATE TRIGGER update_resource_attachments_updated_at
  BEFORE UPDATE ON public.resource_attachments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- resource_relations
CREATE TABLE IF NOT EXISTS public.resource_relations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_resource_id UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  to_resource_id   UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  relation_type TEXT NOT NULL DEFAULT 'related',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (from_resource_id, to_resource_id, relation_type),
  CHECK (from_resource_id <> to_resource_id)
);
CREATE INDEX IF NOT EXISTS idx_resource_relations_from ON public.resource_relations(from_resource_id);
CREATE INDEX IF NOT EXISTS idx_resource_relations_to ON public.resource_relations(to_resource_id);

GRANT SELECT ON public.resource_relations TO anon;
GRANT SELECT, INSERT, DELETE ON public.resource_relations TO authenticated;
GRANT ALL ON public.resource_relations TO service_role;

ALTER TABLE public.resource_relations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Relations are readable"
  ON public.resource_relations FOR SELECT
  USING (true);

CREATE POLICY "Owner can create relations"
  ON public.resource_relations FOR INSERT
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.resources r
      WHERE r.id = from_resource_id
        AND (r.uploader_id = auth.uid() OR r.uploaded_by_user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
    )
  );

CREATE POLICY "Owner can delete relations"
  ON public.resource_relations FOR DELETE
  USING (
    created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role)
  );
