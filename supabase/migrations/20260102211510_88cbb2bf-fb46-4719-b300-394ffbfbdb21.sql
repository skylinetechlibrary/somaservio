
-- Service provider categories table
CREATE TABLE public.service_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  icon TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Service subcategories table
CREATE TABLE public.service_subcategories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  category_id UUID NOT NULL REFERENCES public.service_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(category_id, slug)
);

-- Service providers table
CREATE TABLE public.service_providers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  category_id UUID NOT NULL REFERENCES public.service_categories(id),
  subcategory_id UUID REFERENCES public.service_subcategories(id),
  business_name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  logo_url TEXT,
  cover_image_url TEXT,
  district TEXT NOT NULL,
  address TEXT,
  location_lat NUMERIC,
  location_lng NUMERIC,
  phone TEXT,
  email TEXT,
  whatsapp TEXT,
  website TEXT,
  years_experience INTEGER DEFAULT 0,
  working_hours TEXT,
  serves_primary BOOLEAN DEFAULT true,
  serves_secondary BOOLEAN DEFAULT true,
  is_verified BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT false,
  status TEXT DEFAULT 'pending',
  admin_notes TEXT,
  view_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Services/Products offered by providers
CREATE TABLE public.provider_services (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC,
  price_type TEXT DEFAULT 'fixed',
  images TEXT[],
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Provider gallery
CREATE TABLE public.provider_gallery (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL DEFAULT 'image',
  url TEXT NOT NULL,
  title TEXT,
  description TEXT,
  event_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Schools served by providers
CREATE TABLE public.provider_schools_served (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  school_name TEXT NOT NULL,
  testimonial TEXT,
  year_started INTEGER,
  is_verified BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Provider ratings
CREATE TABLE public.provider_ratings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(provider_id, user_id)
);

-- Provider reviews
CREATE TABLE public.provider_reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  content TEXT NOT NULL,
  is_school_verified BOOLEAN DEFAULT false,
  is_approved BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Saved/bookmarked providers
CREATE TABLE public.saved_providers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(provider_id, user_id)
);

-- Quote requests
CREATE TABLE public.provider_quote_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  service_id UUID REFERENCES public.provider_services(id),
  user_id UUID NOT NULL,
  school_name TEXT,
  message TEXT NOT NULL,
  contact_phone TEXT,
  contact_email TEXT,
  status TEXT DEFAULT 'pending',
  provider_response TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Provider reports
CREATE TABLE public.provider_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  reason TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_gallery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_schools_served ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_quote_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_reports ENABLE ROW LEVEL SECURITY;

-- RLS Policies for service_categories (public read)
CREATE POLICY "Anyone can view categories" ON public.service_categories FOR SELECT USING (true);

-- RLS Policies for service_subcategories (public read)
CREATE POLICY "Anyone can view subcategories" ON public.service_subcategories FOR SELECT USING (true);

-- RLS Policies for service_providers
CREATE POLICY "Anyone can view active providers" ON public.service_providers FOR SELECT USING (is_active = true AND status = 'approved');
CREATE POLICY "Users can view their own providers" ON public.service_providers FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all providers" ON public.service_providers FOR SELECT USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can create providers" ON public.service_providers FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own providers" ON public.service_providers FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins can update any provider" ON public.service_providers FOR UPDATE USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can delete their own providers" ON public.service_providers FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for provider_services
CREATE POLICY "Anyone can view services of active providers" ON public.provider_services FOR SELECT USING (
  provider_id IN (SELECT id FROM public.service_providers WHERE is_active = true AND status = 'approved')
);
CREATE POLICY "Providers can manage their services" ON public.provider_services FOR ALL USING (
  provider_id IN (SELECT id FROM public.service_providers WHERE user_id = auth.uid())
);

-- RLS Policies for provider_gallery
CREATE POLICY "Anyone can view gallery of active providers" ON public.provider_gallery FOR SELECT USING (
  provider_id IN (SELECT id FROM public.service_providers WHERE is_active = true AND status = 'approved')
);
CREATE POLICY "Providers can manage their gallery" ON public.provider_gallery FOR ALL USING (
  provider_id IN (SELECT id FROM public.service_providers WHERE user_id = auth.uid())
);

-- RLS Policies for provider_schools_served
CREATE POLICY "Anyone can view schools served" ON public.provider_schools_served FOR SELECT USING (
  provider_id IN (SELECT id FROM public.service_providers WHERE is_active = true AND status = 'approved')
);
CREATE POLICY "Providers can manage their schools served" ON public.provider_schools_served FOR ALL USING (
  provider_id IN (SELECT id FROM public.service_providers WHERE user_id = auth.uid())
);

-- RLS Policies for provider_ratings
CREATE POLICY "Anyone can view ratings" ON public.provider_ratings FOR SELECT USING (true);
CREATE POLICY "Users can rate providers" ON public.provider_ratings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own ratings" ON public.provider_ratings FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own ratings" ON public.provider_ratings FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for provider_reviews
CREATE POLICY "Anyone can view approved reviews" ON public.provider_reviews FOR SELECT USING (is_approved = true);
CREATE POLICY "Users can create reviews" ON public.provider_reviews FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own reviews" ON public.provider_reviews FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own reviews" ON public.provider_reviews FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for saved_providers
CREATE POLICY "Users can view their saved providers" ON public.saved_providers FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can save providers" ON public.saved_providers FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can unsave providers" ON public.saved_providers FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for provider_quote_requests
CREATE POLICY "Users can view their quote requests" ON public.provider_quote_requests FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Providers can view quote requests for their services" ON public.provider_quote_requests FOR SELECT USING (
  provider_id IN (SELECT id FROM public.service_providers WHERE user_id = auth.uid())
);
CREATE POLICY "Users can create quote requests" ON public.provider_quote_requests FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Providers can update quote requests" ON public.provider_quote_requests FOR UPDATE USING (
  provider_id IN (SELECT id FROM public.service_providers WHERE user_id = auth.uid())
);

-- RLS Policies for provider_reports
CREATE POLICY "Users can create reports" ON public.provider_reports FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can view all reports" ON public.provider_reports FOR SELECT USING (has_role(auth.uid(), 'admin'));

-- Insert default categories and subcategories
INSERT INTO public.service_categories (name, slug, icon) VALUES
('Academic & Learning', 'academic-learning', 'BookOpen'),
('School Essentials', 'school-essentials', 'Package'),
('Infrastructure & Development', 'infrastructure-development', 'Building'),
('Events & Activities', 'events-activities', 'Calendar'),
('Trips, Tours & Leisure', 'trips-tours-leisure', 'Compass');

-- Insert subcategories
INSERT INTO public.service_subcategories (category_id, name, slug)
SELECT c.id, s.name, s.slug
FROM public.service_categories c
CROSS JOIN (
  SELECT 'academic-learning' as cat, 'Bookshops' as name, 'bookshops' as slug UNION ALL
  SELECT 'academic-learning', 'Libraries', 'libraries' UNION ALL
  SELECT 'academic-learning', 'Printing & Publishing', 'printing-publishing' UNION ALL
  SELECT 'academic-learning', 'Stationery & Scholastic Materials', 'stationery-materials' UNION ALL
  SELECT 'academic-learning', 'Educational Toys', 'educational-toys' UNION ALL
  SELECT 'academic-learning', 'Laboratories & Science Chemicals', 'laboratories-chemicals' UNION ALL
  SELECT 'academic-learning', 'ICT / e-Learning Services', 'ict-elearning' UNION ALL
  SELECT 'academic-learning', 'Trainers & Academic Consultants', 'trainers-consultants' UNION ALL
  SELECT 'school-essentials', 'Tailoring & Uniforms', 'tailoring-uniforms' UNION ALL
  SELECT 'school-essentials', 'Foodstuff & Catering', 'foodstuff-catering' UNION ALL
  SELECT 'school-essentials', 'School Vans & Transport', 'school-transport' UNION ALL
  SELECT 'school-essentials', 'Furniture & Classroom Equipment', 'furniture-equipment' UNION ALL
  SELECT 'school-essentials', 'Electronics & Smart Boards', 'electronics-smartboards' UNION ALL
  SELECT 'infrastructure-development', 'Construction Companies', 'construction' UNION ALL
  SELECT 'infrastructure-development', 'Renovation & Maintenance', 'renovation-maintenance' UNION ALL
  SELECT 'infrastructure-development', 'Electrical Services', 'electrical-services' UNION ALL
  SELECT 'infrastructure-development', 'Water & Sanitation', 'water-sanitation' UNION ALL
  SELECT 'infrastructure-development', 'Internet Providers', 'internet-providers' UNION ALL
  SELECT 'events-activities', 'Event Management', 'event-management' UNION ALL
  SELECT 'events-activities', 'Band & Music Groups', 'band-music' UNION ALL
  SELECT 'events-activities', 'Talent & Drama Groups', 'talent-drama' UNION ALL
  SELECT 'events-activities', 'Graduation Services', 'graduation-services' UNION ALL
  SELECT 'events-activities', 'Seminars & Conferences', 'seminars-conferences' UNION ALL
  SELECT 'trips-tours-leisure', 'Tour & Travel Agencies', 'tour-travel' UNION ALL
  SELECT 'trips-tours-leisure', 'Swimming Pools', 'swimming-pools' UNION ALL
  SELECT 'trips-tours-leisure', 'Beaches', 'beaches' UNION ALL
  SELECT 'trips-tours-leisure', 'Outdoor Party Places', 'outdoor-party' UNION ALL
  SELECT 'trips-tours-leisure', 'Educational Field Trip Sites', 'field-trip-sites'
) s
WHERE c.slug = s.cat;

-- Function to get provider average rating
CREATE OR REPLACE FUNCTION public.get_provider_average_rating(provider_uuid uuid)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(AVG(rating)::NUMERIC(2,1), 0)
  FROM public.provider_ratings
  WHERE provider_id = provider_uuid
$$;

-- Create storage bucket for provider media
INSERT INTO storage.buckets (id, name, public) VALUES ('provider-logos', 'provider-logos', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('provider-gallery', 'provider-gallery', true);

-- Storage policies for provider-logos bucket
CREATE POLICY "Anyone can view provider logos" ON storage.objects FOR SELECT USING (bucket_id = 'provider-logos');
CREATE POLICY "Users can upload provider logos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'provider-logos' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can update their provider logos" ON storage.objects FOR UPDATE USING (bucket_id = 'provider-logos' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can delete their provider logos" ON storage.objects FOR DELETE USING (bucket_id = 'provider-logos' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Storage policies for provider-gallery bucket
CREATE POLICY "Anyone can view provider gallery" ON storage.objects FOR SELECT USING (bucket_id = 'provider-gallery');
CREATE POLICY "Users can upload to provider gallery" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'provider-gallery' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can update their provider gallery" ON storage.objects FOR UPDATE USING (bucket_id = 'provider-gallery' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can delete from provider gallery" ON storage.objects FOR DELETE USING (bucket_id = 'provider-gallery' AND auth.uid()::text = (storage.foldername(name))[1]);
