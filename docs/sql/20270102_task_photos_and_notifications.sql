-- EventOps: completing a task with a photo, and phone notifications for tasks.
-- Run after 20270101_tasks_and_announcements.sql. Safe to run again.
-- All or nothing. The last statement prints a pass/fail row for each part.
--
--   * The person doing a task, or its lead, can attach a photo on completing it.
--     Everyone in the organisation can see it, as with the rest of the task.
--   * Being assigned a task notifies you. Completing one notifies whoever
--     assigned it. Nobody is notified of something they did themselves.
--
-- Notifications go through Expo's push service, which passes them to Google or
-- Apple. They contain the task's title and the name of the person who acted.

BEGIN;

-- Lets the database send web requests. They go out after the change is saved.
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Who assigned and completed each task -------------------------------------------

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS completed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS completion_photo_path text;

-- Tasks from before this was recorded.
UPDATE public.tasks SET assigned_by = created_by
 WHERE assigned_by IS NULL AND assignee_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.track_task_people()
RETURNS trigger
LANGUAGE plpgsql SET search_path TO ''
AS $$
BEGIN
  IF NEW.assignee_id IS NOT NULL
    AND (TG_OP = 'INSERT' OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id)
  THEN
    NEW.assigned_by := auth.uid();
  END IF;

  IF NEW.status <> 'done' THEN
    -- Reopened tasks start again without the old completion.
    NEW.completed_by := NULL;
    NEW.completion_photo_path := NULL;
  ELSIF TG_OP = 'UPDATE' AND OLD.status <> 'done' THEN
    NEW.completed_by := auth.uid();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS track_task_people ON public.tasks;
CREATE TRIGGER track_task_people BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.track_task_people();

-- Completion photos --------------------------------------------------------------

-- Private. Files are named <organisation>/<task>/<random>.<type>.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('task-photos', 'task-photos', false, 10485760,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
ON CONFLICT (id) DO UPDATE
  SET public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

CREATE OR REPLACE FUNCTION public.can_add_task_photo(p_path text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tasks t
     WHERE t.id::text = split_part(p_path, '/', 2)
       AND t.organisation_id::text = split_part(p_path, '/', 1)
       AND public.is_org_member(t.organisation_id)
       AND (t.assignee_id = (SELECT auth.uid())
            OR public.can_manage_scope(t.organisation_id, t.event_id, t.department_id))
  );
$$;

REVOKE EXECUTE ON FUNCTION public.can_add_task_photo(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_add_task_photo(text) TO authenticated;

DROP POLICY IF EXISTS "Task photos: add" ON storage.objects;
CREATE POLICY "Task photos: add"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'task-photos' AND public.can_add_task_photo(name));

-- The subqueries follow the task rules, so only the organisation's members match.
DROP POLICY IF EXISTS "Task photos: view" ON storage.objects;
CREATE POLICY "Task photos: view"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'task-photos'
    AND (owner_id = (SELECT auth.uid())::text
         OR EXISTS (SELECT 1 FROM public.tasks t
                     WHERE t.completion_photo_path = objects.name))
  );

-- For uploads that ended up unused. A photo in use cannot be removed.
DROP POLICY IF EXISTS "Task photos: remove unused" ON storage.objects;
CREATE POLICY "Task photos: remove unused"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'task-photos'
    AND owner_id = (SELECT auth.uid())::text
    AND NOT EXISTS (SELECT 1 FROM public.tasks t
                     WHERE t.completion_photo_path = objects.name)
  );

CREATE OR REPLACE FUNCTION public.complete_task(
  p_task_id uuid,
  p_photo_path text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  -- Also checks that the caller may do this.
  PERFORM public.set_task_status(p_task_id, 'done');

  IF p_photo_path IS NOT NULL THEN
    UPDATE public.tasks
       SET completion_photo_path = p_photo_path
     WHERE id = p_task_id
       AND split_part(p_photo_path, '/', 1) = organisation_id::text
       AND split_part(p_photo_path, '/', 2) = id::text
       AND length(p_photo_path) <= 200;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'This photo belongs to another task.';
    END IF;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.complete_task(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_task(uuid, text) TO authenticated;

-- Phones to notify ---------------------------------------------------------------

-- Nobody can read this table; the functions below are the only way in.
CREATE TABLE IF NOT EXISTS public.push_tokens (
  token text PRIMARY KEY
    CHECK (token LIKE 'ExponentPushToken[%]' AND length(token) <= 200),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON public.push_tokens (user_id);
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_tokens FROM anon, authenticated;

-- A phone belongs to whoever signed in on it last.
CREATE OR REPLACE FUNCTION public.register_push_token(p_token text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You must be signed in.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.push_tokens (token, user_id)
  VALUES (p_token, auth.uid())
  ON CONFLICT (token) DO UPDATE
    SET user_id = excluded.user_id, updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_push_token(p_token text)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  DELETE FROM public.push_tokens
   WHERE token = p_token AND user_id = (SELECT auth.uid());
$$;

REVOKE EXECUTE ON FUNCTION public.register_push_token(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.remove_push_token(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_push_token(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_push_token(text) TO authenticated;

-- Task notifications -------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.notify_task_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_actor text;
  v_recipient uuid;
  v_title text;
  v_messages jsonb;
BEGIN
  SELECT nullif(trim(full_name), '') INTO v_actor
    FROM public.profiles WHERE id = auth.uid();
  v_actor := coalesce(v_actor, 'A teammate');

  IF TG_OP = 'UPDATE' AND NEW.status = 'done' AND OLD.status <> 'done' THEN
    v_recipient := coalesce(NEW.assigned_by, NEW.created_by);
    v_title := v_actor || ' completed a task';
  ELSIF NEW.status <> 'done' AND NEW.assignee_id IS NOT NULL
    AND (TG_OP = 'INSERT' OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id)
  THEN
    v_recipient := NEW.assignee_id;
    v_title := v_actor || ' assigned you '
      || CASE WHEN NEW.priority = 'urgent' THEN 'an urgent task' ELSE 'a task' END;
  END IF;

  IF v_recipient IS NULL OR v_recipient = auth.uid() THEN
    RETURN NULL;
  END IF;

  -- Whoever assigned it may have left the organisation since.
  SELECT jsonb_agg(jsonb_build_object(
           'to', p.token,
           'title', v_title,
           'body', NEW.title,
           'sound', 'default',
           'priority', 'high',
           'channelId', 'tasks',
           'data', jsonb_build_object(
             'taskId', NEW.id, 'organisationId', NEW.organisation_id)))
    INTO v_messages
    FROM public.push_tokens p
    JOIN public.organisation_members m
      ON m.user_id = p.user_id AND m.organisation_id = NEW.organisation_id
   WHERE p.user_id = v_recipient;

  IF v_messages IS NOT NULL THEN
    PERFORM net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := v_messages
    );
  END IF;

  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- A notification problem must never stop the task itself from saving.
  RAISE WARNING 'Task notification failed: %', SQLERRM;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.notify_task_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS notify_task_change ON public.tasks;
CREATE TRIGGER notify_task_change AFTER INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.notify_task_change();

COMMIT;

-- Check: every row should say PASS.
SELECT part, CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result
FROM (VALUES
  ('1. Photos are stored privately',
    EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'task-photos' AND NOT public)
    AND (SELECT relrowsecurity FROM pg_class WHERE oid = 'storage.objects'::regclass)),
  ('2. Photo access rules are on',
    (SELECT count(*) = 3 FROM pg_policies
      WHERE schemaname = 'storage' AND tablename = 'objects'
        AND policyname LIKE 'Task photos:%')),
  ('3. Nobody can fake who assigned or completed a task',
    NOT has_column_privilege('authenticated', 'public.tasks', 'assigned_by', 'UPDATE')
    AND NOT has_column_privilege('authenticated', 'public.tasks', 'completed_by', 'UPDATE')
    AND NOT has_column_privilege('authenticated', 'public.tasks', 'completion_photo_path', 'UPDATE')),
  ('4. Nobody can read the list of phones',
    NOT has_table_privilege('authenticated', 'public.push_tokens', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.push_tokens', 'SELECT')),
  ('5. Task notifications are on',
    EXISTS (SELECT 1 FROM pg_trigger
             WHERE tgrelid = 'public.tasks'::regclass AND tgname = 'notify_task_change')
    AND to_regnamespace('net') IS NOT NULL)
) AS checks (part, ok)
ORDER BY part;
