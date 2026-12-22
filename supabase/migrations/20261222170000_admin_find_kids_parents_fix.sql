-- Fix admin_find_kids_parents profile join.
-- public.profiles has its own surrogate id; the auth user is referenced
-- by profiles.user_id (UNIQUE REFERENCES auth.users). Joining on
-- p.id = u.id never matched, so full_name was always NULL and searching
-- parents by name returned nothing (email search still worked).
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
  LEFT JOIN public.profiles p ON p.user_id = u.id
  LEFT JOIN public.kids_parent_settings s ON s.parent_id = u.id
  WHERE p_query IS NOT NULL AND length(trim(p_query)) >= 3
    AND (u.email ILIKE '%' || trim(p_query) || '%' OR p.full_name ILIKE '%' || trim(p_query) || '%')
  ORDER BY u.email
  LIMIT 20;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_find_kids_parents(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_find_kids_parents(text) TO authenticated, service_role;
