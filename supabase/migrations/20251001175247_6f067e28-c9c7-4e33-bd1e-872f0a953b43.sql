-- Ensure videos table has user_id column with FK to auth.users
ALTER TABLE public.videos 
ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id);

-- Create trigger function to auto-set user_id
CREATE OR REPLACE FUNCTION public.set_video_user_id()
RETURNS trigger AS $$
BEGIN
  NEW.user_id := auth.uid();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if exists and create new one
DROP TRIGGER IF EXISTS set_video_user_id_trigger ON public.videos;
CREATE TRIGGER set_video_user_id_trigger
BEFORE INSERT ON public.videos
FOR EACH ROW
EXECUTE PROCEDURE public.set_video_user_id();

-- Drop all existing policies
DROP POLICY IF EXISTS "Public can view videos" ON public.videos;
DROP POLICY IF EXISTS "Anyone can view videos" ON public.videos;
DROP POLICY IF EXISTS "Authenticated users can insert videos" ON public.videos;
DROP POLICY IF EXISTS "Authenticated users can create videos" ON public.videos;
DROP POLICY IF EXISTS "Users can insert their own videos" ON public.videos;
DROP POLICY IF EXISTS "Users can update their own videos" ON public.videos;
DROP POLICY IF EXISTS "Users can delete their own videos" ON public.videos;

-- Enable RLS
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

-- Allow anyone to view
CREATE POLICY "Anyone can view videos"
ON public.videos FOR SELECT
USING (true);

-- Only authenticated users can insert their own videos
CREATE POLICY "Authenticated users can insert videos"
ON public.videos FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Only owner can update
CREATE POLICY "Users can update their own videos"
ON public.videos FOR UPDATE
USING (auth.uid() = user_id);

-- Only owner can delete
CREATE POLICY "Users can delete their own videos"
ON public.videos FOR DELETE
USING (auth.uid() = user_id);