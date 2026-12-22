-- Admin-assisted Kids parent PIN reset (Brian, 2026-12-22).
-- NO master code: an admin (server-verified via has_role) can only
-- invalidate a parent's PIN and force them to set a new one on next
-- Parent Hub entry. The admin never sees or chooses the new PIN.
-- Every reset is audit-logged.

ALTER TABLE public.kids_parent_settings
  ADD COLUMN IF NOT EXISTS pin_reset_required boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.kids_pin_reset_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  parent_id uuid NOT NULL,
  parent_email text,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.kids_pin_reset_audit ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins read kids pin reset audit" ON public.kids_pin_reset_audit;
CREATE POLICY "admins read kids pin reset audit" ON public.kids_pin_reset_audit
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE OR REPLACE FUNCTION public.kids_pin_reset_required()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT COALESCE((
    SELECT pin_reset_required FROM public.kids_parent_settings
    WHERE parent_id = (select auth.uid())
  ), false);
$$;

-- set_kids_parent_pin: allow setting without old PIN only when an admin
-- reset is pending (or first-time setup, as before); clears the flag.
CREATE OR REPLACE FUNCTION public.set_kids_parent_pin(p_pin text, p_old_pin text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp AS $$
DECLARE v_settings public.kids_parent_settings; v_attempts integer;
BEGIN
  IF (select auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in as the parent'; END IF;
  IF p_pin IS NULL OR p_pin !~ '^\d{4,6}$' THEN RAISE EXCEPTION 'Choose a 4 to 6 digit parent PIN'; END IF;
  SELECT * INTO v_settings FROM public.kids_parent_settings
    WHERE parent_id = (select auth.uid()) FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.kids_parent_settings (parent_id, pin_hash, failed_attempts, locked_until, pin_reset_required, updated_at)
    VALUES ((select auth.uid()), crypt(p_pin, gen_salt('bf')), 0, NULL, false, now());
    RETURN true;
  END IF;
  IF v_settings.pin_reset_required THEN
    UPDATE public.kids_parent_settings
    SET pin_hash = crypt(p_pin, gen_salt('bf')),
        failed_attempts = 0, locked_until = NULL, pin_reset_required = false, updated_at = now()
    WHERE parent_id = (select auth.uid());
    RETURN true;
  END IF;
  IF v_settings.locked_until IS NOT NULL AND v_settings.locked_until > now() THEN
    RETURN false;
  END IF;
  IF p_old_pin IS NULL OR crypt(p_old_pin, v_settings.pin_hash) <> v_settings.pin_hash THEN
    v_attempts := CASE WHEN v_settings.locked_until IS NOT NULL THEN 1
                       ELSE v_settings.failed_attempts + 1 END;
    UPDATE public.kids_parent_settings
    SET failed_attempts = CASE WHEN v_attempts >= 5 THEN 0 ELSE v_attempts END,
        locked_until = CASE WHEN v_attempts >= 5 THEN now() + interval '5 minutes' ELSE NULL END,
        updated_at = now()
    WHERE parent_id = (select auth.uid());
    RETURN false;
  END IF;
  UPDATE public.kids_parent_settings
  SET pin_hash = crypt(p_pin, gen_salt('bf')),
      failed_attempts = 0, locked_until = NULL, updated_at = now()
  WHERE parent_id = (select auth.uid());
  RETURN true;
END;
$$;

-- verify: a pending admin reset means the old PIN no longer works.
CREATE OR REPLACE FUNCTION public.verify_kids_parent_pin(p_pin text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp AS $$
DECLARE v_settings public.kids_parent_settings; v_attempts integer;
BEGIN
  IF (select auth.uid()) IS NULL OR p_pin IS NULL OR p_pin !~ '^\d{4,6}$' THEN RETURN false; END IF;
  SELECT * INTO v_settings FROM public.kids_parent_settings
    WHERE parent_id = (select auth.uid()) FOR UPDATE;
  IF NOT FOUND OR v_settings.pin_reset_required THEN RETURN false; END IF;
  IF v_settings.locked_until IS NOT NULL AND v_settings.locked_until > now() THEN
    RETURN false;
  END IF;
  IF crypt(p_pin, v_settings.pin_hash) = v_settings.pin_hash THEN
    UPDATE public.kids_parent_settings
    SET failed_attempts = 0, locked_until = NULL, updated_at = now()
    WHERE parent_id = (select auth.uid());
    RETURN true;
  END IF;
  v_attempts := CASE WHEN v_settings.locked_until IS NOT NULL THEN 1
                     ELSE v_settings.failed_attempts + 1 END;
  UPDATE public.kids_parent_settings
  SET failed_attempts = CASE WHEN v_attempts >= 5 THEN 0 ELSE v_attempts END,
      locked_until = CASE WHEN v_attempts >= 5 THEN now() + interval '5 minutes' ELSE NULL END,
      updated_at = now()
  WHERE parent_id = (select auth.uid());
  RETURN false;
END;
$$;

-- Admin: find parent accounts (email/name search). No child PII.
CREATE OR REPLACE FUNCTION public.admin_find_kids_parents(p_query text)
RETURNS TABLE (parent_id uuid, email text, full_name text, has_pin boolean, pin_reset_required boolean, kid_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT (select public.has_role((select auth.uid()), 'admin'::public.app_role)) THEN
    RAISE EXCEPTION 'Admin only';
  END IF;
  RETURN QUERY
  SELECT u.id, u.email::text, p.full_name,
         s.parent_id IS NOT NULL,
         COALESCE(s.pin_reset_required, false),
         (SELECT count(*) FROM public.kid_profiles k WHERE k.parent_id = u.id)
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  LEFT JOIN public.kids_parent_settings s ON s.parent_id = u.id
  WHERE p_query IS NOT NULL AND length(trim(p_query)) >= 3
    AND (u.email ILIKE '%' || trim(p_query) || '%' OR p.full_name ILIKE '%' || trim(p_query) || '%')
  ORDER BY u.email
  LIMIT 20;
END;
$$;

-- Admin: invalidate a parent's PIN + force new PIN + audit log.
CREATE OR REPLACE FUNCTION public.admin_reset_kids_pin(p_parent_id uuid, p_reason text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp AS $$
DECLARE v_email text;
BEGIN
  IF NOT (select public.has_role((select auth.uid()), 'admin'::public.app_role)) THEN
    RAISE EXCEPTION 'Admin only';
  END IF;
  SELECT email INTO v_email FROM auth.users WHERE id = p_parent_id;
  IF v_email IS NULL THEN RAISE EXCEPTION 'Parent account not found'; END IF;
  INSERT INTO public.kids_parent_settings (parent_id, pin_hash, failed_attempts, locked_until, pin_reset_required, updated_at)
  VALUES (p_parent_id, crypt(encode(gen_random_bytes(24), 'hex'), gen_salt('bf')), 0, NULL, true, now())
  ON CONFLICT (parent_id) DO UPDATE
    SET pin_hash = crypt(encode(gen_random_bytes(24), 'hex'), gen_salt('bf')),
        failed_attempts = 0, locked_until = NULL, pin_reset_required = true, updated_at = now();
  INSERT INTO public.kids_pin_reset_audit (admin_id, parent_id, parent_email, reason)
  VALUES ((select auth.uid()), p_parent_id, v_email, nullif(trim(coalesce(p_reason, '')), ''));
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.kids_pin_reset_required() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_find_kids_parents(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_reset_kids_pin(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kids_pin_reset_required() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_find_kids_parents(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_reset_kids_pin(uuid, text) TO authenticated, service_role;
