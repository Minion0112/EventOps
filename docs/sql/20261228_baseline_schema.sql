-- EventOps database baseline: the live Supabase "public" schema as of 2026-12-28.
--
-- Generated from the project's own catalog, so it already includes
-- 20261216_invitations_rpc.sql. Do NOT run it against the live project, where
-- all of this exists. Tested on an empty Postgres 17 with stand-ins for the
-- roles, auth schema and extensions that Supabase provides.

-- ======================================================================
-- Tables
-- ======================================================================

CREATE TABLE public.event_members (
  id uuid not null default gen_random_uuid(),
  event_id uuid not null,
  organisation_id uuid not null,
  user_id uuid not null,
  role text not null default 'volunteer'::text,
  joined_at timestamp with time zone not null default now()
);
ALTER TABLE public.event_members ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.events (
  id uuid not null default gen_random_uuid(),
  organisation_id uuid not null,
  name text not null,
  description text,
  venue text,
  start_date timestamp with time zone,
  end_date timestamp with time zone,
  status text not null default 'draft'::text,
  created_by uuid not null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.invitations (
  id uuid not null default gen_random_uuid(),
  organisation_id uuid not null,
  event_id uuid,
  invited_email text not null,
  invited_by uuid not null,
  token_hash text not null,
  status text not null default 'pending'::text,
  expires_at timestamp with time zone not null,
  accepted_at timestamp with time zone,
  accepted_by uuid,
  created_at timestamp with time zone not null default now()
);
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.organisation_members (
  id uuid not null default gen_random_uuid(),
  organisation_id uuid not null,
  user_id uuid not null,
  role text not null default 'member'::text,
  joined_at timestamp with time zone not null default now()
);
ALTER TABLE public.organisation_members ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.organisations (
  id uuid not null default gen_random_uuid(),
  name text not null,
  description text,
  created_by uuid not null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);
ALTER TABLE public.organisations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.profiles (
  id uuid not null,
  full_name text,
  avatar_url text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  email text
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.voice_channels (
  id uuid not null default gen_random_uuid(),
  organisation_id uuid not null,
  name text not null,
  channel_type text not null,
  description text,
  created_by uuid not null,
  is_active boolean not null default true,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);
ALTER TABLE public.voice_channels ENABLE ROW LEVEL SECURITY;

-- ======================================================================
-- Constraints (foreign keys last)
-- ======================================================================

ALTER TABLE public.event_members ADD CONSTRAINT event_members_event_id_user_id_key UNIQUE (event_id, user_id);

ALTER TABLE public.event_members ADD CONSTRAINT event_members_pkey PRIMARY KEY (id);

ALTER TABLE public.event_members ADD CONSTRAINT event_members_role_check CHECK ((role = ANY (ARRAY['event_admin'::text, 'team_lead'::text, 'volunteer'::text])));

ALTER TABLE public.events ADD CONSTRAINT events_check CHECK (((start_date IS NULL) OR (end_date IS NULL) OR (end_date >= start_date)));

ALTER TABLE public.events ADD CONSTRAINT events_id_organisation_id_key UNIQUE (id, organisation_id);

ALTER TABLE public.events ADD CONSTRAINT events_pkey PRIMARY KEY (id);

ALTER TABLE public.events ADD CONSTRAINT events_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'upcoming'::text, 'live'::text, 'completed'::text, 'cancelled'::text])));

ALTER TABLE public.invitations ADD CONSTRAINT invitations_check CHECK ((((accepted_at IS NULL) AND (accepted_by IS NULL)) OR ((accepted_at IS NOT NULL) AND (accepted_by IS NOT NULL))));

ALTER TABLE public.invitations ADD CONSTRAINT invitations_invited_email_check CHECK ((invited_email = lower(TRIM(BOTH FROM invited_email))));

ALTER TABLE public.invitations ADD CONSTRAINT invitations_pkey PRIMARY KEY (id);

ALTER TABLE public.invitations ADD CONSTRAINT invitations_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text, 'revoked'::text, 'expired'::text])));

ALTER TABLE public.invitations ADD CONSTRAINT invitations_token_hash_key UNIQUE (token_hash);

ALTER TABLE public.organisation_members ADD CONSTRAINT organisation_members_organisation_id_user_id_key UNIQUE (organisation_id, user_id);

ALTER TABLE public.organisation_members ADD CONSTRAINT organisation_members_pkey PRIMARY KEY (id);

ALTER TABLE public.organisation_members ADD CONSTRAINT organisation_members_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'admin'::text, 'member'::text])));

ALTER TABLE public.organisations ADD CONSTRAINT organisations_pkey PRIMARY KEY (id);

ALTER TABLE public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);

ALTER TABLE public.voice_channels ADD CONSTRAINT voice_channels_name_check CHECK (((length(TRIM(BOTH FROM name)) >= 1) AND (length(TRIM(BOTH FROM name)) <= 60)));

ALTER TABLE public.voice_channels ADD CONSTRAINT voice_channels_organisation_name_unique UNIQUE (organisation_id, name);

ALTER TABLE public.voice_channels ADD CONSTRAINT voice_channels_pkey PRIMARY KEY (id);

ALTER TABLE public.voice_channels ADD CONSTRAINT voice_channels_type_check CHECK ((channel_type = ANY (ARRAY['department'::text, 'custom'::text])));

ALTER TABLE public.event_members ADD CONSTRAINT event_members_event_id_organisation_id_fkey FOREIGN KEY (event_id, organisation_id) REFERENCES events(id, organisation_id) ON DELETE CASCADE;

ALTER TABLE public.event_members ADD CONSTRAINT event_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.events ADD CONSTRAINT events_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);

ALTER TABLE public.events ADD CONSTRAINT events_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES organisations(id) ON DELETE CASCADE;

ALTER TABLE public.invitations ADD CONSTRAINT invitations_accepted_by_fkey FOREIGN KEY (accepted_by) REFERENCES auth.users(id);

ALTER TABLE public.invitations ADD CONSTRAINT invitations_event_id_organisation_id_fkey FOREIGN KEY (event_id, organisation_id) REFERENCES events(id, organisation_id) ON DELETE CASCADE;

ALTER TABLE public.invitations ADD CONSTRAINT invitations_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES auth.users(id);

ALTER TABLE public.invitations ADD CONSTRAINT invitations_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES organisations(id) ON DELETE CASCADE;

ALTER TABLE public.organisation_members ADD CONSTRAINT organisation_members_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES organisations(id) ON DELETE CASCADE;

ALTER TABLE public.organisation_members ADD CONSTRAINT organisation_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.organisations ADD CONSTRAINT organisations_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);

ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.voice_channels ADD CONSTRAINT voice_channels_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);

-- ======================================================================
-- Indexes (excluding those created by constraints)
-- ======================================================================

CREATE INDEX idx_event_members_organisation ON public.event_members USING btree (organisation_id);

CREATE INDEX idx_event_members_user ON public.event_members USING btree (user_id);

CREATE INDEX idx_events_organisation ON public.events USING btree (organisation_id);

CREATE INDEX idx_invitations_email ON public.invitations USING btree (invited_email);

CREATE INDEX idx_invitations_organisation ON public.invitations USING btree (organisation_id);

CREATE INDEX idx_invitations_pending_expiry ON public.invitations USING btree (expires_at) WHERE (status = 'pending'::text);

CREATE INDEX idx_org_members_user ON public.organisation_members USING btree (user_id);

CREATE INDEX idx_voice_channels_organisation ON public.voice_channels USING btree (organisation_id);

CREATE UNIQUE INDEX idx_invitations_unique_pending_org_email ON public.invitations USING btree (organisation_id, invited_email) WHERE ((status = 'pending'::text) AND (event_id IS NULL));

-- ======================================================================
-- Functions
-- ======================================================================

CREATE OR REPLACE FUNCTION public.accept_invitation(p_invitation_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.create_default_voice_channels()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
    INSERT INTO public.voice_channels (
        organisation_id,
        name,
        channel_type,
        created_by
    )
    VALUES
        (NEW.id, 'Security', 'department', NEW.created_by),
        (NEW.id, 'Marketing', 'department', NEW.created_by),
        (NEW.id, 'Logistics', 'department', NEW.created_by),
        (NEW.id, 'Operations', 'department', NEW.created_by),
        (NEW.id, 'Technical', 'department', NEW.created_by)
    ON CONFLICT (organisation_id, name) DO NOTHING;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_organisation(p_name text, p_description text DEFAULT NULL::text)
 RETURNS organisations
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    current_user_id UUID;
    new_organisation public.organisations;
BEGIN
    -- Verify authentication
    current_user_id := auth.uid();

    IF current_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    -- Validate organisation name
    IF p_name IS NULL OR TRIM(p_name) = '' THEN
        RAISE EXCEPTION 'Organisation name is required';
    END IF;

    -- Create organisation
    INSERT INTO public.organisations (
        name,
        description,
        created_by
    )
    VALUES (
        TRIM(p_name),
        NULLIF(TRIM(p_description), ''),
        current_user_id
    )
    RETURNING * INTO new_organisation;

    -- Assign creator as owner
    INSERT INTO public.organisation_members (
        organisation_id,
        user_id,
        role
    )
    VALUES (
        new_organisation.id,
        current_user_id,
        'owner'
    );

    RETURN new_organisation;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.create_organisation(text, text) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.create_organisation_invitation(p_organisation_id uuid, p_email text)
 RETURNS invitations
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.decline_invitation(p_invitation_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.delete_organisation(p_organisation_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    current_user_id UUID;
BEGIN
    current_user_id := auth.uid();

    IF current_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT public.has_org_role(
        p_organisation_id,
        ARRAY['owner']
    ) THEN
        RAISE EXCEPTION
            'Only organisation owners can delete an organisation.'
            USING ERRCODE = '42501';
    END IF;

    DELETE FROM public.organisations
    WHERE id = p_organisation_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Organisation not found.';
    END IF;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.delete_organisation(uuid) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.get_my_invitations()
 RETURNS TABLE(id uuid, organisation_id uuid, organisation_name text, organisation_description text, invited_email text, invited_by uuid, invited_by_name text, invited_by_email text, status text, expires_at timestamp with time zone, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.get_organisation_invitations(p_organisation_id uuid)
 RETURNS TABLE(id uuid, organisation_id uuid, invited_email text, invited_by uuid, status text, expires_at timestamp with time zone, accepted_at timestamp with time zone, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
    INSERT INTO public.profiles (
        id,
        full_name,
        email,
        avatar_url
    )
    VALUES (
        NEW.id,
        COALESCE(
            NEW.raw_user_meta_data ->> 'full_name',
            NEW.raw_user_meta_data ->> 'name'
        ),
        NEW.email,
        COALESCE(
            NEW.raw_user_meta_data ->> 'avatar_url',
            NEW.raw_user_meta_data ->> 'picture'
        )
    )
    ON CONFLICT (id) DO UPDATE
    SET
        email = EXCLUDED.email,
        updated_at = NOW();

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.has_event_role(target_event_id uuid, allowed_roles text[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.event_members
        WHERE event_id = target_event_id
          AND user_id = (SELECT auth.uid())
          AND role = ANY(allowed_roles)
    );
$function$;
REVOKE EXECUTE ON FUNCTION public.has_event_role(uuid, text[]) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.has_org_role(org_id uuid, allowed_roles text[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.organisation_members
        WHERE organisation_id = org_id
          AND user_id = (SELECT auth.uid())
          AND role = ANY(allowed_roles)
    );
$function$;
REVOKE EXECUTE ON FUNCTION public.has_org_role(uuid, text[]) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.is_event_member(target_event_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.event_members
        WHERE event_id = target_event_id
          AND user_id = (SELECT auth.uid())
    );
$function$;
REVOKE EXECUTE ON FUNCTION public.is_event_member(uuid) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.is_org_creator(org_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.organisations
        WHERE id = org_id
          AND created_by = (SELECT auth.uid())
    );
$function$;
REVOKE EXECUTE ON FUNCTION public.is_org_creator(uuid) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.is_org_member(org_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.organisation_members
        WHERE organisation_id = org_id
          AND user_id = (SELECT auth.uid())
    );
$function$;
REVOKE EXECUTE ON FUNCTION public.is_org_member(uuid) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.prevent_organisation_delete_with_events()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.events
        WHERE organisation_id = OLD.id
    ) THEN
        RAISE EXCEPTION
            'Cannot delete this organisation because it contains events. Delete its events first.'
            USING ERRCODE = '23503';
    END IF;

    RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.revoke_invitation(p_invitation_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

-- ======================================================================
-- Access policies
-- ======================================================================

CREATE POLICY "Event members can view event memberships" ON public.event_members
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((is_event_member(event_id) OR has_org_role(organisation_id, ARRAY['owner'::text, 'admin'::text])));

CREATE POLICY "Organisation admins can create events" ON public.events
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((created_by = ( SELECT auth.uid() AS uid)) AND has_org_role(organisation_id, ARRAY['owner'::text, 'admin'::text])));

CREATE POLICY "Organisation admins can update events" ON public.events
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (has_org_role(organisation_id, ARRAY['owner'::text, 'admin'::text]))
  WITH CHECK (has_org_role(organisation_id, ARRAY['owner'::text, 'admin'::text]));

CREATE POLICY "Organisation members can view events" ON public.events
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (is_org_member(organisation_id));

CREATE POLICY "Organisation owners can delete events" ON public.events
  AS PERMISSIVE FOR DELETE TO authenticated
  USING (has_org_role(organisation_id, ARRAY['owner'::text]));

CREATE POLICY "Organisation admins can view invitations" ON public.invitations
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (has_org_role(organisation_id, ARRAY['owner'::text, 'admin'::text]));

CREATE POLICY "Creators can add themselves as initial owner" ON public.organisation_members
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (role = 'owner'::text) AND is_org_creator(organisation_id)));

CREATE POLICY "Organisation members can view memberships" ON public.organisation_members
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (is_org_member(organisation_id));

CREATE POLICY "Members and creators can view organisations" ON public.organisations
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((is_org_member(id) OR (created_by = ( SELECT auth.uid() AS uid))));

CREATE POLICY "Only owners can delete organisations" ON public.organisations
  AS PERMISSIVE FOR DELETE TO authenticated
  USING (has_org_role(id, ARRAY['owner'::text]));

CREATE POLICY "Organisation admins can update organisations" ON public.organisations
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (has_org_role(id, ARRAY['owner'::text, 'admin'::text]))
  WITH CHECK (has_org_role(id, ARRAY['owner'::text, 'admin'::text]));

CREATE POLICY "Users can create organisations" ON public.organisations
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK ((created_by = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Users can create their own profile" ON public.profiles
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK ((id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Users can update their own profile" ON public.profiles
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING ((id = ( SELECT auth.uid() AS uid)))
  WITH CHECK ((id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Users can view their own profile" ON public.profiles
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Organisation admins can create voice channels" ON public.voice_channels
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((created_by = ( SELECT auth.uid() AS uid)) AND has_org_role(organisation_id, ARRAY['owner'::text, 'admin'::text])));

CREATE POLICY "Organisation admins can delete voice channels" ON public.voice_channels
  AS PERMISSIVE FOR DELETE TO authenticated
  USING (has_org_role(organisation_id, ARRAY['owner'::text, 'admin'::text]));

CREATE POLICY "Organisation admins can update voice channels" ON public.voice_channels
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (has_org_role(organisation_id, ARRAY['owner'::text, 'admin'::text]))
  WITH CHECK (has_org_role(organisation_id, ARRAY['owner'::text, 'admin'::text]));

CREATE POLICY "Organisation members can view voice channels" ON public.voice_channels
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (is_org_member(organisation_id));

-- ======================================================================
-- Triggers
-- ======================================================================

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER prevent_organisation_delete_with_events BEFORE DELETE ON public.organisations FOR EACH ROW EXECUTE FUNCTION public.prevent_organisation_delete_with_events();

CREATE TRIGGER trigger_create_default_voice_channels AFTER INSERT ON public.organisations FOR EACH ROW EXECUTE FUNCTION public.create_default_voice_channels();

-- ======================================================================
-- Grants
-- ======================================================================

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.event_members TO anon;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.event_members TO authenticated;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.events TO anon;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.events TO authenticated;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.invitations TO anon;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.invitations TO authenticated;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.organisation_members TO anon;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.organisation_members TO authenticated;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.organisations TO anon;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.organisations TO authenticated;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.profiles TO anon;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.profiles TO authenticated;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.voice_channels TO anon;

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.voice_channels TO authenticated;
