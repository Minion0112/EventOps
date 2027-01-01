-- EventOps: emergency help.
-- Run after 20270103_announcement_notifications.sql. Safe to run again.
-- All or nothing. The last statement prints a pass/fail row for each part.
--
--   * Any member can ask for help with a type and a location. Everyone else in
--     the organisation is notified.
--   * Anyone else can accept. Only the first is accepted. Anyone can ignore.
--   * Owners, admins, department leads, event admins and team leads can assign it
--     to someone as an urgent task, or hand it to someone else later.
--   * The person who asked, the person responding or a lead can resolve it.
--     Resolving it completes its task, and completing its task resolves it.

BEGIN;

-- Leads anywhere in the organisation, since an emergency belongs to no department.
CREATE OR REPLACE FUNCTION public.is_org_lead(p_organisation_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT public.has_org_role(p_organisation_id, ARRAY['owner', 'admin'])
      OR EXISTS (
        SELECT 1 FROM public.department_members
         WHERE organisation_id = p_organisation_id
           AND user_id = (SELECT auth.uid())
           AND role = 'lead')
      OR EXISTS (
        SELECT 1 FROM public.event_members
         WHERE organisation_id = p_organisation_id
           AND user_id = (SELECT auth.uid())
           AND role IN ('event_admin', 'team_lead'));
$$;

-- An emergency still needs help while it has no responder and is not resolved.
CREATE TABLE IF NOT EXISTS public.emergencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL
    REFERENCES public.organisations(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('medical', 'technical', 'logistics')),
  location text NOT NULL CHECK (length(trim(location)) BETWEEN 1 AND 200),
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  responder_id uuid,
  accepted_at timestamptz,
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  ignored_by uuid[] NOT NULL DEFAULT '{}',
  task_id uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  -- If the responder leaves the organisation, it needs help again.
  FOREIGN KEY (organisation_id, responder_id)
    REFERENCES public.organisation_members(organisation_id, user_id)
    ON DELETE SET NULL (responder_id)
);

CREATE INDEX IF NOT EXISTS idx_emergencies_feed
  ON public.emergencies (organisation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_emergencies_task ON public.emergencies (task_id);

ALTER TABLE public.emergencies ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.emergencies FROM anon, authenticated;
GRANT SELECT ON public.emergencies TO authenticated;
GRANT INSERT (organisation_id, type, location) ON public.emergencies TO authenticated;

DROP POLICY IF EXISTS "Members can view emergencies" ON public.emergencies;
CREATE POLICY "Members can view emergencies"
  ON public.emergencies FOR SELECT TO authenticated
  USING (public.is_org_member(organisation_id));

DROP POLICY IF EXISTS "Members can ask for help" ON public.emergencies;
CREATE POLICY "Members can ask for help"
  ON public.emergencies FOR INSERT TO authenticated
  WITH CHECK (public.is_org_member(organisation_id));

-- Responding ---------------------------------------------------------------------

-- Lock an emergency the caller may see, so that changes to it happen one at a time.
CREATE OR REPLACE FUNCTION public.lock_emergency(p_emergency_id uuid)
RETURNS public.emergencies
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_emergency public.emergencies;
BEGIN
  SELECT * INTO v_emergency FROM public.emergencies
   WHERE id = p_emergency_id FOR UPDATE;

  IF NOT FOUND OR NOT public.is_org_member(v_emergency.organisation_id) THEN
    RAISE EXCEPTION 'This emergency no longer exists.';
  END IF;

  RETURN v_emergency;
END;
$$;

CREATE OR REPLACE FUNCTION public.member_name(p_user_id uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT coalesce(
    (SELECT nullif(trim(full_name), '') FROM public.profiles WHERE id = p_user_id),
    'A teammate');
$$;

CREATE OR REPLACE FUNCTION public.accept_emergency(p_emergency_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_emergency public.emergencies := public.lock_emergency(p_emergency_id);
BEGIN
  IF v_emergency.resolved_at IS NOT NULL THEN
    RAISE EXCEPTION 'This emergency has already been resolved.';
  ELSIF v_emergency.responder_id = auth.uid() THEN
    RETURN;
  ELSIF v_emergency.responder_id IS NOT NULL THEN
    RAISE EXCEPTION '% is already responding.',
      public.member_name(v_emergency.responder_id);
  ELSIF v_emergency.created_by = auth.uid() THEN
    RAISE EXCEPTION 'You asked for this help, so someone else has to accept it.';
  END IF;

  UPDATE public.emergencies
     SET responder_id = auth.uid(), accepted_at = now()
   WHERE id = p_emergency_id;

  UPDATE public.tasks SET assignee_id = auth.uid() WHERE id = v_emergency.task_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.ignore_emergency(p_emergency_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  PERFORM public.lock_emergency(p_emergency_id);

  UPDATE public.emergencies
     SET ignored_by = array_append(ignored_by, auth.uid())
   WHERE id = p_emergency_id AND NOT auth.uid() = ANY (ignored_by);
END;
$$;

-- p_current_responder_id is who the lead saw responding, if anyone. It stops them
-- replacing somebody who accepted while they were choosing.
CREATE OR REPLACE FUNCTION public.assign_emergency(
  p_emergency_id uuid,
  p_user_id uuid,
  p_current_responder_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_emergency public.emergencies := public.lock_emergency(p_emergency_id);
  v_task_id uuid := v_emergency.task_id;
BEGIN
  IF NOT public.is_org_lead(v_emergency.organisation_id) THEN
    RAISE EXCEPTION 'Only leads and admins can assign an emergency.'
      USING ERRCODE = '42501';
  ELSIF v_emergency.resolved_at IS NOT NULL THEN
    RAISE EXCEPTION 'This emergency has already been resolved.';
  ELSIF v_emergency.responder_id IS DISTINCT FROM p_current_responder_id
    AND v_emergency.responder_id IS NOT NULL
  THEN
    RAISE EXCEPTION '% is already responding.',
      public.member_name(v_emergency.responder_id);
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.organisation_members
     WHERE organisation_id = v_emergency.organisation_id AND user_id = p_user_id)
  THEN
    RAISE EXCEPTION 'This person is not in the organisation.';
  END IF;

  IF v_task_id IS NULL THEN
    INSERT INTO public.tasks
      (organisation_id, title, description, priority, assignee_id)
    VALUES (
      v_emergency.organisation_id,
      initcap(v_emergency.type) || ' emergency: ' || left(trim(v_emergency.location), 90),
      'Location: ' || trim(v_emergency.location) || E'\nAsked for by: '
        || public.member_name(v_emergency.created_by),
      'urgent',
      p_user_id)
    RETURNING id INTO v_task_id;
  END IF;

  UPDATE public.emergencies
     SET responder_id = p_user_id, accepted_at = now(), task_id = v_task_id
   WHERE id = p_emergency_id;

  UPDATE public.tasks SET assignee_id = p_user_id
   WHERE id = v_task_id AND assignee_id IS DISTINCT FROM p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_emergency(p_emergency_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_emergency public.emergencies := public.lock_emergency(p_emergency_id);
BEGIN
  IF auth.uid() IS DISTINCT FROM v_emergency.created_by
    AND auth.uid() IS DISTINCT FROM v_emergency.responder_id
    AND NOT public.is_org_lead(v_emergency.organisation_id)
  THEN
    RAISE EXCEPTION 'Only the people involved or a lead can resolve this.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.emergencies SET resolved_by = auth.uid(), resolved_at = now()
   WHERE id = p_emergency_id AND resolved_at IS NULL;

  UPDATE public.tasks
     SET status = 'done', blocked_reason = NULL, completed_at = now()
   WHERE id = v_emergency.task_id AND status <> 'done';
END;
$$;

-- Keep an emergency in step with changes made from the Tasks screen.
CREATE OR REPLACE FUNCTION public.sync_emergency_with_task()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  IF NEW.status = 'done' AND OLD.status <> 'done' THEN
    UPDATE public.emergencies SET resolved_by = auth.uid(), resolved_at = now()
     WHERE task_id = NEW.id AND resolved_at IS NULL;
  ELSIF NEW.assignee_id IS DISTINCT FROM OLD.assignee_id THEN
    UPDATE public.emergencies SET responder_id = NEW.assignee_id, accepted_at = now()
     WHERE task_id = NEW.id AND resolved_at IS NULL
       AND responder_id IS DISTINCT FROM NEW.assignee_id;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS sync_emergency_with_task ON public.tasks;
CREATE TRIGGER sync_emergency_with_task AFTER UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.sync_emergency_with_task();

-- Notifications ------------------------------------------------------------------

-- Everyone else hears that help is needed. Whoever asked hears who is coming.
CREATE OR REPLACE FUNCTION public.notify_emergency()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_needs_help boolean;
  v_title text;
  v_body text;
  v_messages jsonb;
BEGIN
  IF NEW.resolved_at IS NOT NULL THEN
    RETURN NULL;
  END IF;

  v_needs_help := NEW.responder_id IS NULL
    AND (TG_OP = 'INSERT' OR OLD.responder_id IS NOT NULL);

  IF v_needs_help THEN
    v_title := upper(NEW.type) || ' EMERGENCY';
    v_body := trim(NEW.location) || ' · ' || public.member_name(NEW.created_by)
      || ' needs help';
  ELSIF TG_OP = 'UPDATE' AND NEW.responder_id IS NOT NULL
    AND NEW.responder_id IS DISTINCT FROM OLD.responder_id
  THEN
    v_title := public.member_name(NEW.responder_id) || ' is responding';
    v_body := initcap(NEW.type) || ' emergency · ' || trim(NEW.location);
  ELSE
    RETURN NULL;
  END IF;

  -- Expo accepts at most 100 messages in one request.
  FOR v_messages IN
    WITH phones AS (
      SELECT p.token, (row_number() OVER (ORDER BY p.token) - 1) / 100 AS batch
        FROM public.push_tokens p
        JOIN public.organisation_members m
          ON m.user_id = p.user_id AND m.organisation_id = NEW.organisation_id
       WHERE (p.user_id IS DISTINCT FROM NEW.created_by) = v_needs_help
         AND (v_needs_help OR p.user_id IS DISTINCT FROM auth.uid())
    )
    SELECT jsonb_agg(jsonb_build_object(
             'to', token,
             'title', v_title,
             'body', v_body,
             'sound', 'default',
             'priority', 'high',
             'channelId', 'emergency',
             -- Not worth delivering to a phone that was off for an hour.
             'ttl', 3600,
             'data', jsonb_build_object(
               'emergencyId', NEW.id, 'organisationId', NEW.organisation_id)))
      FROM phones
     GROUP BY batch
  LOOP
    PERFORM net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := v_messages
    );
  END LOOP;

  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- A notification problem must never stop the emergency from being recorded.
  RAISE WARNING 'Emergency notification failed: %', SQLERRM;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS notify_emergency ON public.emergencies;
CREATE TRIGGER notify_emergency AFTER INSERT OR UPDATE ON public.emergencies
  FOR EACH ROW EXECUTE FUNCTION public.notify_emergency();

-- Who can call what --------------------------------------------------------------

REVOKE EXECUTE ON FUNCTION public.lock_emergency(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.member_name(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_emergency_with_task() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_emergency() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_org_lead(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.accept_emergency(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.ignore_emergency(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.assign_emergency(uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.resolve_emergency(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_org_lead(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_emergency(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ignore_emergency(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_emergency(uuid, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_emergency(uuid) TO authenticated;

-- Live updates -------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
    AND NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public' AND tablename = 'emergencies')
  THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.emergencies;
  END IF;
END;
$$;

COMMIT;

-- Check: every row should say PASS.
SELECT part, CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result
FROM (VALUES
  ('1. Access rules are on',
    (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.emergencies'::regclass)
    AND NOT has_table_privilege('anon', 'public.emergencies', 'SELECT')),
  ('2. Responders only change through their functions',
    NOT has_any_column_privilege('authenticated', 'public.emergencies', 'UPDATE')
    AND has_function_privilege('authenticated', 'public.accept_emergency(uuid)', 'EXECUTE')),
  ('3. Everyone is notified',
    EXISTS (SELECT 1 FROM pg_trigger
             WHERE tgrelid = 'public.emergencies'::regclass
               AND tgname = 'notify_emergency' AND tgenabled = 'O')),
  ('4. Tasks and emergencies stay in step',
    EXISTS (SELECT 1 FROM pg_trigger
             WHERE tgrelid = 'public.tasks'::regclass
               AND tgname = 'sync_emergency_with_task' AND tgenabled = 'O')),
  ('5. Live updates are on',
    EXISTS (SELECT 1 FROM pg_publication_tables
             WHERE pubname = 'supabase_realtime' AND schemaname = 'public'
               AND tablename = 'emergencies'))
) AS checks (part, ok)
ORDER BY part;
