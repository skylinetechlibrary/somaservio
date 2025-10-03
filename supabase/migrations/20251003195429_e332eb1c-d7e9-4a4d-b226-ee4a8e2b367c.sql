-- Create app_role enum with exam_board role
CREATE TYPE public.app_role AS ENUM ('user', 'exam_board', 'admin');

-- Create user_roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check user roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- RLS policies for user_roles
CREATE POLICY "Users can view their own roles"
  ON public.user_roles
  FOR SELECT
  USING (auth.uid() = user_id);

-- Create exam_boards table
CREATE TABLE public.exam_boards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  board_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT,
  description TEXT,
  logo_url TEXT,
  is_verified BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on exam_boards
ALTER TABLE public.exam_boards ENABLE ROW LEVEL SECURITY;

-- RLS policies for exam_boards
CREATE POLICY "Anyone can view verified exam boards"
  ON public.exam_boards
  FOR SELECT
  USING (is_verified = true OR auth.uid() = user_id);

CREATE POLICY "Exam boards can create their own profile"
  ON public.exam_boards
  FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'exam_board'));

CREATE POLICY "Exam boards can update their own profile"
  ON public.exam_boards
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Create storage bucket for exam board logos
INSERT INTO storage.buckets (id, name, public)
VALUES ('exam-board-logos', 'exam-board-logos', true);

-- Storage policies for exam board logos
CREATE POLICY "Anyone can view exam board logos"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'exam-board-logos');

CREATE POLICY "Exam boards can upload their own logo"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'exam-board-logos' 
    AND auth.uid()::text = (storage.foldername(name))[1]
    AND public.has_role(auth.uid(), 'exam_board')
  );

CREATE POLICY "Exam boards can update their own logo"
  ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'exam-board-logos' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Trigger to update updated_at
CREATE TRIGGER update_exam_boards_updated_at
  BEFORE UPDATE ON public.exam_boards
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Function to automatically assign 'user' role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert profile
  INSERT INTO public.profiles (id, first_name, last_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', '')
  );
  
  -- Assign default 'user' role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');
  
  RETURN NEW;
END;
$$;