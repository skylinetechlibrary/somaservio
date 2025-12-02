-- Create job categories enum
CREATE TYPE job_type AS ENUM ('full_time', 'part_time', 'remote', 'contract');

-- Job categories table
CREATE TABLE job_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Job subcategories table
CREATE TABLE job_subcategories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES job_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(category_id, name)
);

-- Insert default categories and subcategories
INSERT INTO job_categories (name, description) VALUES
  ('Teaching Positions', 'Teaching roles across all education levels'),
  ('Support Staff', 'Administrative and support positions'),
  ('Digital / Online', 'Remote and digital education roles'),
  ('Medical', 'Healthcare and medical positions'),
  ('Other', 'Other professional opportunities');

-- Insert subcategories for Teaching Positions
INSERT INTO job_subcategories (category_id, name)
SELECT id, subcategory FROM job_categories, 
  (VALUES 
    ('Primary Teacher'),
    ('Secondary Teacher'),
    ('Nursery Teacher'),
    ('Subject Specialist'),
    ('Head Teacher'),
    ('Deputy Head Teacher')
  ) AS subs(subcategory)
WHERE job_categories.name = 'Teaching Positions';

-- Insert subcategories for Support Staff
INSERT INTO job_subcategories (category_id, name)
SELECT id, subcategory FROM job_categories,
  (VALUES
    ('Bursar'),
    ('Secretary'),
    ('Librarian'),
    ('Lab Technician'),
    ('Security'),
    ('Cleaner')
  ) AS subs(subcategory)
WHERE job_categories.name = 'Support Staff';

-- Insert subcategories for Digital/Online
INSERT INTO job_subcategories (category_id, name)
SELECT id, subcategory FROM job_categories,
  (VALUES
    ('Online Tutor'),
    ('Content Creator'),
    ('EdTech Specialist'),
    ('Digital Marketer')
  ) AS subs(subcategory)
WHERE job_categories.name = 'Digital / Online';

-- Insert subcategories for Medical
INSERT INTO job_subcategories (category_id, name)
SELECT id, subcategory FROM job_categories,
  (VALUES
    ('School Nurse'),
    ('Doctor'),
    ('First Aider')
  ) AS subs(subcategory)
WHERE job_categories.name = 'Medical';

-- Update jobs table with new fields
ALTER TABLE jobs 
  ADD COLUMN category_id UUID REFERENCES job_categories(id),
  ADD COLUMN subcategory_id UUID REFERENCES job_subcategories(id),
  ADD COLUMN subject TEXT,
  ADD COLUMN class_level TEXT,
  ADD COLUMN salary_min NUMERIC,
  ADD COLUMN salary_max NUMERIC,
  ADD COLUMN job_type job_type DEFAULT 'full_time',
  ADD COLUMN requirements TEXT,
  ADD COLUMN responsibilities TEXT,
  ADD COLUMN application_deadline TIMESTAMPTZ;

-- Job seeker profiles table
CREATE TABLE job_seeker_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  education_level TEXT,
  teaching_subjects TEXT[],
  job_title TEXT,
  experience_years INTEGER,
  preferred_levels TEXT[],
  preferred_location TEXT[],
  salary_expectation_min NUMERIC,
  salary_expectation_max NUMERIC,
  cv_url TEXT,
  certificates_urls TEXT[],
  bio TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Job applications table
CREATE TABLE job_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cover_letter TEXT,
  status TEXT DEFAULT 'applied',
  applied_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  recruiter_notes TEXT,
  UNIQUE(job_id, user_id)
);

-- Saved jobs table
CREATE TABLE saved_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(job_id, user_id)
);

-- Enable RLS
ALTER TABLE job_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_seeker_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_jobs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for job_categories
CREATE POLICY "Anyone can view categories" ON job_categories FOR SELECT USING (true);

-- RLS Policies for job_subcategories
CREATE POLICY "Anyone can view subcategories" ON job_subcategories FOR SELECT USING (true);

-- RLS Policies for job_seeker_profiles
CREATE POLICY "Users can view their own profile" ON job_seeker_profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own profile" ON job_seeker_profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own profile" ON job_seeker_profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Recruiters can view applicant profiles" ON job_seeker_profiles FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM job_applications ja
    JOIN jobs j ON ja.job_id = j.id
    WHERE ja.user_id = job_seeker_profiles.user_id
    AND j.user_id = auth.uid()
  )
);

-- RLS Policies for job_applications
CREATE POLICY "Users can view their own applications" ON job_applications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create applications" ON job_applications FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Recruiters can view applications for their jobs" ON job_applications FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM jobs WHERE id = job_applications.job_id AND user_id = auth.uid()
  )
);
CREATE POLICY "Recruiters can update application status" ON job_applications FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM jobs WHERE id = job_applications.job_id AND user_id = auth.uid()
  )
);

-- RLS Policies for saved_jobs
CREATE POLICY "Users can view their saved jobs" ON saved_jobs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can save jobs" ON saved_jobs FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can unsave jobs" ON saved_jobs FOR DELETE USING (auth.uid() = user_id);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_job_seeker_profile_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_job_seeker_profiles_updated_at
  BEFORE UPDATE ON job_seeker_profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_job_seeker_profile_updated_at();

CREATE TRIGGER update_job_applications_updated_at
  BEFORE UPDATE ON job_applications
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();