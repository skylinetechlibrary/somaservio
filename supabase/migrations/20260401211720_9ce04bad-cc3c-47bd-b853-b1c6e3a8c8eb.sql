
ALTER TABLE public.provider_services
ADD COLUMN IF NOT EXISTS target_audience text,
ADD COLUMN IF NOT EXISTS category_label text,
ADD COLUMN IF NOT EXISTS location_coverage text,
ADD COLUMN IF NOT EXISTS stock_quantity integer,
ADD COLUMN IF NOT EXISTS pricing_label text;
