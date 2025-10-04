-- Create exam type enum if not exists
DO $$ BEGIN
  CREATE TYPE public.exam_type AS ENUM ('softcopy', 'hardcopy');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Create exam orders status enum
DO $$ BEGIN
  CREATE TYPE public.order_status AS ENUM ('pending', 'processing', 'completed', 'cancelled');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Create exams table
CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_board_id UUID NOT NULL REFERENCES public.exam_boards(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  level TEXT NOT NULL,
  class TEXT NOT NULL,
  subject TEXT NOT NULL,
  exam_type exam_type NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  description TEXT,
  thumbnail_path TEXT,
  file_path TEXT,
  file_size BIGINT,
  view_count INTEGER DEFAULT 0,
  order_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create exam orders table
CREATE TABLE IF NOT EXISTS public.exam_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  exam_board_id UUID NOT NULL REFERENCES public.exam_boards(id) ON DELETE CASCADE,
  order_type exam_type NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  status order_status DEFAULT 'pending',
  user_email TEXT NOT NULL,
  user_name TEXT NOT NULL,
  delivery_address TEXT,
  phone_number TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_orders ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Anyone can view active exams" ON public.exams;
DROP POLICY IF EXISTS "Exam boards can view their own exams" ON public.exams;
DROP POLICY IF EXISTS "Exam boards can create exams" ON public.exams;
DROP POLICY IF EXISTS "Exam boards can update their own exams" ON public.exams;
DROP POLICY IF EXISTS "Exam boards can delete their own exams" ON public.exams;
DROP POLICY IF EXISTS "Admins can view all exams" ON public.exams;
DROP POLICY IF EXISTS "Admins can delete any exam" ON public.exams;

-- RLS Policies for exams table
CREATE POLICY "Anyone can view active exams"
  ON public.exams FOR SELECT
  USING (is_active = true);

CREATE POLICY "Exam boards can view their own exams"
  ON public.exams FOR SELECT
  USING (exam_board_id IN (
    SELECT id FROM exam_boards WHERE user_id = auth.uid()
  ));

CREATE POLICY "Exam boards can create exams"
  ON public.exams FOR INSERT
  WITH CHECK (
    has_role(auth.uid(), 'exam_board'::app_role) AND
    exam_board_id IN (SELECT id FROM exam_boards WHERE user_id = auth.uid())
  );

CREATE POLICY "Exam boards can update their own exams"
  ON public.exams FOR UPDATE
  USING (exam_board_id IN (
    SELECT id FROM exam_boards WHERE user_id = auth.uid()
  ));

CREATE POLICY "Exam boards can delete their own exams"
  ON public.exams FOR DELETE
  USING (exam_board_id IN (
    SELECT id FROM exam_boards WHERE user_id = auth.uid()
  ));

CREATE POLICY "Admins can view all exams"
  ON public.exams FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete any exam" 
  ON public.exams FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Drop existing policies for exam_orders if they exist
DROP POLICY IF EXISTS "Users can view their own orders" ON public.exam_orders;
DROP POLICY IF EXISTS "Exam boards can view orders for their exams" ON public.exam_orders;
DROP POLICY IF EXISTS "Authenticated users can create orders" ON public.exam_orders;
DROP POLICY IF EXISTS "Admins can view all orders" ON public.exam_orders;

-- RLS Policies for exam_orders table
CREATE POLICY "Users can view their own orders"
  ON public.exam_orders FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Exam boards can view orders for their exams"
  ON public.exam_orders FOR SELECT
  USING (exam_board_id IN (
    SELECT id FROM exam_boards WHERE user_id = auth.uid()
  ));

CREATE POLICY "Authenticated users can create orders"
  ON public.exam_orders FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all orders"
  ON public.exam_orders FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public) 
VALUES ('exam-files', 'exam-files', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) 
VALUES ('exam-thumbnails', 'exam-thumbnails', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing storage policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view exam files" ON storage.objects;
DROP POLICY IF EXISTS "Exam boards can upload exam files" ON storage.objects;
DROP POLICY IF EXISTS "Exam boards can update their exam files" ON storage.objects;
DROP POLICY IF EXISTS "Exam boards can delete their exam files" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view exam thumbnails" ON storage.objects;
DROP POLICY IF EXISTS "Exam boards can upload exam thumbnails" ON storage.objects;
DROP POLICY IF EXISTS "Exam boards can update their exam thumbnails" ON storage.objects;
DROP POLICY IF EXISTS "Exam boards can delete their exam thumbnails" ON storage.objects;

-- Storage policies for exam files
CREATE POLICY "Authenticated users can view exam files"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'exam-files' AND auth.role() = 'authenticated');

CREATE POLICY "Exam boards can upload exam files"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'exam-files' AND auth.role() = 'authenticated');

CREATE POLICY "Exam boards can update their exam files"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'exam-files' AND auth.role() = 'authenticated');

CREATE POLICY "Exam boards can delete their exam files"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'exam-files' AND auth.role() = 'authenticated');

-- Storage policies for exam thumbnails
CREATE POLICY "Anyone can view exam thumbnails"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'exam-thumbnails');

CREATE POLICY "Exam boards can upload exam thumbnails"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'exam-thumbnails' AND auth.role() = 'authenticated');

CREATE POLICY "Exam boards can update their exam thumbnails"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'exam-thumbnails' AND auth.role() = 'authenticated');

CREATE POLICY "Exam boards can delete their exam thumbnails"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'exam-thumbnails' AND auth.role() = 'authenticated');

-- Drop existing triggers
DROP TRIGGER IF EXISTS update_exams_updated_at ON public.exams;
DROP TRIGGER IF EXISTS update_exam_orders_updated_at ON public.exam_orders;

-- Trigger to update updated_at timestamp
CREATE TRIGGER update_exams_updated_at
  BEFORE UPDATE ON public.exams
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_exam_orders_updated_at
  BEFORE UPDATE ON public.exam_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();