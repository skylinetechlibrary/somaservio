-- Ensure user_id column exists (avoid FK to auth.users per Supabase best practices)
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS user_id uuid;

-- Enable Row Level Security (idempotent)
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

-- Create or replace the function that sets user_id from the authenticated user
CREATE OR REPLACE FUNCTION public.set_video_user_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  NEW.user_id := auth.uid();
  RETURN NEW;
END;
$$;

-- Recreate trigger to auto-attach user_id on insert
DROP TRIGGER IF EXISTS set_video_user_id_before_insert ON public.videos;
CREATE TRIGGER set_video_user_id_before_insert
BEFORE INSERT ON public.videos
FOR EACH ROW
EXECUTE FUNCTION public.set_video_user_id();

-- Reset RLS policies to match requested rules
DROP POLICY IF EXISTS "Anyone can view videos" ON public.videos;
DROP POLICY IF EXISTS "Public can view videos" ON public.videos;
DROP POLICY IF EXISTS "Authenticated users can create videos" ON public.videos;
DROP POLICY IF EXISTS "Users can insert their own videos" ON public.videos;
DROP POLICY IF EXISTS "Users can update their own videos" ON public.videos;
DROP POLICY IF EXISTS "Users can delete their own videos" ON public.videos;

-- SELECT: Public can view videos
CREATE POLICY "Public can view videos"
ON public.videos
FOR SELECT
USING (true);

-- INSERT: Only authenticated users, and inserted row must belong to them
CREATE POLICY "Users can insert their own videos"
ON public.videos
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL AND user_id = auth.uid()
);

-- UPDATE: Only owner can update
CREATE POLICY "Users can update their own videos"
ON public.videos
FOR UPDATE
USING (auth.uid() = user_id);

-- DELETE: Only owner can delete
CREATE POLICY "Users can delete their own videos"
ON public.videos
FOR DELETE
USING (auth.uid() = user_id);
