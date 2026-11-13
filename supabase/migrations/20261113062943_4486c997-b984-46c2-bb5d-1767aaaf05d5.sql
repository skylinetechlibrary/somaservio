-- Scope direct profile row reads to the owner and admins; others get whitelisted public fields via RPCs.
DROP POLICY IF EXISTS "Signed-in members view public profile details" ON public.profiles;

CREATE POLICY "Users view own profile" ON public.profiles
  FOR SELECT TO authenticated USING (id = auth.uid());

CREATE POLICY "Admins view all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Public display fields for a batch of members. Email is returned only to the
-- member, admins, or managers of a school the member teaches at, learns at or was invited to.
CREATE OR REPLACE FUNCTION public.get_profiles_by_ids(_ids uuid[])
RETURNS TABLE(
  id uuid, first_name text, last_name text, username text, avatar_url text,
  banner_url text, bio text, is_verified boolean, created_at timestamptz,
  title_at_workplace text, school_or_workplace text, qualification text,
  subject text, teaching_experience text, email text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.id, p.first_name, p.last_name,
         split_part(coalesce(p.email,''),'@',1),
         p.avatar_url, p.banner_url, p.bio, p.is_verified, p.created_at,
         p.title_at_workplace, p.school_or_workplace, p.qualification,
         p.subject, p.teaching_experience,
         CASE WHEN p.id = auth.uid()
               OR public.has_role(auth.uid(), 'admin'::app_role)
               OR EXISTS (SELECT 1 FROM public.school_teacher_employments e
                          WHERE e.user_id = p.id AND public.can_manage_school(e.school_id))
               OR EXISTS (SELECT 1 FROM public.school_teachers st
                          WHERE st.user_id = p.id AND public.can_manage_school(st.school_id))
               OR EXISTS (SELECT 1 FROM public.school_learners sl
                          WHERE (sl.user_id = p.id OR sl.auth_user_id = p.id)
                            AND public.can_manage_school(sl.school_id))
               OR EXISTS (SELECT 1 FROM public.organization_invitations i
                          WHERE i.org_type = 'school'
                            AND i.metadata->>'target_user_id' = p.id::text
                            AND public.can_manage_school(i.org_id))
              THEN p.email END
  FROM public.profiles p
  WHERE auth.uid() IS NOT NULL
    AND p.id = ANY ((coalesce(_ids, '{}'::uuid[]))[1:500]);
$$;

-- Name search for people pickers (share to a member).
CREATE OR REPLACE FUNCTION public.search_public_profiles(_q text, _limit integer DEFAULT 8)
RETURNS TABLE(id uuid, first_name text, last_name text, avatar_url text, is_verified boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.id, p.first_name, p.last_name, p.avatar_url, p.is_verified
  FROM public.profiles p
  WHERE auth.uid() IS NOT NULL
    AND length(trim(coalesce(_q,''))) >= 2
    AND (p.first_name ILIKE '%' || trim(_q) || '%' OR p.last_name ILIKE '%' || trim(_q) || '%')
  ORDER BY p.first_name NULLS LAST, p.id
  LIMIT greatest(1, least(coalesce(_limit, 8), 20));
$$;

-- Aggregated follower composition for a creator's own dashboard (counts only).
CREATE OR REPLACE FUNCTION public.get_follower_audience_breakdown(_user_id uuid)
RETURNS TABLE(dimension text, label text, value bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH f AS (
    SELECT p.account_type, p.education_level
    FROM public.followers fo
    JOIN public.profiles p ON p.id = fo.follower_id
    WHERE fo.following_id = _user_id
      AND (_user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
  )
  SELECT 'account_type', coalesce(account_type, 'other'), count(*) FROM f GROUP BY 2
  UNION ALL
  SELECT 'education_level', coalesce(education_level, 'Unspecified'), count(*) FROM f GROUP BY 2;
$$;

REVOKE ALL ON FUNCTION public.get_profiles_by_ids(uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.search_public_profiles(text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_follower_audience_breakdown(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_profiles_by_ids(uuid[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.search_public_profiles(text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_follower_audience_breakdown(uuid) TO authenticated, service_role;