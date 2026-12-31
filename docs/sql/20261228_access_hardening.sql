-- EventOps: access rule fixes needed before Teams and roles.
-- Safe to run more than once. All or nothing: any error undoes everything.
-- The last statement prints a pass/fail row for each fix.

BEGIN;

-- 1. Stop admins turning another account into an owner.
--
-- An admin could set organisations.created_by to any account, which could then
-- insert itself as owner. Organisations are only created through
-- create_organisation(), so the direct insert policies are not needed.

DROP POLICY IF EXISTS "Creators can add themselves as initial owner"
  ON public.organisation_members;

DROP POLICY IF EXISTS "Users can create organisations"
  ON public.organisations;

REVOKE UPDATE ON public.organisations FROM anon, authenticated;
GRANT UPDATE (name, description) ON public.organisations TO authenticated;

-- 2. Let people see the profiles (name, photo, email) of others in their
--    organisations. SECURITY DEFINER avoids recursive policy checks.

CREATE OR REPLACE FUNCTION public.shares_organisation(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.organisation_members mine
      JOIN public.organisation_members theirs
        ON theirs.organisation_id = mine.organisation_id
     WHERE mine.user_id = (SELECT auth.uid())
       AND theirs.user_id = p_user_id
  );
$$;

REVOKE EXECUTE ON FUNCTION public.shares_organisation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shares_organisation(uuid) TO authenticated;

DROP POLICY IF EXISTS "Members can view teammate profiles" ON public.profiles;
CREATE POLICY "Members can view teammate profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.shares_organisation(id));

-- 3. Stop people changing the email shown on their profile and invitations.
--    Profiles are created by the handle_new_user() trigger, not by the app.

DROP POLICY IF EXISTS "Users can create their own profile" ON public.profiles;

REVOKE UPDATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (full_name, avatar_url, updated_at)
  ON public.profiles TO authenticated;

-- Correct any profile whose email no longer matches the real account.
UPDATE public.profiles p
   SET email = u.email
  FROM auth.users u
 WHERE u.id = p.id
   AND p.email IS DISTINCT FROM u.email;

-- 4. Refuse invitations for accounts with no email. Comparing with NULL is
--    never true, so the old check let such accounts through.

CREATE OR REPLACE FUNCTION public.accept_invitation(p_invitation_id uuid)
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

  IF v_inv.invited_email IS DISTINCT FROM v_email THEN
    RAISE EXCEPTION 'This invitation belongs to a different email address';
  END IF;

  IF v_inv.status <> 'pending' THEN
    RAISE EXCEPTION 'This invitation is no longer pending';
  END IF;

  IF v_inv.expires_at <= now() THEN
    RAISE EXCEPTION 'This invitation has expired';
  END IF;

  INSERT INTO public.organisation_members (organisation_id, user_id, role)
  VALUES (v_inv.organisation_id, v_user_id, 'member')
  ON CONFLICT (organisation_id, user_id) DO NOTHING;

  UPDATE public.invitations
     SET status = 'accepted',
         accepted_at = now(),
         accepted_by = v_user_id
   WHERE id = v_inv.id;

  RETURN v_inv.organisation_id;
END;
$$;

-- 5. Keep updated_at correct on every edit.

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_updated_at ON public.events;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at ON public.organisations;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.organisations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at ON public.profiles;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at ON public.voice_channels;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.voice_channels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMIT;

-- Check: every row should say PASS.
SELECT fix, CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result
FROM (VALUES
  ('1. Ownership is protected',
    NOT has_column_privilege('authenticated', 'public.organisations', 'created_by', 'UPDATE')
    AND has_column_privilege('authenticated', 'public.organisations', 'name', 'UPDATE')
    AND NOT EXISTS (
      SELECT 1 FROM pg_policies
       WHERE schemaname = 'public'
         AND tablename IN ('organisations', 'organisation_members')
         AND cmd = 'INSERT')),
  ('2. Teammate profiles are visible',
    EXISTS (
      SELECT 1 FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'profiles'
         AND policyname = 'Members can view teammate profiles')),
  ('3. Profile email is locked',
    NOT has_column_privilege('authenticated', 'public.profiles', 'email', 'UPDATE')
    AND has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE')),
  ('4. Invitations need a matching email',
    pg_get_functiondef('public.accept_invitation(uuid)'::regprocedure)
      LIKE '%IS DISTINCT FROM v_email%'),
  ('5. Last updated is automatic',
    (SELECT count(*) = 4 FROM pg_trigger WHERE tgname = 'set_updated_at'))
) AS checks (fix, ok)
ORDER BY fix;
