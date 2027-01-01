-- EventOps: alerts for the web version, used on iPhones.
-- Run after 20270104_emergencies.sql. Safe to run again.
-- All or nothing. The last statement prints a pass/fail row for each part.
--
-- Alerts to the Android app are sent exactly as before. This adds a second,
-- separate sender for browsers that have turned alerts on:
--   1. A change saves the alert here and passes its ID to the `send-web-alert`
--      function.
--   2. The function collects the alert, which can only be done once, and sends it
--      through Apple, Google, Mozilla or Microsoft. They cannot read it.
--
-- Nobody but the database knows an alert's ID, so calling the function directly
-- sends nothing.

BEGIN;

-- Browsers with alerts turned on --------------------------------------------------

CREATE TABLE IF NOT EXISTS public.web_subscriptions (
  endpoint text PRIMARY KEY
    -- Only real push services, as the server sends requests to this address.
    CHECK (length(endpoint) <= 1000 AND endpoint ~
      '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  p256dh text NOT NULL CHECK (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text NOT NULL CHECK (auth ~ '^[A-Za-z0-9_-]{22}$'),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_web_subscriptions_user
  ON public.web_subscriptions (user_id);
ALTER TABLE public.web_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_subscriptions FROM anon, authenticated;

-- A browser belongs to whoever signed in on it last.
CREATE OR REPLACE FUNCTION public.register_web_subscription(
  p_endpoint text, p_p256dh text, p_auth text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You must be signed in.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.web_subscriptions (endpoint, p256dh, auth, user_id)
  VALUES (p_endpoint, p_p256dh, p_auth, auth.uid())
  ON CONFLICT (endpoint) DO UPDATE
    SET p256dh = excluded.p256dh, auth = excluded.auth,
        user_id = excluded.user_id, updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_web_subscription(p_endpoint text)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  DELETE FROM public.web_subscriptions
   WHERE endpoint = p_endpoint AND user_id = (SELECT auth.uid());
$$;

-- Alerts waiting to be collected by the function ----------------------------------

CREATE TABLE IF NOT EXISTS public.web_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_ids uuid[] NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  -- What to open when it is tapped.
  data jsonb NOT NULL,
  -- Seconds to keep trying a phone that is off.
  ttl integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.web_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_alerts FROM anon, authenticated;

-- Hand over an alert and who it goes to. Gives nothing the second time.
CREATE OR REPLACE FUNCTION public.collect_web_alert(p_id uuid)
RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  WITH alert AS (
    DELETE FROM public.web_alerts WHERE id = p_id RETURNING *
  )
  SELECT jsonb_build_object(
           'ttl', alert.ttl,
           'message', jsonb_build_object(
             'id', alert.id, 'title', alert.title, 'body', alert.body,
             'data', alert.data),
           'subscriptions', (
             SELECT coalesce(jsonb_agg(jsonb_build_object(
                      'endpoint', s.endpoint,
                      'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))),
                    '[]'::jsonb)
               FROM public.web_subscriptions s
              WHERE s.user_id = ANY (alert.user_ids)))
    FROM alert;
$$;

-- Forget browsers that the push service says are gone.
CREATE OR REPLACE FUNCTION public.forget_web_subscriptions(p_endpoints text[])
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  DELETE FROM public.web_subscriptions WHERE endpoint = ANY (p_endpoints);
$$;

-- Sending -------------------------------------------------------------------------

-- The same alerts, to the same people, as notify_task_change, notify_announcement
-- and notify_emergency send to the Android app. Change them together.
CREATE OR REPLACE FUNCTION public.notify_web()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_to uuid[];
  v_title text;
  v_body text;
  v_data jsonb;
  v_ttl integer := 86400;
  v_needs_help boolean;
  v_id uuid;
BEGIN
  IF TG_TABLE_NAME = 'tasks' THEN
    IF TG_OP = 'UPDATE' AND NEW.status = 'done' AND OLD.status <> 'done' THEN
      v_to := ARRAY[coalesce(NEW.assigned_by, NEW.created_by)];
      v_title := ' completed a task';
    ELSIF NEW.status <> 'done' AND NEW.assignee_id IS NOT NULL
      AND (TG_OP = 'INSERT' OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id)
    THEN
      v_to := ARRAY[NEW.assignee_id];
      v_title := ' assigned you '
        || CASE WHEN NEW.priority = 'urgent' THEN 'an urgent task' ELSE 'a task' END;
    ELSE
      RETURN NULL;
    END IF;

    v_to := array_remove(v_to, auth.uid());
    v_title := coalesce(
      (SELECT nullif(trim(full_name), '') FROM public.profiles WHERE id = auth.uid()),
      'A teammate') || v_title;
    v_body := NEW.title;
    v_data := jsonb_build_object('taskId', NEW.id);

  ELSIF TG_TABLE_NAME = 'announcements' THEN
    SELECT array_agg(m.user_id) INTO v_to
      FROM public.organisation_members m
     WHERE m.organisation_id = NEW.organisation_id
       AND m.user_id IS DISTINCT FROM NEW.created_by
       AND (NEW.department_id IS NULL OR EXISTS (
             SELECT 1 FROM public.department_members d
              WHERE d.department_id = NEW.department_id AND d.user_id = m.user_id))
       AND (NEW.event_id IS NULL OR EXISTS (
             SELECT 1 FROM public.event_members e
              WHERE e.event_id = NEW.event_id AND e.user_id = m.user_id));

    v_title := CASE WHEN NEW.priority = 'urgent' THEN 'Urgent: ' ELSE '' END || NEW.title;
    v_body := coalesce(nullif(trim(NEW.body), ''), 'Posted by ' || coalesce(
      (SELECT nullif(trim(full_name), '') FROM public.profiles WHERE id = NEW.created_by),
      'a teammate'));
    v_data := jsonb_build_object('announcementId', NEW.id);

  ELSE
    IF NEW.resolved_at IS NOT NULL THEN
      RETURN NULL;
    END IF;
    v_needs_help := NEW.responder_id IS NULL
      AND (TG_OP = 'INSERT' OR OLD.responder_id IS NOT NULL);

    IF v_needs_help THEN
      SELECT array_agg(m.user_id) INTO v_to
        FROM public.organisation_members m
       WHERE m.organisation_id = NEW.organisation_id
         AND m.user_id IS DISTINCT FROM NEW.created_by;
      v_title := upper(NEW.type) || ' EMERGENCY';
      v_body := trim(NEW.location) || ' · ' || public.member_name(NEW.created_by)
        || ' needs help';
    ELSIF TG_OP = 'UPDATE' AND NEW.responder_id IS NOT NULL
      AND NEW.responder_id IS DISTINCT FROM OLD.responder_id
    THEN
      v_to := array_remove(ARRAY[NEW.created_by], auth.uid());
      v_title := public.member_name(NEW.responder_id) || ' is responding';
      v_body := initcap(NEW.type) || ' emergency · ' || trim(NEW.location);
    ELSE
      RETURN NULL;
    END IF;

    v_data := jsonb_build_object('emergencyId', NEW.id);
    -- Not worth delivering to a phone that was off for an hour.
    v_ttl := 3600;
  END IF;

  -- Only members with alerts turned on in a browser.
  SELECT array_agg(DISTINCT s.user_id) INTO v_to
    FROM public.web_subscriptions s
    JOIN public.organisation_members m
      ON m.user_id = s.user_id AND m.organisation_id = NEW.organisation_id
   WHERE s.user_id = ANY (v_to);

  IF v_to IS NULL THEN
    RETURN NULL;
  END IF;

  -- Left behind if the function could not be reached.
  DELETE FROM public.web_alerts WHERE created_at < now() - interval '1 day';

  INSERT INTO public.web_alerts (user_ids, title, body, data, ttl)
  VALUES (
    v_to,
    left(v_title, 200),
    CASE WHEN length(v_body) > 150 THEN left(v_body, 149) || '…' ELSE v_body END,
    v_data || jsonb_build_object('organisationId', NEW.organisation_id),
    v_ttl)
  RETURNING id INTO v_id;

  PERFORM net.http_post(
    url := 'https://emhzgcgkadvljnbcrrge.supabase.co/functions/v1/send-web-alert',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := jsonb_build_object('id', v_id),
    timeout_milliseconds := 15000
  );

  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- An alert problem must never stop the change itself from saving.
  RAISE WARNING 'Web alert failed: %', SQLERRM;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS notify_web ON public.tasks;
CREATE TRIGGER notify_web AFTER INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.notify_web();

DROP TRIGGER IF EXISTS notify_web ON public.announcements;
CREATE TRIGGER notify_web AFTER INSERT ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.notify_web();

DROP TRIGGER IF EXISTS notify_web ON public.emergencies;
CREATE TRIGGER notify_web AFTER INSERT OR UPDATE ON public.emergencies
  FOR EACH ROW EXECUTE FUNCTION public.notify_web();

-- Who can call what ---------------------------------------------------------------

REVOKE EXECUTE ON FUNCTION public.notify_web() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.collect_web_alert(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.forget_web_subscriptions(text[]) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.register_web_subscription(text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.remove_web_subscription(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.collect_web_alert(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.forget_web_subscriptions(text[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.register_web_subscription(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_web_subscription(text) TO authenticated;

COMMIT;

-- Check: every row should say PASS.
SELECT part, CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result
FROM (VALUES
  ('1. Web alerts are on for tasks, announcements and emergencies',
    (SELECT count(*) = 3 FROM pg_trigger
      WHERE tgname = 'notify_web' AND tgenabled = 'O'
        AND tgrelid IN ('public.tasks'::regclass, 'public.announcements'::regclass,
                        'public.emergencies'::regclass))),
  ('2. Android alerts are still on',
    (SELECT count(*) = 3 FROM pg_trigger
      WHERE tgname IN ('notify_task_change', 'notify_announcement', 'notify_emergency')
        AND tgenabled = 'O')),
  ('3. Nobody can read who has alerts on, or the alerts',
    NOT has_table_privilege('authenticated', 'public.web_subscriptions', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.web_subscriptions', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.web_alerts', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.web_alerts', 'SELECT')),
  ('4. Only the server function can collect alerts',
    has_function_privilege('service_role', 'public.collect_web_alert(uuid)', 'EXECUTE')
    AND NOT has_function_privilege('authenticated', 'public.collect_web_alert(uuid)', 'EXECUTE')
    AND NOT has_function_privilege('anon', 'public.collect_web_alert(uuid)', 'EXECUTE')),
  ('5. Signed-in people can turn alerts on',
    has_function_privilege('authenticated', 'public.register_web_subscription(text, text, text)', 'EXECUTE')
    AND NOT has_function_privilege('anon', 'public.register_web_subscription(text, text, text)', 'EXECUTE'))
) AS checks (part, ok)
ORDER BY part;
