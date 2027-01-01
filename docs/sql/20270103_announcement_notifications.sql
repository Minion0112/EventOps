-- EventOps: phone notifications for announcements.
-- Run after 20270102_task_photos_and_notifications.sql. Safe to run again.
-- All or nothing. The last statement prints a pass/fail row for each part.
--
-- Posting an announcement notifies the people it is addressed to, except its
-- author. Owners and admins can read every announcement, but are only notified
-- of those addressed to them.
--
-- As with tasks, notifications go through Expo's push service and then Google or
-- Apple. They contain the title and the start of the message.

BEGIN;

CREATE OR REPLACE FUNCTION public.notify_announcement()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_urgent boolean := NEW.priority = 'urgent';
  v_body text := trim(NEW.body);
  v_author text;
  v_messages jsonb;
BEGIN
  IF v_body = '' THEN
    SELECT nullif(trim(full_name), '') INTO v_author
      FROM public.profiles WHERE id = NEW.created_by;
    v_body := 'Posted by ' || coalesce(v_author, 'a teammate');
  ELSIF length(v_body) > 150 THEN
    v_body := left(v_body, 149) || '…';
  END IF;

  -- Expo accepts at most 100 messages in one request.
  FOR v_messages IN
    WITH phones AS (
      SELECT p.token, (row_number() OVER (ORDER BY p.token) - 1) / 100 AS batch
        FROM public.push_tokens p
        JOIN public.organisation_members m
          ON m.user_id = p.user_id AND m.organisation_id = NEW.organisation_id
       WHERE p.user_id IS DISTINCT FROM NEW.created_by
         AND (NEW.department_id IS NULL OR EXISTS (
               SELECT 1 FROM public.department_members d
                WHERE d.department_id = NEW.department_id AND d.user_id = p.user_id))
         AND (NEW.event_id IS NULL OR EXISTS (
               SELECT 1 FROM public.event_members e
                WHERE e.event_id = NEW.event_id AND e.user_id = p.user_id))
    )
    SELECT jsonb_agg(jsonb_build_object(
             'to', token,
             'title', CASE WHEN v_urgent THEN 'Urgent: ' ELSE '' END || NEW.title,
             'body', v_body,
             'sound', 'default',
             'priority', 'high',
             'channelId', CASE WHEN v_urgent THEN 'urgent' ELSE 'announcements' END,
             'data', jsonb_build_object(
               'announcementId', NEW.id, 'organisationId', NEW.organisation_id)))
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
  -- A notification problem must never stop the announcement from being posted.
  RAISE WARNING 'Announcement notification failed: %', SQLERRM;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.notify_announcement() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS notify_announcement ON public.announcements;
CREATE TRIGGER notify_announcement AFTER INSERT ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.notify_announcement();

COMMIT;

-- Check: every row should say PASS.
SELECT part, CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result
FROM (VALUES
  ('1. Announcement notifications are on',
    EXISTS (SELECT 1 FROM pg_trigger
             WHERE tgrelid = 'public.announcements'::regclass
               AND tgname = 'notify_announcement' AND tgenabled = 'O')),
  ('2. Nobody can send them directly',
    NOT has_function_privilege('authenticated', 'public.notify_announcement()', 'EXECUTE')
    AND NOT has_function_privilege('anon', 'public.notify_announcement()', 'EXECUTE')),
  ('3. Task notifications are still on',
    EXISTS (SELECT 1 FROM pg_trigger
             WHERE tgrelid = 'public.tasks'::regclass AND tgname = 'notify_task_change'))
) AS checks (part, ok)
ORDER BY part;
