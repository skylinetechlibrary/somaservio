-- 1) Ensure user_id column exists and references auth.users(id)
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id);

-- 2) Ensure RLS is enabled
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

-- 3) Trigger function to auto-set user_id to auth.uid() on insert
CREATE OR REPLACE FUNCTION public.set_video_user_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS NULL THEN
    NEW.user_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

-- 4) Recreate trigger so it always runs before insert
DROP TRIGGER IF EXISTS set_video_user_id_trigger ON public.videos;
CREATE TRIGGER set_video_user_id_trigger
BEFORE INSERT ON public.videos
FOR EACH ROW
EXECUTE FUNCTION public.set_video_user_id();

-- 5) Reset RLS policies for videos
DROP POLICY IF EXISTS "Anyone can view videos" ON public.videos;
DROP POLICY IF EXISTS "Authenticated users can insert videos" ON public.videos;
DROP POLICY IF EXISTS "Users can update their own videos" ON public.videos;
DROP POLICY IF EXISTS "Users can delete their own videos" ON public.videos;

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
