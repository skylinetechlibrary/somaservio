-- 1. Create provider_followers table for follow system
CREATE TABLE IF NOT EXISTS public.provider_followers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(provider_id, user_id)
);

-- Enable RLS
ALTER TABLE public.provider_followers ENABLE ROW LEVEL SECURITY;

-- RLS policies for provider_followers
CREATE POLICY "Anyone can view follower counts" 
  ON public.provider_followers FOR SELECT 
  USING (true);

CREATE POLICY "Users can follow providers" 
  ON public.provider_followers FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unfollow providers" 
  ON public.provider_followers FOR DELETE 
  USING (auth.uid() = user_id);

-- 2. Add followers_count to service_providers
ALTER TABLE public.service_providers 
ADD COLUMN IF NOT EXISTS followers_count INTEGER DEFAULT 0;

-- 3. Enhance provider_services table for product/service posts
ALTER TABLE public.provider_services 
ADD COLUMN IF NOT EXISTS post_type TEXT DEFAULT 'service' CHECK (post_type IN ('product', 'service')),
ADD COLUMN IF NOT EXISTS availability TEXT DEFAULT 'available' CHECK (availability IN ('available', 'out_of_stock', 'on_request')),
ADD COLUMN IF NOT EXISTS delivery_option TEXT DEFAULT 'on_site' CHECK (delivery_option IN ('delivery', 'on_site', 'both')),
ADD COLUMN IF NOT EXISTS view_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT now();

-- 4. Create function to get provider follower count
CREATE OR REPLACE FUNCTION public.get_provider_followers_count(provider_uuid UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(COUNT(*)::integer, 0)
  FROM public.provider_followers
  WHERE provider_id = provider_uuid;
$$;

-- 5. Create function to check if user follows a provider
CREATE OR REPLACE FUNCTION public.is_following_provider(provider_uuid UUID, user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.provider_followers
    WHERE provider_id = provider_uuid AND user_id = user_uuid
  );
$$;

-- 6. Create trigger to update followers_count on service_providers
CREATE OR REPLACE FUNCTION public.update_provider_followers_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.service_providers 
    SET followers_count = followers_count + 1 
    WHERE id = NEW.provider_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.service_providers 
    SET followers_count = GREATEST(followers_count - 1, 0)
    WHERE id = OLD.provider_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_update_followers_count ON public.provider_followers;
CREATE TRIGGER trigger_update_followers_count
  AFTER INSERT OR DELETE ON public.provider_followers
  FOR EACH ROW
  EXECUTE FUNCTION public.update_provider_followers_count();

-- 7. Create function to notify followers when provider posts new product/service
CREATE OR REPLACE FUNCTION public.notify_provider_followers()
RETURNS TRIGGER AS $$
DECLARE
  provider_name TEXT;
  follower_record RECORD;
BEGIN
  -- Get provider name
  SELECT business_name INTO provider_name 
  FROM public.service_providers 
  WHERE id = NEW.provider_id;
  
  -- Notify all followers
  FOR follower_record IN 
    SELECT user_id FROM public.provider_followers WHERE provider_id = NEW.provider_id
  LOOP
    INSERT INTO public.notifications (
      user_id, 
      type, 
      message, 
      related_id, 
      related_type
    ) VALUES (
      follower_record.user_id,
      'provider_post',
      provider_name || ' posted a new ' || NEW.post_type || ': ' || NEW.name,
      NEW.id,
      'provider_service'
    );
  END LOOP;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_notify_followers_on_new_post ON public.provider_services;
CREATE TRIGGER trigger_notify_followers_on_new_post
  AFTER INSERT ON public.provider_services
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_provider_followers();

-- 8. Create function to notify provider when someone follows
CREATE OR REPLACE FUNCTION public.notify_provider_on_follow()
RETURNS TRIGGER AS $$
DECLARE
  provider_user_id UUID;
  follower_name TEXT;
BEGIN
  -- Get provider owner
  SELECT user_id INTO provider_user_id 
  FROM public.service_providers 
  WHERE id = NEW.provider_id;
  
  -- Get follower name
  SELECT CONCAT(first_name, ' ', last_name) INTO follower_name
  FROM public.profiles 
  WHERE id = NEW.user_id;
  
  -- Notify provider
  INSERT INTO public.notifications (
    user_id, 
    type, 
    message, 
    related_id, 
    related_type
  ) VALUES (
    provider_user_id,
    'new_follower',
    follower_name || ' started following your business',
    NEW.provider_id,
    'provider'
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_notify_on_follow ON public.provider_followers;
CREATE TRIGGER trigger_notify_on_follow
  AFTER INSERT ON public.provider_followers
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_provider_on_follow();