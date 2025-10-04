-- Add RLS policies for admin user management
CREATE POLICY "Admins can insert user roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update user roles"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete user roles"
ON public.user_roles
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

-- Update resources policies to allow admin deletion
CREATE POLICY "Admins can view all resources for management"
ON public.resources
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'));

-- Update videos policies for admin deletion
CREATE POLICY "Admins can delete any video"
ON public.videos
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

-- Update jobs policies for admin deletion
CREATE POLICY "Admins can delete any job"
ON public.jobs
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'));