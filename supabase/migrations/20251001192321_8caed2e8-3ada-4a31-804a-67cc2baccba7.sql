-- Ensure user_id column exists and add FK to auth.users(id) if missing
DO $$
BEGIN
  -- Add column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
      AND table_name = 'videos' 
      AND column_name = 'user_id'
  ) THEN
    ALTER TABLE public.videos
      ADD COLUMN user_id uuid;
  END IF;

  -- Add FK constraint if it doesn't exist
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'videos'
      AND c.conname = 'videos_user_id_fkey'
  ) THEN
    ALTER TABLE public.videos
      ADD CONSTRAINT videos_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END
$$;

-- Ensure RLS is enabled
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

-- Create or replace trigger function to ALWAYS set user_id to auth.uid()
CREATE OR REPLACE FUNCTION public.set_video_user_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.user_id := auth.uid();
  RETURN NEW;
END;
$$;

-- Recreate BEFORE INSERT trigger
DROP TRIGGER IF EXISTS set_video_user_id_trigger ON public.videos;
CREATE TRIGGER set_video_user_id_trigger
BEFORE INSERT ON public.videos
FOR EACH ROW
EXECUTE FUNCTION public.set_video_user_id();

-- Reset RLS policies on videos (drop if exist)
DROP POLICY IF EXISTS "Anyone can view videos" ON public.videos;
DROP POLICY IF EXISTS "Authenticated users can insert videos" ON public.videos;
DROP POLICY IF EXISTS "Users can update their own videos" ON public.videos;
DROP POLICY IF EXISTS "Users can delete their own videos" ON public.videos;

-- SELECT: anyone can view
CREATE POLICY "Anyone can view videos"
ON public.videos FOR SELECT
USING (true);

-- INSERT: only authenticated and only own user_id
CREATE POLICY "Authenticated users can insert videos"
ON public.videos FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- UPDATE: only uploader
CREATE POLICY "Users can update their own videos"
ON public.videos FOR UPDATE
USING (user_id = auth.uid());

-- DELETE: only uploader
CREATE POLICY "Users can delete their own videos"
ON public.videos FOR DELETE
USING (user_id = auth.uid());