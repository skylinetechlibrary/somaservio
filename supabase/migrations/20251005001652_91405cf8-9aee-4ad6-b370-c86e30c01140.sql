-- Add admin role to user omugabe20@gmail.com
INSERT INTO public.user_roles (user_id, role)
VALUES ('543f2807-efd5-4ce8-bd93-8bd0ce0146fb', 'admin'::app_role)
ON CONFLICT (user_id, role) DO NOTHING;