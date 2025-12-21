-- Create school_applications table
CREATE TABLE public.school_applications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  student_name TEXT NOT NULL,
  student_dob DATE,
  student_gender TEXT,
  applying_for_class TEXT NOT NULL,
  parent_name TEXT NOT NULL,
  parent_phone TEXT NOT NULL,
  parent_email TEXT,
  parent_address TEXT,
  previous_school TEXT,
  reason_for_joining TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.school_applications ENABLE ROW LEVEL SECURITY;

-- Users can create applications
CREATE POLICY "Users can create applications" 
ON public.school_applications 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Users can view their own applications
CREATE POLICY "Users can view their own applications" 
ON public.school_applications 
FOR SELECT 
USING (auth.uid() = user_id);

-- School owners can view applications for their schools
CREATE POLICY "School owners can view their school applications" 
ON public.school_applications 
FOR SELECT 
USING (school_id IN (
  SELECT id FROM public.schools WHERE owner_id = auth.uid()
));

-- School owners can update applications for their schools
CREATE POLICY "School owners can update their school applications" 
ON public.school_applications 
FOR UPDATE 
USING (school_id IN (
  SELECT id FROM public.schools WHERE owner_id = auth.uid()
));

-- Create index for faster queries
CREATE INDEX idx_school_applications_school_id ON public.school_applications(school_id);
CREATE INDEX idx_school_applications_user_id ON public.school_applications(user_id);
CREATE INDEX idx_school_applications_status ON public.school_applications(status);