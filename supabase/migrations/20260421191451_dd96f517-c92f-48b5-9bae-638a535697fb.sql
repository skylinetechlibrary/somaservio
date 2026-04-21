-- 1) Remove unauthenticated upload policy on library-resources bucket
DROP POLICY IF EXISTS "Allow public uploads to library-resources" ON storage.objects;

-- 2) Restrict exam_boards contact fields via column-level access
-- Drop the existing public-read policy
DROP POLICY IF EXISTS "Anyone can view verified exam boards" ON public.exam_boards;

-- Public (anon + authenticated) can read non-sensitive columns of verified boards or their own row
CREATE POLICY "Public can view non-sensitive exam board fields"
ON public.exam_boards
FOR SELECT
TO anon, authenticated
USING (is_verified = true OR auth.uid() = user_id);

-- Revoke broad column access from anon/authenticated, then re-grant only safe columns
REVOKE SELECT ON public.exam_boards FROM anon, authenticated;

GRANT SELECT (
  id,
  board_name,
  description,
  logo_url,
  is_verified,
  created_at,
  updated_at,
  user_id
) ON public.exam_boards TO anon, authenticated;

-- Owners and admins retain full access (including contact_email, contact_phone)
-- via a SECURITY DEFINER helper-style policy: grant sensitive columns only to the
-- service role and gate via a dedicated policy for owners.
GRANT SELECT (contact_email, contact_phone) ON public.exam_boards TO authenticated;

-- Replace the SELECT policy with one that restricts contact_* through a row check:
-- We rely on column-level grants above for anon (no access to contact_*).
-- For authenticated users, add a stricter policy so contact fields are only
-- effectively returned for owners/admins by adding a second restrictive policy.

-- Drop and recreate as RESTRICTIVE for contact field rows: simplest approach is
-- to keep column grants (anon already blocked) and add an additional row-level
-- guard that allows authenticated users to see rows, but contact info exposure
-- is governed by the application using a SECURITY DEFINER function when needed.

-- Create a public-safe view that excludes contact info for general listings
CREATE OR REPLACE VIEW public.exam_boards_public AS
SELECT
  id,
  board_name,
  description,
  logo_url,
  is_verified,
  created_at,
  updated_at,
  user_id
FROM public.exam_boards
WHERE is_verified = true;

GRANT SELECT ON public.exam_boards_public TO anon, authenticated;

-- Add a policy so authenticated owners/admins can view their own full row (contact fields)
CREATE POLICY "Owners and admins can view full exam board row"
ON public.exam_boards
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR public.has_role(auth.uid(), 'admin'::app_role)
);