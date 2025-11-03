-- Add profile enhancements
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS bio TEXT,
ADD COLUMN IF NOT EXISTS avatar_url TEXT,
ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false;

-- Create followers table
CREATE TABLE IF NOT EXISTS public.followers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(follower_id, following_id),
  CHECK (follower_id != following_id)
);

ALTER TABLE public.followers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view followers"
ON public.followers FOR SELECT
USING (true);

CREATE POLICY "Users can follow others"
ON public.followers FOR INSERT
WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "Users can unfollow"
ON public.followers FOR DELETE
USING (auth.uid() = follower_id);

-- Create messages table
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their messages"
ON public.messages FOR SELECT
USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can send messages"
ON public.messages FOR INSERT
WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can mark messages as read"
ON public.messages FOR UPDATE
USING (auth.uid() = receiver_id);

-- Create notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  related_id UUID,
  related_type TEXT,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own notifications"
ON public.notifications FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notifications"
ON public.notifications FOR UPDATE
USING (auth.uid() = user_id);

-- Function to notify followers on resource upload
CREATE OR REPLACE FUNCTION notify_followers_on_upload()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  follower_record RECORD;
  uploader_name TEXT;
BEGIN
  -- Get uploader name
  SELECT COALESCE(first_name || ' ' || last_name, email) INTO uploader_name
  FROM profiles
  WHERE id = NEW.uploader_id OR id = NEW.uploaded_by_user_id OR id = NEW.user_id;

  -- Insert notifications for all followers
  FOR follower_record IN 
    SELECT follower_id FROM followers WHERE following_id = COALESCE(NEW.uploader_id, NEW.uploaded_by_user_id, NEW.user_id)
  LOOP
    INSERT INTO notifications (user_id, type, related_id, related_type, message)
    VALUES (
      follower_record.follower_id,
      'upload',
      NEW.id,
      TG_TABLE_NAME,
      uploader_name || ' uploaded new content'
    );
  END LOOP;

  RETURN NEW;
END;
$$;

-- Triggers for upload notifications
CREATE TRIGGER notify_on_resource_upload
AFTER INSERT ON public.resources
FOR EACH ROW
EXECUTE FUNCTION notify_followers_on_upload();

CREATE TRIGGER notify_on_video_upload
AFTER INSERT ON public.videos
FOR EACH ROW
EXECUTE FUNCTION notify_followers_on_upload();

CREATE TRIGGER notify_on_job_upload
AFTER INSERT ON public.jobs
FOR EACH ROW
EXECUTE FUNCTION notify_followers_on_upload();

-- Function to notify on new follower
CREATE OR REPLACE FUNCTION notify_on_new_follower()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  follower_name TEXT;
BEGIN
  -- Get follower name
  SELECT COALESCE(first_name || ' ' || last_name, email) INTO follower_name
  FROM profiles
  WHERE id = NEW.follower_id;

  -- Insert notification
  INSERT INTO notifications (user_id, type, related_id, related_type, message)
  VALUES (
    NEW.following_id,
    'follow',
    NEW.follower_id,
    'user',
    follower_name || ' started following you'
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER notify_on_follow
AFTER INSERT ON public.followers
FOR EACH ROW
EXECUTE FUNCTION notify_on_new_follower();