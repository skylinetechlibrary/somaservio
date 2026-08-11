-- Allow a not-yet-registered invitee to reject an invitation without signing in.
CREATE OR REPLACE FUNCTION public.decline_invitation_by_token(_token text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  inv public.organization_invitations%ROWTYPE;
BEGIN
  SELECT * INTO inv FROM public.organization_invitations WHERE token = _token;
  IF inv.id IS NULL THEN RAISE EXCEPTION 'Invitation not found'; END IF;

  IF inv.expires_at < now() THEN
    UPDATE public.organization_invitations
       SET status = 'expired', updated_at = now()
     WHERE id = inv.id AND status = 'pending';
    RETURN 'expired';
  END IF;

  IF inv.status <> 'pending' THEN
    RETURN inv.status;
  END IF;

  UPDATE public.organization_invitations
     SET status = 'declined', updated_at = now()
   WHERE id = inv.id;

  RETURN 'declined';
END;
$$;

REVOKE ALL ON FUNCTION public.decline_invitation_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.decline_invitation_by_token(text) TO anon, authenticated;

-- Identity may only be applied from a still-usable (pending) invitation.
CREATE OR REPLACE FUNCTION public.apply_invitation_identity(_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  inv public.organization_invitations%ROWTYPE;
  v_uid uuid := auth.uid();
  v_level text;
  v_role text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'You must be signed in'; END IF;
  SELECT * INTO inv FROM public.organization_invitations WHERE token = _token;
  IF inv.id IS NULL THEN RAISE EXCEPTION 'Invitation not found'; END IF;
  IF inv.expires_at < now() THEN RAISE EXCEPTION 'This invitation has expired or has already been used. Please request a new invitation.'; END IF;
  IF inv.status <> 'pending' THEN RAISE EXCEPTION 'This invitation has expired or has already been used. Please request a new invitation.'; END IF;

  v_role := CASE WHEN inv.role = 'learner' THEN 'learner' ELSE 'teacher' END;

  SELECT COALESCE(p.education_level, s.education_level) INTO v_level
    FROM public.schools s
    LEFT JOIN public.profiles p ON p.id = inv.invited_by
   WHERE s.id = inv.org_id;

  PERFORM set_config('app.invite_apply', 'on', true);
  UPDATE public.profiles
     SET education_level = COALESCE(education_level, v_level),
         account_type = CASE WHEN account_type IS NULL OR account_type IN ('other','') THEN v_role ELSE account_type END,
         updated_at = now()
   WHERE id = v_uid;
  PERFORM set_config('app.invite_apply', 'off', true);

  RETURN jsonb_build_object('account_type', v_role, 'education_level', v_level);
END;
$$;