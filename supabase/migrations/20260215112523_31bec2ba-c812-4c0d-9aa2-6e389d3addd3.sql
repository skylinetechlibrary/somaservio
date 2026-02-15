
-- Add preview_count and like_count to resources
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS preview_count integer DEFAULT 0;
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS like_count integer DEFAULT 0;

-- Create resource_likes table
CREATE TABLE IF NOT EXISTS public.resource_likes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  resource_id UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, resource_id)
);

ALTER TABLE public.resource_likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view likes" ON public.resource_likes
FOR SELECT TO public USING (true);

CREATE POLICY "Users can like resources" ON public.resource_likes
FOR INSERT TO public WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unlike resources" ON public.resource_likes
FOR DELETE TO public USING (auth.uid() = user_id);

-- Trigger to update like_count on resources
CREATE OR REPLACE FUNCTION public.update_resource_like_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.resources SET like_count = COALESCE(like_count, 0) + 1 WHERE id = NEW.resource_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.resources SET like_count = GREATEST(COALESCE(like_count, 0) - 1, 0) WHERE id = OLD.resource_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_resource_like_change
AFTER INSERT OR DELETE ON public.resource_likes
FOR EACH ROW EXECUTE FUNCTION public.update_resource_like_count();
