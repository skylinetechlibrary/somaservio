-- Add new fields to job_seeker_profiles for the job seekers system
ALTER TABLE public.job_seeker_profiles 
ADD COLUMN IF NOT EXISTS is_visible boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS preferred_job_type text[] DEFAULT NULL,
ADD COLUMN IF NOT EXISTS phone text DEFAULT NULL,
ADD COLUMN IF NOT EXISTS skills text[] DEFAULT NULL;

-- Create policy for public viewing of visible job seeker profiles
CREATE POLICY "Anyone can view visible job seeker profiles" 
ON public.job_seeker_profiles 
FOR SELECT 
USING (is_visible = true);

-- Add index for filtering
CREATE INDEX IF NOT EXISTS idx_job_seeker_profiles_visible ON public.job_seeker_profiles(is_visible);
CREATE INDEX IF NOT EXISTS idx_job_seeker_profiles_skills ON public.job_seeker_profiles USING GIN(skills);
CREATE INDEX IF NOT EXISTS idx_job_seeker_profiles_preferred_location ON public.job_seeker_profiles USING GIN(preferred_location);