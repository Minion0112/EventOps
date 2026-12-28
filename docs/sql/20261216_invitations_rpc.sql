-- Invitation management support for EventOps organisations
-- Applied to Supabase project emhzgcgkadvljnbcrrge

-- Allow 'declined' alongside existing statuses
ALTER TABLE public.invitations
  DROP CONSTRAINT IF EXISTS invitations_status_check;

ALTER TABLE public.invitations
  ADD CONSTRAINT invitations_status_check
  CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text, 'revoked'::text, 'expired'::text]));

-- Prevent duplicate active pending invitations per email & organisation
CREATE UNIQUE INDEX IF NOT EXISTS idx_invitations_unique_pending_org_email
  ON public.invitations (organisation_id, invited_email)
  WHERE status = 'pending'::text AND event_id IS NULL;

-- 1. Owner invites a user by email address
CREATE OR REPLACE FUNCTION public.create_organisation_invitation(
  p_organisation_id uuid,
  p_email text
)
RETURNS public.invitations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_user_id uuid;
  v_caller_email text;
  v_email text;
  v_existing_member_id uuid;
  v_invitation public.invitations;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.has_org_role(p_organisation_id, ARRAY['owner'::text]) THEN
    RAISE EXCEPTION 'Only organisation owners can send invitations';
  END IF;

  v_email := lower(trim(COALESCE(p_email, '')));
  IF v_email = '' OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Please enter a valid email address';
  END IF;

  SELECT lower(trim(email))
    INTO v_caller_email
    FROM auth.users
   WHERE id = v_user_id;

  IF v_caller_email = v_email THEN
    RAISE EXCEPTION 'You cannot invite yourself to an organisation';
  END IF;

  -- Check if the target email already belongs to a member of this organisation
  SELECT om.id
    INTO v_existing_member_id
    FROM public.organisation_members om
    JOIN auth.users u ON u.id = om.user_id
   WHERE om.organisation_id = p_organisation_id
     AND lower(trim(u.email)) = v_email
   LIMIT 1;

  IF v_existing_member_id IS NOT NULL THEN
    RAISE EXCEPTION 'This user is already a member of the organisation';
  END IF;

  -- Mark any stale expired pending rows for this org/email so re-inviting works cleanly
  UPDATE public.invitations
     SET status = 'expired'
   WHERE organisation_id = p_organisation_id
     AND invited_email = v_email
     AND event_id IS NULL
     AND status = 'pending'
     AND expires_at <= now();

  IF EXISTS (
    SELECT 1
      FROM public.invitations
     WHERE organisation_id = p_organisation_id
       AND invited_email = v_email
       AND event_id IS NULL
       AND status = 'pending'
       AND expires_at > now()
  ) THEN
    RAISE EXCEPTION 'A pending invitation has already been sent to this email';
  END IF;

  INSERT INTO public.invitations (
    organisation_id,
    invited_email,
    invited_by,
    token_hash,
    status,
    expires_at
  )
  VALUES (
    p_organisation_id,
    v_email,
    v_user_id,
    encode(extensions.digest(extensions.gen_random_bytes(32), 'sha256'), 'hex'),
    'pending',
    now() + interval '7 days'
  )
  RETURNING * INTO v_invitation;

  RETURN v_invitation;
END;
$$;

-- 2. List incoming pending invitations for the signed-in user
CREATE OR REPLACE FUNCTION public.get_my_invitations()
RETURNS TABLE (
  id uuid,
  organisation_id uuid,
  organisation_name text,
  organisation_description text,
  invited_email text,
  invited_by uuid,
  invited_by_name text,
  invited_by_email text,
  status text,
  expires_at timestamptz,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_user_id uuid;
  v_email text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT lower(trim(u.email))
    INTO v_email
    FROM auth.users u
   WHERE u.id = v_user_id;

  IF v_email IS NULL OR v_email = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    i.id,
    i.organisation_id,
    o.name AS organisation_name,
    o.description AS organisation_description,
    i.invited_email,
    i.invited_by,
    COALESCE(NULLIF(trim(p.full_name), ''), p.email) AS invited_by_name,
    p.email AS invited_by_email,
    i.status,
    i.expires_at,
    i.created_at
  FROM public.invitations i
  JOIN public.organisations o ON o.id = i.organisation_id
  LEFT JOIN public.profiles p ON p.id = i.invited_by
  WHERE i.invited_email = v_email
    AND i.event_id IS NULL
    AND i.status = 'pending'
    AND i.expires_at > now()
  ORDER BY i.created_at DESC;
END;
$$;

-- 3. List sent invitations for an organisation (owner/admin only)
CREATE OR REPLACE FUNCTION public.get_organisation_invitations(
  p_organisation_id uuid
)
RETURNS TABLE (
  id uuid,
  organisation_id uuid,
  invited_email text,
  invited_by uuid,
  status text,
  expires_at timestamptz,
  accepted_at timestamptz,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.has_org_role(p_organisation_id, ARRAY['owner'::text, 'admin'::text]) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  RETURN QUERY
  SELECT
    i.id,
    i.organisation_id,
    i.invited_email,
    i.invited_by,
    CASE
      WHEN i.status = 'pending' AND i.expires_at <= now() THEN 'expired'::text
      ELSE i.status
    END AS status,
    i.expires_at,
    i.accepted_at,
    i.created_at
  FROM public.invitations i
  WHERE i.organisation_id = p_organisation_id
    AND i.event_id IS NULL
  ORDER BY i.created_at DESC;
END;
$$;

-- 4. Invitee accepts an invitation -> becomes a member of the organisation
CREATE OR REPLACE FUNCTION public.accept_invitation(
  p_invitation_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_user_id uuid;
  v_email text;
  v_inv public.invitations;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT lower(trim(u.email))
    INTO v_email
    FROM auth.users u
   WHERE u.id = v_user_id;

  SELECT *
    INTO v_inv
    FROM public.invitations
   WHERE id = p_invitation_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF v_inv.invited_email <> v_email THEN
    RAISE EXCEPTION 'This invitation belongs to a different email address';
  END IF;

  IF v_inv.status <> 'pending' THEN
    RAISE EXCEPTION 'This invitation is no longer pending';
  END IF;

  IF v_inv.expires_at <= now() THEN
    UPDATE public.invitations
       SET status = 'expired'
     WHERE id = v_inv.id;
    RAISE EXCEPTION 'This invitation has expired';
  END IF;

  INSERT INTO public.organisation_members (
    organisation_id,
    user_id,
    role
  )
  VALUES (
    v_inv.organisation_id,
    v_user_id,
    'member'
  )
  ON CONFLICT (organisation_id, user_id) DO NOTHING;

  UPDATE public.invitations
     SET status = 'accepted',
         accepted_at = now(),
         accepted_by = v_user_id
   WHERE id = v_inv.id;

  RETURN v_inv.organisation_id;
END;
$$;

-- 5. Invitee declines an invitation
CREATE OR REPLACE FUNCTION public.decline_invitation(
  p_invitation_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_user_id uuid;
  v_email text;
  v_updated integer;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT lower(trim(u.email))
    INTO v_email
    FROM auth.users u
   WHERE u.id = v_user_id;

  UPDATE public.invitations
     SET status = 'declined'
   WHERE id = p_invitation_id
     AND invited_email = v_email
     AND status = 'pending';

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF v_updated = 0 THEN
    RAISE EXCEPTION 'Pending invitation not found for your account';
  END IF;
END;
$$;

-- 6. Owner revokes a pending invitation
CREATE OR REPLACE FUNCTION public.revoke_invitation(
  p_invitation_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_user_id uuid;
  v_org_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT organisation_id
    INTO v_org_id
    FROM public.invitations
   WHERE id = p_invitation_id
     AND status = 'pending';

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Pending invitation not found';
  END IF;

  IF NOT public.has_org_role(v_org_id, ARRAY['owner'::text]) THEN
    RAISE EXCEPTION 'Only organisation owners can revoke invitations';
  END IF;

  UPDATE public.invitations
     SET status = 'revoked'
   WHERE id = p_invitation_id
     AND status = 'pending';
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_organisation_invitation(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_invitations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_organisation_invitations(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_invitation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_invitation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_invitation(uuid) TO authenticated;
