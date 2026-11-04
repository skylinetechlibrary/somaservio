CREATE OR REPLACE FUNCTION public.get_public_profile(_user_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT jsonb_build_object('id',p.id,'first_name',p.first_name,'last_name',p.last_name,'username',split_part(coalesce(p.email,''),'@',1),'avatar_url',p.avatar_url,'banner_url',p.banner_url,'bio',p.bio,'is_verified',p.is_verified,'created_at',p.created_at,'title_at_workplace',p.title_at_workplace,'school_or_workplace',p.school_or_workplace,'youtube',p.youtube,'tiktok',p.tiktok,'facebook',p.facebook,'whatsapp',p.whatsapp,'linkedin',p.linkedin,'instagram',p.instagram,'twitter',p.twitter)
 FROM public.profiles p WHERE p.id = _user_id
$$;
REVOKE ALL ON FUNCTION public.get_public_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile(uuid) TO anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.get_profile_connections(_user_id uuid, _direction text, _search text DEFAULT '', _offset integer DEFAULT 0, _limit integer DEFAULT 30)
RETURNS TABLE(id uuid, first_name text, last_name text, username text, avatar_url text, is_verified boolean, is_following boolean, total_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF _direction NOT IN ('followers','following') OR _direction IS NULL THEN RAISE EXCEPTION 'Invalid connection direction' USING ERRCODE='22023'; END IF;
 RETURN QUERY
 SELECT p.id,p.first_name,p.last_name,split_part(coalesce(p.email,''),'@',1),p.avatar_url,p.is_verified,
 EXISTS(SELECT 1 FROM public.followers mine WHERE mine.follower_id=auth.uid() AND mine.following_id=p.id),count(*) OVER()
 FROM public.followers f JOIN public.profiles p ON p.id = CASE WHEN _direction='followers' THEN f.follower_id ELSE f.following_id END
 WHERE CASE WHEN _direction='followers' THEN f.following_id ELSE f.follower_id END = _user_id
 AND (coalesce(trim(_search),'')='' OR strpos(lower(concat_ws(' ',p.first_name,p.last_name,split_part(coalesce(p.email,''),'@',1))),lower(trim(_search)))>0)
 ORDER BY f.created_at DESC,p.id
 LIMIT greatest(1,least(coalesce(_limit,30),100)) OFFSET greatest(coalesce(_offset,0),0);
END $$;
REVOKE ALL ON FUNCTION public.get_profile_connections(uuid,text,text,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_profile_connections(uuid,text,text,integer,integer) TO anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.set_profile_follow(_target_id uuid, _following boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _actor uuid := auth.uid();
BEGIN
 IF _actor IS NULL THEN RAISE EXCEPTION 'Login required' USING ERRCODE='42501'; END IF;
 IF _target_id IS NULL OR _target_id=_actor THEN RAISE EXCEPTION 'Cannot follow yourself' USING ERRCODE='22023'; END IF;
 IF _following IS NULL THEN RAISE EXCEPTION 'Follow state required' USING ERRCODE='22023'; END IF;
 IF _following THEN
 INSERT INTO public.followers(follower_id,following_id) VALUES (_actor,_target_id) ON CONFLICT (follower_id,following_id) DO NOTHING;
 ELSE
 DELETE FROM public.followers WHERE follower_id=_actor AND following_id=_target_id;
 END IF;
 RETURN _following;
END $$;
REVOKE ALL ON FUNCTION public.set_profile_follow(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_profile_follow(uuid,boolean) TO authenticated, service_role;
CREATE INDEX IF NOT EXISTS followers_following_created_idx ON public.followers(following_id,created_at DESC);
GRANT EXECUTE ON FUNCTION public.get_follow_counts(uuid) TO anon, authenticated;