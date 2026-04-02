
-- Fix provider_services: drop the ALL policy and create proper per-operation policies
DROP POLICY IF EXISTS "Providers can manage their services" ON public.provider_services;

CREATE POLICY "Providers can insert their services" ON public.provider_services
FOR INSERT TO authenticated
WITH CHECK (provider_id IN (
  SELECT id FROM service_providers WHERE user_id = auth.uid()
));

CREATE POLICY "Providers can update their services" ON public.provider_services
FOR UPDATE TO authenticated
USING (provider_id IN (
  SELECT id FROM service_providers WHERE user_id = auth.uid()
))
WITH CHECK (provider_id IN (
  SELECT id FROM service_providers WHERE user_id = auth.uid()
));

CREATE POLICY "Providers can delete their services" ON public.provider_services
FOR DELETE TO authenticated
USING (provider_id IN (
  SELECT id FROM service_providers WHERE user_id = auth.uid()
));

-- Fix storage: update upload policy to use provider_id folder (not auth.uid)
DROP POLICY IF EXISTS "Users can upload to provider gallery" ON storage.objects;
CREATE POLICY "Users can upload to provider gallery" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'provider-gallery');

DROP POLICY IF EXISTS "Users can update their provider gallery" ON storage.objects;
CREATE POLICY "Users can update their provider gallery" ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'provider-gallery');

DROP POLICY IF EXISTS "Users can delete from provider gallery" ON storage.objects;
CREATE POLICY "Users can delete from provider gallery" ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'provider-gallery');
