-- =============================================================================
-- NoteSpace — Supabase Database Initialization Script
-- =============================================================================
-- Run this entire script in your Supabase project's SQL Editor to set up:
--   1. Custom enum (workspace_role)
--   2. Tables (profiles, workspaces, workspace_members, folders, files)
--   3. Indexes for foreign keys & RLS performance
--   4. Auth & workspace triggers (auto-create profile & owner membership)
--   5. Private RLS helper functions
--   6. Grants & Row Level Security (RLS) policies
--   7. Secure email invite RPC (invite_workspace_member)
--   8. Supabase Realtime publication + REPLICA IDENTITY FULL
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Custom Types
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'workspace_role'
  ) THEN
    CREATE TYPE public.workspace_role AS ENUM (
      'owner',
      'read_write_delete',
      'read_write',
      'read'
    );
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  display_name text
);

CREATE TABLE IF NOT EXISTS public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  owner_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_members (
  workspace_id uuid NOT NULL REFERENCES public.workspaces (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  role public.workspace_role NOT NULL DEFAULT 'read'::public.workspace_role,
  CONSTRAINT workspace_members_pkey PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces (id) ON DELETE CASCADE,
  parent_folder_id uuid REFERENCES public.folders (id) ON DELETE CASCADE,
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces (id) ON DELETE CASCADE,
  folder_id uuid REFERENCES public.folders (id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT 'Untitled'::text,
  content jsonb DEFAULT '{}'::jsonb,
  updated_at timestamptz DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 3. Indexes (Foreign Keys & RLS Lookups)
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS workspaces_owner_id_idx
  ON public.workspaces (owner_id);

CREATE INDEX IF NOT EXISTS workspace_members_user_id_idx
  ON public.workspace_members (user_id);

CREATE INDEX IF NOT EXISTS folders_workspace_id_idx
  ON public.folders (workspace_id);

CREATE INDEX IF NOT EXISTS folders_parent_folder_id_idx
  ON public.folders (parent_folder_id);

CREATE INDEX IF NOT EXISTS files_workspace_id_idx
  ON public.files (workspace_id);

CREATE INDEX IF NOT EXISTS files_folder_id_idx
  ON public.files (folder_id);

-- -----------------------------------------------------------------------------
-- 4. Triggers (Auto-create Profile on Sign Up & Owner Membership on Workspace)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (NEW.id, NEW.email, split_part(NEW.email, '@', 1));
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.handle_new_workspace()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner');
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_workspace() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_workspace_created ON public.workspaces;
CREATE TRIGGER on_workspace_created
  AFTER INSERT ON public.workspaces
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_workspace();

-- -----------------------------------------------------------------------------
-- 5. Private RLS Helper Functions (Non-exposed Schema to Prevent Recursion)
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.is_workspace_member(p_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION private.is_workspace_owner(p_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspaces w
    WHERE w.id = p_workspace_id
      AND w.owner_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION private.shares_workspace_with(p_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members mine
    JOIN public.workspace_members theirs
      ON mine.workspace_id = theirs.workspace_id
    WHERE mine.user_id = (SELECT auth.uid())
      AND theirs.user_id = p_profile_id
  );
$$;

REVOKE EXECUTE ON FUNCTION private.is_workspace_member(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.is_workspace_owner(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.shares_workspace_with(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_workspace_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.shares_workspace_with(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 6. Grants & Row Level Security (RLS)
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.workspaces TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.workspace_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.folders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.files TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "profiles_select_own_or_teammates" ON public.profiles;
CREATE POLICY "profiles_select_own_or_teammates"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = id
    OR (SELECT private.shares_workspace_with(id))
  );

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- Workspaces policies
DROP POLICY IF EXISTS "workspaces_select_member_or_owner" ON public.workspaces;
CREATE POLICY "workspaces_select_member_or_owner"
  ON public.workspaces
  FOR SELECT
  TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = id
        AND wm.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "workspaces_insert_owner" ON public.workspaces;
CREATE POLICY "workspaces_insert_owner"
  ON public.workspaces
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "workspaces_update_owner" ON public.workspaces;
CREATE POLICY "workspaces_update_owner"
  ON public.workspaces
  FOR UPDATE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "workspaces_delete_owner" ON public.workspaces;
CREATE POLICY "workspaces_delete_owner"
  ON public.workspaces
  FOR DELETE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()));

-- Workspace members policies
DROP POLICY IF EXISTS "workspace_members_select_same_workspace" ON public.workspace_members;
CREATE POLICY "workspace_members_select_same_workspace"
  ON public.workspace_members
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT private.is_workspace_member(workspace_id))
  );

DROP POLICY IF EXISTS "workspace_members_insert_owner" ON public.workspace_members;
CREATE POLICY "workspace_members_insert_owner"
  ON public.workspace_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_workspace_owner(workspace_id))
    AND role <> 'owner'
  );

DROP POLICY IF EXISTS "workspace_members_update_owner" ON public.workspace_members;
CREATE POLICY "workspace_members_update_owner"
  ON public.workspace_members
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_workspace_owner(workspace_id))
    AND user_id <> (SELECT auth.uid())
    AND role <> 'owner'
  )
  WITH CHECK (
    (SELECT private.is_workspace_owner(workspace_id))
    AND user_id <> (SELECT auth.uid())
    AND role <> 'owner'
  );

DROP POLICY IF EXISTS "workspace_members_delete_owner_or_self" ON public.workspace_members;
CREATE POLICY "workspace_members_delete_owner_or_self"
  ON public.workspace_members
  FOR DELETE
  TO authenticated
  USING (
    ((SELECT private.is_workspace_owner(workspace_id)) AND user_id <> (SELECT auth.uid()))
    OR (user_id = (SELECT auth.uid()) AND role <> 'owner')
  );

-- Folders policies
DROP POLICY IF EXISTS "folders_select_member" ON public.folders;
CREATE POLICY "folders_select_member"
  ON public.folders
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = folders.workspace_id
        AND wm.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "folders_insert_writer" ON public.folders;
CREATE POLICY "folders_insert_writer"
  ON public.folders
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = folders.workspace_id
        AND wm.user_id = (SELECT auth.uid())
        AND wm.role IN ('owner', 'read_write_delete', 'read_write')
    )
  );

DROP POLICY IF EXISTS "folders_update_writer" ON public.folders;
CREATE POLICY "folders_update_writer"
  ON public.folders
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = folders.workspace_id
        AND wm.user_id = (SELECT auth.uid())
        AND wm.role IN ('owner', 'read_write_delete', 'read_write')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = folders.workspace_id
        AND wm.user_id = (SELECT auth.uid())
        AND wm.role IN ('owner', 'read_write_delete', 'read_write')
    )
  );

DROP POLICY IF EXISTS "folders_delete_deleter" ON public.folders;
CREATE POLICY "folders_delete_deleter"
  ON public.folders
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = folders.workspace_id
        AND wm.user_id = (SELECT auth.uid())
        AND wm.role IN ('owner', 'read_write_delete')
    )
  );

-- Files policies
DROP POLICY IF EXISTS "files_select_member" ON public.files;
CREATE POLICY "files_select_member"
  ON public.files
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = files.workspace_id
        AND wm.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "files_insert_writer" ON public.files;
CREATE POLICY "files_insert_writer"
  ON public.files
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = files.workspace_id
        AND wm.user_id = (SELECT auth.uid())
        AND wm.role IN ('owner', 'read_write_delete', 'read_write')
    )
  );

DROP POLICY IF EXISTS "files_update_writer" ON public.files;
CREATE POLICY "files_update_writer"
  ON public.files
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = files.workspace_id
        AND wm.user_id = (SELECT auth.uid())
        AND wm.role IN ('owner', 'read_write_delete', 'read_write')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = files.workspace_id
        AND wm.user_id = (SELECT auth.uid())
        AND wm.role IN ('owner', 'read_write_delete', 'read_write')
    )
  );

DROP POLICY IF EXISTS "files_delete_deleter" ON public.files;
CREATE POLICY "files_delete_deleter"
  ON public.files
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = files.workspace_id
        AND wm.user_id = (SELECT auth.uid())
        AND wm.role IN ('owner', 'read_write_delete')
    )
  );

-- -----------------------------------------------------------------------------
-- 7. Invite Workspace Member RPC (Lookup by Exact Email Without Exposing Profiles)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.invite_workspace_member(
  p_workspace_id uuid,
  p_email text,
  p_role public.workspace_role
)
RETURNS TABLE (
  workspace_id uuid,
  user_id uuid,
  role public.workspace_role,
  email text,
  display_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_caller_id uuid := auth.uid();
  v_clean_email text := lower(trim(p_email));
  v_target public.profiles%ROWTYPE;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to invite members.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.workspaces w
    WHERE w.id = p_workspace_id
      AND w.owner_id = v_caller_id
  ) THEN
    RAISE EXCEPTION 'Only the workspace owner can invite members.';
  END IF;

  IF p_role NOT IN ('read', 'read_write', 'read_write_delete') THEN
    RAISE EXCEPTION 'Invalid permission role. Choose read, read_write, or read_write_delete.';
  END IF;

  SELECT p.*
  INTO v_target
  FROM public.profiles p
  WHERE lower(p.email) = v_clean_email
  LIMIT 1;

  IF v_target.id IS NULL THEN
    RAISE EXCEPTION 'No NoteSpace account found for "%". Ask them to sign up first.', trim(p_email);
  END IF;

  IF v_target.id = v_caller_id THEN
    RAISE EXCEPTION 'You are already the owner of this workspace.';
  END IF;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (p_workspace_id, v_target.id, p_role)
  ON CONFLICT ON CONSTRAINT workspace_members_pkey
  DO UPDATE SET role = EXCLUDED.role;

  RETURN QUERY
  SELECT
    p_workspace_id,
    v_target.id,
    p_role,
    v_target.email,
    v_target.display_name;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.invite_workspace_member(uuid, text, public.workspace_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.invite_workspace_member(uuid, text, public.workspace_role) TO authenticated;

-- -----------------------------------------------------------------------------
-- 8. Supabase Realtime (Replication & Publication)
-- -----------------------------------------------------------------------------
ALTER TABLE public.workspaces REPLICA IDENTITY FULL;
ALTER TABLE public.workspace_members REPLICA IDENTITY FULL;
ALTER TABLE public.folders REPLICA IDENTITY FULL;
ALTER TABLE public.files REPLICA IDENTITY FULL;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['workspaces', 'workspace_members', 'folders', 'files']
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END;
$$;
