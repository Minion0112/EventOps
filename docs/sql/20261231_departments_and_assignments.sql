-- EventOps: departments, and assigning people to departments and events.
-- Run after 20261231_member_management.sql. Safe to run more than once.
-- All or nothing. The last statement prints a pass/fail row for each part.
--
-- Rules:
--   * Everyone in an organisation can see its departments and who is in them.
--   * Owners and admins manage departments and event teams.
--   * Only current members can be assigned. Leaving or being removed from the
--     organisation ends all of a person's assignments.
--   * Every department has its own voice channel, created and deleted with it.

BEGIN;

-- Departments ---------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL
    REFERENCES public.organisations(id) ON DELETE CASCADE,
  name text NOT NULL
    CHECK (name = trim(name) AND length(name) BETWEEN 1 AND 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organisation_id, name),
  UNIQUE (id, organisation_id)
);

CREATE TABLE IF NOT EXISTS public.department_members (
  department_id uuid NOT NULL,
  organisation_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('lead', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (department_id, user_id),
  FOREIGN KEY (department_id, organisation_id)
    REFERENCES public.departments(id, organisation_id) ON DELETE CASCADE,
  FOREIGN KEY (organisation_id, user_id)
    REFERENCES public.organisation_members(organisation_id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_department_members_member
  ON public.department_members (organisation_id, user_id);

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.department_members ENABLE ROW LEVEL SECURITY;

-- Voice channel for each department -------------------------------------------

ALTER TABLE public.voice_channels ADD COLUMN IF NOT EXISTS department_id uuid;

ALTER TABLE public.voice_channels
  DROP CONSTRAINT IF EXISTS voice_channels_department_fkey;
ALTER TABLE public.voice_channels
  ADD CONSTRAINT voice_channels_department_fkey
  FOREIGN KEY (department_id, organisation_id)
  REFERENCES public.departments(id, organisation_id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS voice_channels_department_unique
  ON public.voice_channels (department_id);

-- Turn the existing department channels into departments. The trigger that
-- creates a channel is added afterwards, so these keep the one they have.
DROP TRIGGER IF EXISTS create_department_channel ON public.departments;

INSERT INTO public.departments (organisation_id, name)
SELECT organisation_id, trim(name)
  FROM public.voice_channels
 WHERE channel_type = 'department' AND department_id IS NULL
ON CONFLICT (organisation_id, name) DO NOTHING;

UPDATE public.voice_channels v
   SET department_id = d.id
  FROM public.departments d
 WHERE v.channel_type = 'department'
   AND v.department_id IS NULL
   AND d.organisation_id = v.organisation_id
   AND d.name = trim(v.name);

CREATE OR REPLACE FUNCTION public.create_department_channel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  INSERT INTO public.voice_channels (
    organisation_id, name, channel_type, created_by, department_id
  )
  SELECT NEW.organisation_id, NEW.name, 'department',
         COALESCE(auth.uid(), o.created_by), NEW.id
    FROM public.organisations o
   WHERE o.id = NEW.organisation_id;

  RETURN NEW;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'A voice channel called "%" already exists. Choose another name.', NEW.name;
END;
$$;

CREATE TRIGGER create_department_channel
  AFTER INSERT ON public.departments
  FOR EACH ROW EXECUTE FUNCTION public.create_department_channel();

-- New organisations now start with departments, which create their channels.
CREATE OR REPLACE FUNCTION public.create_default_voice_channels()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  INSERT INTO public.departments (organisation_id, name)
  SELECT NEW.id, unnest(ARRAY[
    'Security', 'Marketing', 'Logistics', 'Operations', 'Technical'
  ]);

  RETURN NEW;
END;
$$;

-- Event teams -----------------------------------------------------------------

-- Only current members can be on an event team.
ALTER TABLE public.event_members
  DROP CONSTRAINT IF EXISTS event_members_membership_fkey;
ALTER TABLE public.event_members
  ADD CONSTRAINT event_members_membership_fkey
  FOREIGN KEY (organisation_id, user_id)
  REFERENCES public.organisation_members(organisation_id, user_id)
  ON DELETE CASCADE;

-- Access ----------------------------------------------------------------------

REVOKE ALL ON public.departments, public.department_members, public.event_members
  FROM anon, authenticated;

GRANT SELECT, DELETE ON public.departments TO authenticated;
GRANT INSERT (organisation_id, name) ON public.departments TO authenticated;

GRANT SELECT, DELETE ON public.department_members TO authenticated;
GRANT INSERT (department_id, organisation_id, user_id, role), UPDATE (role)
  ON public.department_members TO authenticated;

GRANT SELECT, DELETE ON public.event_members TO authenticated;
GRANT INSERT (event_id, organisation_id, user_id, role), UPDATE (role)
  ON public.event_members TO authenticated;

DROP POLICY IF EXISTS "Members can view departments" ON public.departments;
CREATE POLICY "Members can view departments"
  ON public.departments FOR SELECT TO authenticated
  USING (public.is_org_member(organisation_id));

DROP POLICY IF EXISTS "Admins can create departments" ON public.departments;
CREATE POLICY "Admins can create departments"
  ON public.departments FOR INSERT TO authenticated
  WITH CHECK (public.has_org_role(organisation_id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS "Admins can delete departments" ON public.departments;
CREATE POLICY "Admins can delete departments"
  ON public.departments FOR DELETE TO authenticated
  USING (public.has_org_role(organisation_id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS "Members can view department members"
  ON public.department_members;
CREATE POLICY "Members can view department members"
  ON public.department_members FOR SELECT TO authenticated
  USING (public.is_org_member(organisation_id));

DROP POLICY IF EXISTS "Admins can add department members"
  ON public.department_members;
CREATE POLICY "Admins can add department members"
  ON public.department_members FOR INSERT TO authenticated
  WITH CHECK (public.has_org_role(organisation_id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS "Admins can change department members"
  ON public.department_members;
CREATE POLICY "Admins can change department members"
  ON public.department_members FOR UPDATE TO authenticated
  USING (public.has_org_role(organisation_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organisation_id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS "Admins can remove department members"
  ON public.department_members;
CREATE POLICY "Admins can remove department members"
  ON public.department_members FOR DELETE TO authenticated
  USING (public.has_org_role(organisation_id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS "Admins can add event members" ON public.event_members;
CREATE POLICY "Admins can add event members"
  ON public.event_members FOR INSERT TO authenticated
  WITH CHECK (public.has_org_role(organisation_id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS "Admins can change event members" ON public.event_members;
CREATE POLICY "Admins can change event members"
  ON public.event_members FOR UPDATE TO authenticated
  USING (public.has_org_role(organisation_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organisation_id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS "Admins can remove event members" ON public.event_members;
CREATE POLICY "Admins can remove event members"
  ON public.event_members FOR DELETE TO authenticated
  USING (public.has_org_role(organisation_id, ARRAY['owner', 'admin']));

COMMIT;

-- Check: every row should say PASS.
SELECT part, CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result
FROM (VALUES
  ('1. Every department channel belongs to a department',
    NOT EXISTS (
      SELECT 1 FROM public.voice_channels
       WHERE channel_type = 'department' AND department_id IS NULL)),
  ('2. Every department has a voice channel',
    NOT EXISTS (
      SELECT 1 FROM public.departments d
       WHERE NOT EXISTS (
         SELECT 1 FROM public.voice_channels v WHERE v.department_id = d.id))),
  ('3. Access rules are on',
    (SELECT bool_and(relrowsecurity) FROM pg_class
      WHERE oid IN ('public.departments'::regclass,
                    'public.department_members'::regclass,
                    'public.event_members'::regclass))
    AND (SELECT count(*) = 11 FROM pg_policies
          WHERE schemaname = 'public'
            AND tablename IN ('departments', 'department_members', 'event_members'))),
  ('4. Only a person''s role can be edited',
    NOT has_column_privilege('authenticated', 'public.event_members', 'user_id', 'UPDATE')
    AND NOT has_column_privilege('authenticated', 'public.department_members', 'user_id', 'UPDATE')
    AND has_column_privilege('authenticated', 'public.event_members', 'role', 'UPDATE')),
  ('5. Assignments need a current member',
    (SELECT count(*) = 2 FROM pg_constraint
      WHERE contype = 'f'
        AND confrelid = 'public.organisation_members'::regclass
        AND conrelid IN ('public.department_members'::regclass,
                         'public.event_members'::regclass)))
) AS checks (part, ok)
ORDER BY part;
