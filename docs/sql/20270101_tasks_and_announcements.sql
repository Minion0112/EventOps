-- EventOps: tasks and announcements.
-- Run after 20261231_departments_and_assignments.sql. Safe to run again.
-- All or nothing. The last statement prints a pass/fail row for each part.
--
-- Who can create and manage tasks, and post announcements:
--   * Owners and admins, anywhere in the organisation.
--   * Department leads, for their own department.
--   * Event admins and team leads, for their own event.
--
-- Tasks: everyone in the organisation can see them. The person a task is
-- assigned to can change its status, and nothing else.
--
-- Announcements: only the people they are addressed to can read them, plus the
-- author, owners and admins.

BEGIN;

-- Helpers -----------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_department_member(p_department_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.department_members
     WHERE department_id = p_department_id
       AND user_id = (SELECT auth.uid())
  );
$$;

-- Tables pair these IDs with foreign keys, so an event or department always
-- belongs to the organisation it is used with.
CREATE OR REPLACE FUNCTION public.can_manage_scope(
  p_organisation_id uuid,
  p_event_id uuid,
  p_department_id uuid
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT public.has_org_role(p_organisation_id, ARRAY['owner', 'admin'])
      OR public.has_event_role(p_event_id, ARRAY['event_admin', 'team_lead'])
      OR EXISTS (
        SELECT 1 FROM public.department_members
         WHERE department_id = p_department_id
           AND user_id = (SELECT auth.uid())
           AND role = 'lead'
      );
$$;

REVOKE EXECUTE ON FUNCTION public.is_department_member(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_manage_scope(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_department_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_scope(uuid, uuid, uuid) TO authenticated;

-- Tasks --------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL
    REFERENCES public.organisations(id) ON DELETE CASCADE,
  event_id uuid,
  department_id uuid,
  assignee_id uuid,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 120),
  description text CHECK (length(description) <= 2000),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'urgent')),
  status text NOT NULL DEFAULT 'todo'
    CHECK (status IN ('todo', 'in_progress', 'blocked', 'done')),
  blocked_reason text CHECK (length(blocked_reason) <= 500),
  due_at timestamptz,
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  FOREIGN KEY (event_id, organisation_id)
    REFERENCES public.events(id, organisation_id) ON DELETE CASCADE,
  FOREIGN KEY (department_id, organisation_id)
    REFERENCES public.departments(id, organisation_id)
    ON DELETE SET NULL (department_id),
  -- Someone who leaves keeps nothing: their tasks become unassigned.
  FOREIGN KEY (organisation_id, assignee_id)
    REFERENCES public.organisation_members(organisation_id, user_id)
    ON DELETE SET NULL (assignee_id)
);

CREATE INDEX IF NOT EXISTS idx_tasks_organisation ON public.tasks (organisation_id);
CREATE INDEX IF NOT EXISTS idx_tasks_event ON public.tasks (event_id);
CREATE INDEX IF NOT EXISTS idx_tasks_department ON public.tasks (department_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON public.tasks (organisation_id, assignee_id);

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.tasks FROM anon, authenticated;
GRANT SELECT, DELETE ON public.tasks TO authenticated;
GRANT INSERT (organisation_id, event_id, department_id, assignee_id, title,
              description, priority, due_at) ON public.tasks TO authenticated;
GRANT UPDATE (event_id, department_id, assignee_id, title, description,
              priority, due_at) ON public.tasks TO authenticated;

DROP POLICY IF EXISTS "Members can view tasks" ON public.tasks;
CREATE POLICY "Members can view tasks"
  ON public.tasks FOR SELECT TO authenticated
  USING (public.is_org_member(organisation_id));

DROP POLICY IF EXISTS "Leads can create tasks" ON public.tasks;
CREATE POLICY "Leads can create tasks"
  ON public.tasks FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_scope(organisation_id, event_id, department_id));

DROP POLICY IF EXISTS "Leads can edit tasks" ON public.tasks;
CREATE POLICY "Leads can edit tasks"
  ON public.tasks FOR UPDATE TO authenticated
  USING (public.can_manage_scope(organisation_id, event_id, department_id))
  WITH CHECK (public.can_manage_scope(organisation_id, event_id, department_id));

DROP POLICY IF EXISTS "Leads can delete tasks" ON public.tasks;
CREATE POLICY "Leads can delete tasks"
  ON public.tasks FOR DELETE TO authenticated
  USING (public.can_manage_scope(organisation_id, event_id, department_id));

DROP TRIGGER IF EXISTS set_updated_at ON public.tasks;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Status changes go through this function, because the person doing the task may
-- change its status but not the rest of it.
CREATE OR REPLACE FUNCTION public.set_task_status(
  p_task_id uuid,
  p_status text,
  p_blocked_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_task public.tasks;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('todo', 'in_progress', 'blocked', 'done') THEN
    RAISE EXCEPTION 'Choose a valid status.';
  END IF;

  SELECT * INTO v_task FROM public.tasks WHERE id = p_task_id FOR UPDATE;

  IF NOT FOUND OR NOT public.is_org_member(v_task.organisation_id) THEN
    RAISE EXCEPTION 'This task no longer exists.';
  END IF;

  IF v_task.assignee_id IS DISTINCT FROM auth.uid()
    AND NOT public.can_manage_scope(
      v_task.organisation_id, v_task.event_id, v_task.department_id)
  THEN
    RAISE EXCEPTION 'Only the person doing this task or its lead can update it.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.tasks
     SET status = p_status,
         blocked_reason = CASE WHEN p_status = 'blocked'
                               THEN nullif(trim(p_blocked_reason), '') END,
         completed_at = CASE WHEN p_status = 'done'
                             THEN coalesce(completed_at, now()) END
   WHERE id = p_task_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_task_status(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_task_status(uuid, text, text) TO authenticated;

-- Announcements -----------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL
    REFERENCES public.organisations(id) ON DELETE CASCADE,
  -- Addressed to one event's team, one department, or everyone if both are empty.
  event_id uuid,
  department_id uuid,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 120),
  body text NOT NULL DEFAULT '' CHECK (length(body) <= 2000),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'urgent')),
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (event_id IS NULL OR department_id IS NULL),
  -- Deleted with its event or department. Clearing the link instead would show
  -- it to everyone.
  FOREIGN KEY (event_id, organisation_id)
    REFERENCES public.events(id, organisation_id) ON DELETE CASCADE,
  FOREIGN KEY (department_id, organisation_id)
    REFERENCES public.departments(id, organisation_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.announcement_reads (
  announcement_id uuid NOT NULL
    REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_announcements_feed
  ON public.announcements (organisation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_event ON public.announcements (event_id);
CREATE INDEX IF NOT EXISTS idx_announcements_department ON public.announcements (department_id);

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcement_reads ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.announcements, public.announcement_reads FROM anon, authenticated;
GRANT SELECT, DELETE ON public.announcements TO authenticated;
GRANT INSERT (organisation_id, event_id, department_id, title, body, priority)
  ON public.announcements TO authenticated;
GRANT SELECT ON public.announcement_reads TO authenticated;
GRANT INSERT (announcement_id) ON public.announcement_reads TO authenticated;

DROP POLICY IF EXISTS "Recipients can view announcements" ON public.announcements;
CREATE POLICY "Recipients can view announcements"
  ON public.announcements FOR SELECT TO authenticated
  USING (
    public.is_org_member(organisation_id)
    AND (
      (event_id IS NULL AND department_id IS NULL)
      OR created_by = (SELECT auth.uid())
      OR public.is_event_member(event_id)
      OR public.is_department_member(department_id)
      OR public.has_org_role(organisation_id, ARRAY['owner', 'admin'])
    )
  );

DROP POLICY IF EXISTS "Leads can post announcements" ON public.announcements;
CREATE POLICY "Leads can post announcements"
  ON public.announcements FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_scope(organisation_id, event_id, department_id));

DROP POLICY IF EXISTS "Authors and admins can delete announcements" ON public.announcements;
CREATE POLICY "Authors and admins can delete announcements"
  ON public.announcements FOR DELETE TO authenticated
  USING (
    public.has_org_role(organisation_id, ARRAY['owner', 'admin'])
    OR (created_by = (SELECT auth.uid()) AND public.is_org_member(organisation_id))
  );

-- The subqueries below follow the announcement rules above, so nobody can see or
-- record reads for an announcement they cannot see.
DROP POLICY IF EXISTS "Readers, authors and admins can view reads" ON public.announcement_reads;
CREATE POLICY "Readers, authors and admins can view reads"
  ON public.announcement_reads FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.announcements a
       WHERE a.id = announcement_id
         AND (a.created_by = (SELECT auth.uid())
              OR public.has_org_role(a.organisation_id, ARRAY['owner', 'admin']))
    )
  );

DROP POLICY IF EXISTS "Recipients can record a read" ON public.announcement_reads;
CREATE POLICY "Recipients can record a read"
  ON public.announcement_reads FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.announcements a WHERE a.id = announcement_id)
  );

-- Live updates -------------------------------------------------------------------

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['events', 'tasks', 'announcements'] LOOP
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
      AND NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime'
           AND schemaname = 'public' AND tablename = v_table)
    THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    END IF;
  END LOOP;
END;
$$;

COMMIT;

-- Check: every row should say PASS.
SELECT part, CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result
FROM (VALUES
  ('1. Access rules are on',
    (SELECT bool_and(relrowsecurity) FROM pg_class
      WHERE oid IN ('public.tasks'::regclass, 'public.announcements'::regclass,
                    'public.announcement_reads'::regclass))
    AND (SELECT count(*) = 9 FROM pg_policies
          WHERE schemaname = 'public'
            AND tablename IN ('tasks', 'announcements', 'announcement_reads'))),
  ('2. Task status only changes through its function',
    NOT has_column_privilege('authenticated', 'public.tasks', 'status', 'UPDATE')
    AND has_function_privilege('authenticated', 'public.set_task_status(uuid, text, text)', 'EXECUTE')),
  ('3. Nobody can post as someone else',
    NOT has_column_privilege('authenticated', 'public.announcements', 'created_by', 'INSERT')
    AND NOT has_column_privilege('authenticated', 'public.announcement_reads', 'user_id', 'INSERT')),
  ('4. Signed-out visitors have no access',
    NOT has_table_privilege('anon', 'public.tasks', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.announcements', 'SELECT')),
  ('5. Live updates are on',
    (SELECT count(*) = 3 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public'
        AND tablename IN ('events', 'tasks', 'announcements')))
) AS checks (part, ok)
ORDER BY part;
