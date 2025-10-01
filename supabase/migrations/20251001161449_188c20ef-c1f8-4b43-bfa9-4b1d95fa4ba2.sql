-- Create users table for profiles and authentication
CREATE TABLE public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  first_name TEXT,
  last_name TEXT,
  school_or_workplace TEXT,
  qualification TEXT,
  teaching_experience TEXT,
  subject TEXT,
  title_at_work TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Add uploaded_by_user_id to resources table
ALTER TABLE public.resources
  ADD COLUMN uploaded_by_user_id UUID REFERENCES public.users(id);

-- Create downloads tracking table
CREATE TABLE public.downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  resource_id UUID REFERENCES public.resources(id) ON DELETE CASCADE,
  downloaded_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create jobs table
CREATE TABLE public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  job_title TEXT NOT NULL,
  job_description TEXT,
  contact TEXT,
  salary_scale TEXT,
  location TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN DEFAULT true
);

-- Create videos table
CREATE TABLE public.videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  level TEXT,
  class TEXT,
  subject TEXT,
  description TEXT,
  topic TEXT,
  subtopic TEXT,
  contact TEXT,
  video_url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  views_count BIGINT DEFAULT 0,
  downloads_count BIGINT DEFAULT 0
);

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.downloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

-- RLS Policies for users table
CREATE POLICY "Users can view all profiles"
  ON public.users FOR SELECT
  USING (true);

CREATE POLICY "Users can update their own profile"
  ON public.users FOR UPDATE
  USING (id = (current_setting('request.jwt.claims', true)::json->>'user_id')::uuid);

-- RLS Policies for downloads table
CREATE POLICY "Users can view their own downloads"
  ON public.downloads FOR SELECT
  USING (user_id = (current_setting('request.jwt.claims', true)::json->>'user_id')::uuid);

CREATE POLICY "Anyone can insert downloads"
  ON public.downloads FOR INSERT
  WITH CHECK (true);

-- RLS Policies for jobs table
CREATE POLICY "Anyone can view active jobs"
  ON public.jobs FOR SELECT
  USING (is_active = true);

CREATE POLICY "Authenticated users can create jobs"
  ON public.jobs FOR INSERT
  WITH CHECK ((current_setting('request.jwt.claims', true)::json->>'user_id') IS NOT NULL);

CREATE POLICY "Users can update their own jobs"
  ON public.jobs FOR UPDATE
  USING (user_id = (current_setting('request.jwt.claims', true)::json->>'user_id')::uuid);

CREATE POLICY "Users can delete their own jobs"
  ON public.jobs FOR DELETE
  USING (user_id = (current_setting('request.jwt.claims', true)::json->>'user_id')::uuid);

-- RLS Policies for videos table
CREATE POLICY "Anyone can view videos"
  ON public.videos FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can create videos"
  ON public.videos FOR INSERT
  WITH CHECK ((current_setting('request.jwt.claims', true)::json->>'user_id') IS NOT NULL);

CREATE POLICY "Users can update their own videos"
  ON public.videos FOR UPDATE
  USING (user_id = (current_setting('request.jwt.claims', true)::json->>'user_id')::uuid);

CREATE POLICY "Users can delete their own videos"
  ON public.videos FOR DELETE
  USING (user_id = (current_setting('request.jwt.claims', true)::json->>'user_id')::uuid);

-- Update trigger for users table
CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX idx_downloads_user_id ON public.downloads(user_id);
CREATE INDEX idx_downloads_resource_id ON public.downloads(resource_id);
CREATE INDEX idx_jobs_user_id ON public.jobs(user_id);
CREATE INDEX idx_jobs_location ON public.jobs(location);
CREATE INDEX idx_jobs_is_active ON public.jobs(is_active);
CREATE INDEX idx_videos_user_id ON public.videos(user_id);
CREATE INDEX idx_videos_class ON public.videos(class);
CREATE INDEX idx_videos_subject ON public.videos(subject);
CREATE INDEX idx_resources_uploaded_by_user_id ON public.resources(uploaded_by_user_id);