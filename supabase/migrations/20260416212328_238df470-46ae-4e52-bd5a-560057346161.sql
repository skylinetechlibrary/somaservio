CREATE TABLE IF NOT EXISTS public.resource_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  resource_id UUID NOT NULL UNIQUE REFERENCES public.resources(id) ON DELETE CASCADE,
  content_hash TEXT NOT NULL,
  parser_version TEXT NOT NULL DEFAULT 'v2',
  processing_status TEXT NOT NULL DEFAULT 'pending',
  full_text TEXT,
  page_count INTEGER NOT NULL DEFAULT 0,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  indexed_at TIMESTAMP WITH TIME ZONE,
  last_processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.resource_document_chunks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  resource_document_id UUID NOT NULL REFERENCES public.resource_documents(id) ON DELETE CASCADE,
  resource_id UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  page_start INTEGER NOT NULL DEFAULT 1,
  page_end INTEGER NOT NULL DEFAULT 1,
  word_count INTEGER NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  embedding DOUBLE PRECISION[] NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT resource_document_chunks_unique_chunk UNIQUE (resource_id, chunk_index),
  CONSTRAINT resource_document_chunks_embedding_length CHECK (array_length(embedding, 1) = 128)
);

CREATE INDEX IF NOT EXISTS idx_resource_documents_resource_id ON public.resource_documents(resource_id);
CREATE INDEX IF NOT EXISTS idx_resource_documents_status ON public.resource_documents(processing_status, indexed_at DESC);
CREATE INDEX IF NOT EXISTS idx_resource_document_chunks_resource_id ON public.resource_document_chunks(resource_id, chunk_index);
CREATE INDEX IF NOT EXISTS idx_resource_document_chunks_page_range ON public.resource_document_chunks(resource_id, page_start, page_end);

ALTER TABLE public.resource_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_document_chunks ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.can_access_resource_index(_resource_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.resources r
    WHERE r.id = _resource_id
      AND (
        r.status = 'approved'
        OR r.uploader_id = auth.uid()
        OR r.uploaded_by_user_id = auth.uid()
        OR public.has_role(auth.uid(), 'admin'::app_role)
        OR (
          r.exam_board_id IS NOT NULL
          AND EXISTS (
            SELECT 1
            FROM public.exam_boards eb
            WHERE eb.id = r.exam_board_id
              AND eb.user_id = auth.uid()
          )
        )
      )
  );
$$;

DROP POLICY IF EXISTS "Readable indexed resource documents" ON public.resource_documents;
CREATE POLICY "Readable indexed resource documents"
ON public.resource_documents
FOR SELECT
USING (public.can_access_resource_index(resource_id));

DROP POLICY IF EXISTS "Readable indexed resource chunks" ON public.resource_document_chunks;
CREATE POLICY "Readable indexed resource chunks"
ON public.resource_document_chunks
FOR SELECT
USING (public.can_access_resource_index(resource_id));

CREATE OR REPLACE FUNCTION public.resource_chunk_cosine_similarity(a DOUBLE PRECISION[], b DOUBLE PRECISION[])
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  dot_product DOUBLE PRECISION := 0;
  norm_a DOUBLE PRECISION := 0;
  norm_b DOUBLE PRECISION := 0;
  i INTEGER;
BEGIN
  IF a IS NULL OR b IS NULL OR array_length(a, 1) IS NULL OR array_length(b, 1) IS NULL THEN
    RETURN 0;
  END IF;

  IF array_length(a, 1) <> array_length(b, 1) THEN
    RAISE EXCEPTION 'Embedding vectors must have the same dimension';
  END IF;

  FOR i IN 1..array_length(a, 1) LOOP
    dot_product := dot_product + COALESCE(a[i], 0) * COALESCE(b[i], 0);
    norm_a := norm_a + COALESCE(a[i], 0) * COALESCE(a[i], 0);
    norm_b := norm_b + COALESCE(b[i], 0) * COALESCE(b[i], 0);
  END LOOP;

  IF norm_a = 0 OR norm_b = 0 THEN
    RETURN 0;
  END IF;

  RETURN dot_product / (sqrt(norm_a) * sqrt(norm_b));
END;
$$;

CREATE OR REPLACE FUNCTION public.match_resource_document_chunks(
  p_resource_id UUID,
  p_query_embedding DOUBLE PRECISION[],
  p_match_count INTEGER DEFAULT 6,
  p_min_similarity DOUBLE PRECISION DEFAULT 0.05
)
RETURNS TABLE (
  chunk_id UUID,
  resource_document_id UUID,
  resource_id UUID,
  chunk_index INTEGER,
  page_start INTEGER,
  page_end INTEGER,
  word_count INTEGER,
  content TEXT,
  metadata JSONB,
  similarity DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id AS chunk_id,
    c.resource_document_id,
    c.resource_id,
    c.chunk_index,
    c.page_start,
    c.page_end,
    c.word_count,
    c.content,
    c.metadata,
    public.resource_chunk_cosine_similarity(c.embedding, p_query_embedding) AS similarity
  FROM public.resource_document_chunks c
  WHERE c.resource_id = p_resource_id
    AND public.can_access_resource_index(c.resource_id)
    AND public.resource_chunk_cosine_similarity(c.embedding, p_query_embedding) >= p_min_similarity
  ORDER BY similarity DESC, c.chunk_index ASC
  LIMIT GREATEST(p_match_count, 1);
$$;

DROP TRIGGER IF EXISTS update_resource_documents_updated_at ON public.resource_documents;
CREATE TRIGGER update_resource_documents_updated_at
BEFORE UPDATE ON public.resource_documents
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();