-- Platform Communications: admin-controlled banner messages
CREATE TYPE public.communication_type AS ENUM ('announcement', 'advert', 'alert');
CREATE TYPE public.communication_priority AS ENUM ('high', 'normal', 'low');

CREATE TABLE public.platform_communications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message TEXT NOT NULL,
  link_url TEXT,
  type public.communication_type NOT NULL DEFAULT 'announcement',
  priority public.communication_priority NOT NULL DEFAULT 'normal',
  is_active BOOLEAN NOT NULL DEFAULT true,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_platform_comms_active ON public.platform_communications(is_active, priority, created_at DESC);

ALTER TABLE public.platform_communications ENABLE ROW LEVEL SECURITY;

-- Anyone (including anon) can read active communications within window
CREATE POLICY "Active communications are readable by everyone"
ON public.platform_communications
FOR SELECT
USING (
  is_active = true
  AND (starts_at IS NULL OR starts_at <= now())
  AND (ends_at IS NULL OR ends_at >= now())
);

-- Admins can do everything (uses existing has_role / app_role)
CREATE POLICY "Admins can view all communications"
ON public.platform_communications
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert communications"
ON public.platform_communications
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update communications"
ON public.platform_communications
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete communications"
ON public.platform_communications
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_platform_communications_updated_at
BEFORE UPDATE ON public.platform_communications
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Realtime
ALTER TABLE public.platform_communications REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.platform_communications;