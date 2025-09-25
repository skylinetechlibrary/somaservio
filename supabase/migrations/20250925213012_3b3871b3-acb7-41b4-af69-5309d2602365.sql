-- Create enum types for better data consistency
CREATE TYPE public.class_level AS ENUM (
  'baby_class', 'middle_class', 'top_class',
  'primary_one', 'primary_two', 'primary_three', 'primary_four', 'primary_five', 'primary_six', 'primary_seven',
  'senior_one', 'senior_two', 'senior_three', 'senior_four', 'senior_five', 'senior_six'
);

CREATE TYPE public.resource_type AS ENUM (
  'lesson_notes', 'schemes_of_work', 'past_papers', 'work_books', 'curriculum', 
  'uneb_reports', 'uneb_timetables', 'reading_books'
);

-- Create storage buckets for file uploads
INSERT INTO storage.buckets (id, name, public) VALUES 
  ('library-resources', 'library-resources', true),
  ('thumbnails', 'thumbnails', true);

-- Create resources table
CREATE TABLE public.resources (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  class_level class_level NOT NULL,
  resource_type resource_type NOT NULL,
  subject TEXT,
  source_name TEXT,
  file_path TEXT NOT NULL,
  file_type TEXT,
  file_size BIGINT,
  thumbnail_path TEXT,
  uploader_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  download_count INTEGER DEFAULT 0
);

-- Enable RLS
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;

-- Create policies for resources
CREATE POLICY "Anyone can view resources" 
ON public.resources 
FOR SELECT 
USING (true);

CREATE POLICY "Authenticated users can upload resources" 
ON public.resources 
FOR INSERT 
WITH CHECK (auth.uid() = uploader_id);

CREATE POLICY "Users can update their own resources" 
ON public.resources 
FOR UPDATE 
USING (auth.uid() = uploader_id);

CREATE POLICY "Users can delete their own resources" 
ON public.resources 
FOR DELETE 
USING (auth.uid() = uploader_id);

-- Create storage policies for library resources
CREATE POLICY "Anyone can view library files" 
ON storage.objects 
FOR SELECT 
USING (bucket_id = 'library-resources');

CREATE POLICY "Authenticated users can upload library files" 
ON storage.objects 
FOR INSERT 
WITH CHECK (bucket_id = 'library-resources' AND auth.uid() IS NOT NULL);

CREATE POLICY "Users can update their own files" 
ON storage.objects 
FOR UPDATE 
USING (bucket_id = 'library-resources' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own files" 
ON storage.objects 
FOR DELETE 
USING (bucket_id = 'library-resources' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Create policies for thumbnails
CREATE POLICY "Anyone can view thumbnails" 
ON storage.objects 
FOR SELECT 
USING (bucket_id = 'thumbnails');

CREATE POLICY "Authenticated users can upload thumbnails" 
ON storage.objects 
FOR INSERT 
WITH CHECK (bucket_id = 'thumbnails' AND auth.uid() IS NOT NULL);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_resources_updated_at
  BEFORE UPDATE ON public.resources
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX idx_resources_class_level ON public.resources(class_level);
CREATE INDEX idx_resources_resource_type ON public.resources(resource_type);
CREATE INDEX idx_resources_subject ON public.resources(subject);
CREATE INDEX idx_resources_created_at ON public.resources(created_at DESC);