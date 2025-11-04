-- Create saved_resources table
CREATE TABLE IF NOT EXISTS public.saved_resources (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id uuid NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(user_id, resource_id)
);

-- Enable RLS
ALTER TABLE public.saved_resources ENABLE ROW LEVEL SECURITY;

-- Create policies for saved_resources
CREATE POLICY "Users can view their own saved resources"
  ON public.saved_resources
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can save resources"
  ON public.saved_resources
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unsave resources"
  ON public.saved_resources
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_saved_resources_user_id ON public.saved_resources(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_resources_resource_id ON public.saved_resources(resource_id);