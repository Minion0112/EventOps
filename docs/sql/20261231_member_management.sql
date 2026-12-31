-- EventOps: change member roles, remove members and leave an organisation.
-- Run after 20261228_access_hardening.sql. Safe to run more than once.
-- All or nothing. The last statement prints a pass/fail row for each part.
--
-- Rules:
--   * Owners can change anyone's role and remove anyone.
--   * Admins can remove plain members only.
--   * Anyone can leave.
--   * An organisation always keeps at least one owner.
--
-- Members can only be changed through these functions: organisation_members has
-- no insert, update or delete policies.

BEGIN;

-- Both functions lock the organisation row first, so two owners acting at the
-- same moment cannot leave it with no owner.

CREATE OR REPLACE FUNCTION public.set_member_role(
  p_organisation_id uuid,
  p_user_id uuid,
  p_role text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_current_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_role IS NULL OR p_role NOT IN ('owner', 'admin', 'member') THEN
    RAISE EXCEPTION 'Choose a valid role.';
  END IF;

  PERFORM 1 FROM public.organisations
    WHERE id = p_organisation_id FOR UPDATE;

  IF NOT public.has_org_role(p_organisation_id, ARRAY['owner'::text]) THEN
    RAISE EXCEPTION 'Only organisation owners can change roles.'
      USING ERRCODE = '42501';
  END IF;

  SELECT role INTO v_current_role
    FROM public.organisation_members
   WHERE organisation_id = p_organisation_id
     AND user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This person is no longer a member of the organisation.';
  END IF;

  IF v_current_role = 'owner' AND p_role <> 'owner' AND NOT EXISTS (
    SELECT 1 FROM public.organisation_members
     WHERE organisation_id = p_organisation_id
       AND role = 'owner'
       AND user_id <> p_user_id
  ) THEN
    RAISE EXCEPTION 'An organisation needs at least one owner. Make someone else an owner first.';
  END IF;

  UPDATE public.organisation_members
     SET role = p_role
   WHERE organisation_id = p_organisation_id
     AND user_id = p_user_id;
END;
$$;

-- Removes someone else, or yourself when p_user_id is your own ID (leaving).
CREATE OR REPLACE FUNCTION public.remove_member(
  p_organisation_id uuid,
  p_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_target_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  PERFORM 1 FROM public.organisations
    WHERE id = p_organisation_id FOR UPDATE;

  IF NOT public.is_org_member(p_organisation_id) THEN
    RAISE EXCEPTION 'You are not a member of this organisation.'
      USING ERRCODE = '42501';
  END IF;

  SELECT role INTO v_target_role
    FROM public.organisation_members
   WHERE organisation_id = p_organisation_id
     AND user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This person is no longer a member of the organisation.';
  END IF;

  IF p_user_id <> auth.uid()
    AND NOT public.has_org_role(p_organisation_id, ARRAY['owner'::text])
    AND NOT (
      v_target_role = 'member'
      AND public.has_org_role(p_organisation_id, ARRAY['admin'::text])
    )
  THEN
    RAISE EXCEPTION 'You do not have permission to remove this person.'
      USING ERRCODE = '42501';
  END IF;

  IF v_target_role = 'owner' AND NOT EXISTS (
    SELECT 1 FROM public.organisation_members
     WHERE organisation_id = p_organisation_id
       AND role = 'owner'
       AND user_id <> p_user_id
  ) THEN
    RAISE EXCEPTION 'An organisation needs at least one owner. Make someone else an owner first.';
  END IF;

  DELETE FROM public.event_members
   WHERE organisation_id = p_organisation_id
     AND user_id = p_user_id;

  DELETE FROM public.organisation_members
   WHERE organisation_id = p_organisation_id
     AND user_id = p_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_member_role(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.remove_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_member_role(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_member(uuid, uuid) TO authenticated;

-- The person who created an organisation could always read it. Now that they
-- can leave or be removed, only current members may.
DROP POLICY IF EXISTS "Members and creators can view organisations"
  ON public.organisations;
DROP POLICY IF EXISTS "Members can view organisations"
  ON public.organisations;
CREATE POLICY "Members can view organisations"
  ON public.organisations FOR SELECT TO authenticated
  USING (public.is_org_member(id));

COMMIT;

-- Check: every row should say PASS.
SELECT part, CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result
FROM (VALUES
  ('1. Role changes are available to signed-in users only',
    has_function_privilege('authenticated', 'public.set_member_role(uuid, uuid, text)', 'EXECUTE')
    AND NOT has_function_privilege('anon', 'public.set_member_role(uuid, uuid, text)', 'EXECUTE')),
  ('2. Removing and leaving are available to signed-in users only',
    has_function_privilege('authenticated', 'public.remove_member(uuid, uuid)', 'EXECUTE')
    AND NOT has_function_privilege('anon', 'public.remove_member(uuid, uuid)', 'EXECUTE')),
  ('3. Members cannot be changed any other way',
    NOT EXISTS (
      SELECT 1 FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'organisation_members'
         AND cmd <> 'SELECT')),
  ('4. Only current members can view an organisation',
    (SELECT count(*) = 1 FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'organisations'
         AND cmd = 'SELECT' AND policyname = 'Members can view organisations'))
) AS checks (part, ok)
ORDER BY part;
