-- Create enum for school categories
CREATE TYPE public.school_category AS ENUM ('nursery', 'primary', 'secondary', 'mixed');

-- Create enum for curriculum types
CREATE TYPE public.curriculum_type AS ENUM ('local', 'cambridge', 'international', 'mixed');

-- Create schools table
CREATE TABLE public.schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  category school_category NOT NULL,
  district TEXT NOT NULL,
  curriculum curriculum_type NOT NULL,
  motto TEXT,
  description TEXT,
  about TEXT,
  mission TEXT,
  vision TEXT,
  history TEXT,
  facilities TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  website TEXT,
  logo_url TEXT,
  cover_image_url TEXT,
  location_lat DECIMAL(10, 8),
  location_lng DECIMAL(11, 8),
  facebook TEXT,
  twitter TEXT,
  instagram TEXT,
  youtube TEXT,
  whatsapp TEXT,
  is_verified BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  view_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create school administration table
CREATE TABLE public.school_administration (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  role TEXT NOT NULL, -- head_teacher, director, director_of_studies, etc.
  name TEXT NOT NULL,
  title TEXT,
  photo_url TEXT,
  bio TEXT,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create school ratings table
CREATE TABLE public.school_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(school_id, user_id)
);

-- Create school reviews table
CREATE TABLE public.school_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  is_approved BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create school followers table
CREATE TABLE public.school_followers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(school_id, user_id)
);

-- Create saved schools table
CREATE TABLE public.saved_schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(school_id, user_id)
);

-- Create school updates table
CREATE TABLE public.school_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  update_type TEXT NOT NULL, -- announcement, event, news, academic
  event_date TIMESTAMP WITH TIME ZONE,
  image_url TEXT,
  is_published BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create school media table
CREATE TABLE public.school_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL, -- photo, video
  url TEXT NOT NULL,
  title TEXT,
  description TEXT,
  event_name TEXT,
  event_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create school academics table
CREATE TABLE public.school_academics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year TEXT,
  performance_summary TEXT,
  subjects_offered TEXT[],
  admission_requirements TEXT,
  fees_structure_url TEXT,
  circulars TEXT[],
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_administration ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_followers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_academics ENABLE ROW LEVEL SECURITY;

-- Schools policies
CREATE POLICY "Anyone can view active schools" ON public.schools
  FOR SELECT USING (is_active = true);

CREATE POLICY "Users can create schools" ON public.schools
  FOR INSERT WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Owners can update their schools" ON public.schools
  FOR UPDATE USING (auth.uid() = owner_id);

CREATE POLICY "Owners can delete their schools" ON public.schools
  FOR DELETE USING (auth.uid() = owner_id);

CREATE POLICY "Admins can manage all schools" ON public.schools
  FOR ALL USING (has_role(auth.uid(), 'admin'));

-- School administration policies
CREATE POLICY "Anyone can view school administration" ON public.school_administration
  FOR SELECT USING (true);

CREATE POLICY "School owners can manage administration" ON public.school_administration
  FOR ALL USING (
    school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid())
  );

-- School ratings policies
CREATE POLICY "Anyone can view ratings" ON public.school_ratings
  FOR SELECT USING (true);

CREATE POLICY "Users can rate schools" ON public.school_ratings
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their ratings" ON public.school_ratings
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their ratings" ON public.school_ratings
  FOR DELETE USING (auth.uid() = user_id);

-- School reviews policies
CREATE POLICY "Anyone can view approved reviews" ON public.school_reviews
  FOR SELECT USING (is_approved = true);

CREATE POLICY "Users can create reviews" ON public.school_reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their reviews" ON public.school_reviews
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their reviews" ON public.school_reviews
  FOR DELETE USING (auth.uid() = user_id);

-- School followers policies
CREATE POLICY "Anyone can view followers count" ON public.school_followers
  FOR SELECT USING (true);

CREATE POLICY "Users can follow schools" ON public.school_followers
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unfollow schools" ON public.school_followers
  FOR DELETE USING (auth.uid() = user_id);

-- Saved schools policies
CREATE POLICY "Users can view their saved schools" ON public.saved_schools
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can save schools" ON public.saved_schools
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unsave schools" ON public.saved_schools
  FOR DELETE USING (auth.uid() = user_id);

-- School updates policies
CREATE POLICY "Anyone can view published updates" ON public.school_updates
  FOR SELECT USING (is_published = true);

CREATE POLICY "School owners can manage updates" ON public.school_updates
  FOR ALL USING (
    school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid())
  );

-- School media policies
CREATE POLICY "Anyone can view school media" ON public.school_media
  FOR SELECT USING (true);

CREATE POLICY "School owners can manage media" ON public.school_media
  FOR ALL USING (
    school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid())
  );

-- School academics policies
CREATE POLICY "Anyone can view academics" ON public.school_academics
  FOR SELECT USING (true);

CREATE POLICY "School owners can manage academics" ON public.school_academics
  FOR ALL USING (
    school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid())
  );

-- Create storage buckets for school images
INSERT INTO storage.buckets (id, name, public) VALUES ('school-logos', 'school-logos', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('school-covers', 'school-covers', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('school-media', 'school-media', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('school-admin-photos', 'school-admin-photos', true);

-- Storage policies for school buckets
CREATE POLICY "Anyone can view school logos" ON storage.objects
  FOR SELECT USING (bucket_id = 'school-logos');

CREATE POLICY "Authenticated users can upload school logos" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'school-logos' AND auth.uid() IS NOT NULL);

CREATE POLICY "Anyone can view school covers" ON storage.objects
  FOR SELECT USING (bucket_id = 'school-covers');

CREATE POLICY "Authenticated users can upload school covers" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'school-covers' AND auth.uid() IS NOT NULL);

CREATE POLICY "Anyone can view school media" ON storage.objects
  FOR SELECT USING (bucket_id = 'school-media');

CREATE POLICY "Authenticated users can upload school media" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'school-media' AND auth.uid() IS NOT NULL);

CREATE POLICY "Anyone can view admin photos" ON storage.objects
  FOR SELECT USING (bucket_id = 'school-admin-photos');

CREATE POLICY "Authenticated users can upload admin photos" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'school-admin-photos' AND auth.uid() IS NOT NULL);

-- Create function to calculate average rating
CREATE OR REPLACE FUNCTION public.get_school_average_rating(school_uuid UUID)
RETURNS NUMERIC
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(AVG(rating)::NUMERIC(2,1), 0)
  FROM public.school_ratings
  WHERE school_id = school_uuid
$$;

-- Create function to get school followers count
CREATE OR REPLACE FUNCTION public.get_school_followers_count(school_uuid UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)::INTEGER
  FROM public.school_followers
  WHERE school_id = school_uuid
$$;

-- Create trigger to update updated_at
CREATE TRIGGER update_schools_updated_at
  BEFORE UPDATE ON public.schools
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_school_ratings_updated_at
  BEFORE UPDATE ON public.school_ratings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_school_reviews_updated_at
  BEFORE UPDATE ON public.school_reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_school_updates_updated_at
  BEFORE UPDATE ON public.school_updates
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_school_academics_updated_at
  BEFORE UPDATE ON public.school_academics
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX idx_schools_category ON public.schools(category);
CREATE INDEX idx_schools_district ON public.schools(district);
CREATE INDEX idx_schools_curriculum ON public.schools(curriculum);
CREATE INDEX idx_schools_is_active ON public.schools(is_active);
CREATE INDEX idx_school_ratings_school_id ON public.school_ratings(school_id);
CREATE INDEX idx_school_followers_school_id ON public.school_followers(school_id);
CREATE INDEX idx_school_updates_school_id ON public.school_updates(school_id);