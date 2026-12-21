-- Security hardening (2026-12-21 audit: C1, H1, H4, mediums).
-- Canonical migration source is supabase/migrations/; drizzle/migrations/ is
-- legacy reference only and must not be applied on top of this chain.
--
-- OPERATOR AUDIT (run manually in the SQL editor after deploying; nothing
-- below auto-revokes roles because legitimate employers/admins must be
-- confirmed first):
--
--   -- Who currently holds a privileged role, and does the profile agree?
--   SELECT ur.user_id, ur.role, p.full_name, p.role AS profile_role,
--          u.email, u.created_at
--   FROM public.user_roles ur
--   LEFT JOIN public.profiles p ON p.user_id = ur.user_id
--   LEFT JOIN auth.users u ON u.id = ur.user_id
--   WHERE ur.role IN ('admin', 'employer')
--   ORDER BY ur.role, u.created_at;
--
--   -- Revoke a rogue role (repeat per confirmed-rogue user_id):
--   DELETE FROM public.user_roles
--    WHERE user_id = '<user-uuid>' AND role IN ('admin', 'employer');
--   UPDATE public.profiles SET role = 'job_seeker'
--    WHERE user_id = '<user-uuid>';
--   -- Then rotate ADMIN_ACCESS_CODE / EMPLOYER_ACCESS_CODE (see SECURITY.md)
--   -- and force sign-out for affected accounts in Auth > Users.
--
--   -- Validate the NOT VALID constraints below once legacy rows are clean:
--   ALTER TABLE public.applications VALIDATE CONSTRAINT applications_status_check;
--   ALTER TABLE public.contact_messages VALIDATE CONSTRAINT contact_messages_shape_check;
--   ALTER TABLE public.newsletter_subscribers VALIDATE CONSTRAINT newsletter_subscribers_email_check;
--   ALTER TABLE public.reviews VALIDATE CONSTRAINT reviews_shape_check;

-- ---------------------------------------------------------------------------
-- C1: signup must never copy a user-supplied role. Every new account starts
-- as job_seeker; employer/admin are granted afterwards by the access-code
-- Edge Functions (service role) or by an existing admin.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, role)
  VALUES (
    NEW.id,
    left(COALESCE(NEW.raw_user_meta_data->>'full_name', ''), 200),
    'job_seeker'::public.app_role
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'job_seeker'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- H4: profiles.role is server-owned. Non-admin authenticated users cannot
-- insert a profile with, or change their profile to, a privileged role.
-- Service-role callers (auth.uid() IS NULL: account-auth, admin-access-login,
-- google-auth) and admins are unaffected.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.role := 'job_seeker'::public.app_role;
  ELSE
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Profile role can only be changed by an administrator'
        USING ERRCODE = '42501';
    END IF;
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Profile owner cannot be changed'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_profile_role ON public.profiles;
CREATE TRIGGER guard_profile_role
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role();

-- ---------------------------------------------------------------------------
-- H4: jobs.is_verified is admin-only; job ownership cannot be transferred
-- by the employer. (Insert/update role checks live in the RLS migration.)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_job_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_verified := false;
  ELSE
    IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
      RAISE EXCEPTION 'Only an administrator can change job verification'
        USING ERRCODE = '42501';
    END IF;
    IF NEW.employer_id IS DISTINCT FROM OLD.employer_id THEN
      RAISE EXCEPTION 'Job owner cannot be changed'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_job_verification ON public.jobs;
CREATE TRIGGER guard_job_verification
  BEFORE INSERT OR UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.guard_job_verification();

-- ---------------------------------------------------------------------------
-- H4: application status is employer/admin-owned. Applicants insert as
-- 'pending' with no employer feedback; only the owning employer (or admin /
-- service role) may move status. Applicants may only withdraw.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_application_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_job_owner boolean;
BEGIN
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
    NEW.employer_feedback := NULL;
    NEW.employer_contact_info := NULL;
    RETURN NEW;
  END IF;

  IF NEW.applicant_id IS DISTINCT FROM OLD.applicant_id
     OR NEW.job_id IS DISTINCT FROM OLD.job_id THEN
    RAISE EXCEPTION 'Application applicant and job cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  -- Applicant-submitted content is immutable after submission for everyone
  -- except admins/service role (handled above).
  IF NEW.applicant_email IS DISTINCT FROM OLD.applicant_email
     OR NEW.cover_letter IS DISTINCT FROM OLD.cover_letter
     OR NEW.resume_url IS DISTINCT FROM OLD.resume_url
     OR NEW.cv_url IS DISTINCT FROM OLD.cv_url
     OR NEW.cover_letter_url IS DISTINCT FROM OLD.cover_letter_url
     OR NEW.recommendation_letter_url IS DISTINCT FROM OLD.recommendation_letter_url
     OR NEW.phone IS DISTINCT FROM OLD.phone THEN
    RAISE EXCEPTION 'Submitted application details cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.jobs j
    WHERE j.id = OLD.job_id AND j.employer_id = auth.uid()
  ) INTO v_is_job_owner;

  IF v_is_job_owner THEN
    RETURN NEW;
  END IF;

  -- Applicant (or anyone else who somehow passes RLS): no employer fields,
  -- and the only permitted status transition is withdrawal.
  IF NEW.employer_feedback IS DISTINCT FROM OLD.employer_feedback
     OR NEW.employer_contact_info IS DISTINCT FROM OLD.employer_contact_info THEN
    RAISE EXCEPTION 'Employer feedback can only be set by the employer'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND lower(NEW.status) <> 'withdrawn' THEN
    RAISE EXCEPTION 'Application status can only be changed by the employer'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_application_status ON public.applications;
CREATE TRIGGER guard_application_status
  BEFORE INSERT OR UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.guard_application_status();

DO $$ BEGIN
  ALTER TABLE public.applications
    ADD CONSTRAINT applications_status_check
    CHECK (lower(status) IN (
      'pending', 'reviewing', 'reviewed', 'shortlisted',
      'hired', 'accepted', 'rejected', 'withdrawn'
    )) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ---------------------------------------------------------------------------
-- Medium: anonymous-insert tables get shape validation so they cannot be
-- used as unbounded spam/storage. NOT VALID = enforced for new rows without
-- failing the migration on legacy rows (validate later; see header).
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  ALTER TABLE public.contact_messages
    ADD CONSTRAINT contact_messages_shape_check CHECK (
      char_length(btrim(name)) BETWEEN 1 AND 120
      AND char_length(email) BETWEEN 3 AND 320
      AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
      AND (subject IS NULL OR char_length(subject) <= 200)
      AND char_length(btrim(message)) BETWEEN 1 AND 5000
    ) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Newsletter: per-subscriber unsubscribe token + opt-out timestamp. The
-- token is always server-generated (trigger below) so a subscriber cannot
-- choose/guess another subscriber's token at insert time.
ALTER TABLE public.newsletter_subscribers
  ADD COLUMN IF NOT EXISTS unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS unsubscribed_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS newsletter_subscribers_unsubscribe_token_idx
  ON public.newsletter_subscribers (unsubscribe_token);

DO $$ BEGIN
  ALTER TABLE public.newsletter_subscribers
    ADD CONSTRAINT newsletter_subscribers_email_check CHECK (
      char_length(email) BETWEEN 3 AND 320
      AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Case-insensitive uniqueness; skipped (with a notice) if legacy duplicates
-- differing only by case exist -- dedupe manually, then create the index.
DO $$ BEGIN
  CREATE UNIQUE INDEX newsletter_subscribers_email_lower_idx
    ON public.newsletter_subscribers (lower(email));
EXCEPTION
  WHEN duplicate_table THEN NULL;
  WHEN unique_violation THEN
    RAISE NOTICE 'newsletter_subscribers has case-variant duplicate emails; dedupe then create newsletter_subscribers_email_lower_idx';
END $$;

CREATE OR REPLACE FUNCTION public.guard_newsletter_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL AND current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NOT NULL
     AND public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN NEW;
  END IF;
  NEW.email := lower(btrim(NEW.email));
  NEW.unsubscribe_token := gen_random_uuid();
  NEW.unsubscribed_at := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_newsletter_insert ON public.newsletter_subscribers;
CREATE TRIGGER guard_newsletter_insert
  BEFORE INSERT ON public.newsletter_subscribers
  FOR EACH ROW EXECUTE FUNCTION public.guard_newsletter_insert();

DO $$ BEGIN
  ALTER TABLE public.reviews
    ADD CONSTRAINT reviews_shape_check CHECK (
      char_length(btrim(name)) BETWEEN 1 AND 120
      AND char_length(btrim(text)) BETWEEN 1 AND 2000
      AND (role IS NULL OR char_length(role) <= 80)
      AND (location IS NULL OR char_length(location) <= 120)
      AND (highlight IS NULL OR char_length(highlight) <= 200)
      AND (photo_url IS NULL OR char_length(photo_url) <= 2048)
    ) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ---------------------------------------------------------------------------
-- Medium: storage buckets get MIME allowlists + size caps at the Storage
-- boundary (mirrors src/lib/file-storage.ts). Avatars live in the private
-- application-documents bucket; there is no separate avatar bucket.
-- ---------------------------------------------------------------------------
UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.oasis.opendocument.text',
      'application/rtf',
      'text/rtf',
      'text/plain',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif'
    ]
WHERE id = 'application-documents';

-- Public email-assets bucket: images only, never SVG/HTML (stored-XSS via a
-- public bucket). Uploads are already service-role-only by policy.
UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif'
    ]
WHERE id = 'email-assets';

-- ---------------------------------------------------------------------------
-- Medium: Kids parent PIN reset must prove knowledge of the current PIN.
-- Guarded: kids tables may not exist yet (Kids schema migration is
-- timestamped after this one). If the table exists (e.g. drizzle was
-- applied), replace the 1-arg function -- dropping it first so the insecure
-- overload cannot survive -- with a version that requires the old PIN when
-- one is set, honours the existing lockout, and counts failed old-PIN
-- attempts. If the table does not exist this is a no-op and the Kids
-- migration MUST ship this same signature/behaviour (see SECURITY.md).
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.kids_parent_settings') IS NULL THEN
    RAISE NOTICE 'kids_parent_settings not present; skipping PIN function hardening';
    RETURN;
  END IF;

  EXECUTE 'DROP FUNCTION IF EXISTS public.set_kids_parent_pin(text)';

  EXECUTE $fn$
    CREATE OR REPLACE FUNCTION public.set_kids_parent_pin(
      p_pin text,
      p_old_pin text DEFAULT NULL
    )
    RETURNS boolean
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public, extensions, pg_temp
    AS $body$
    DECLARE
      v_settings public.kids_parent_settings;
    BEGIN
      IF (select auth.uid()) IS NULL THEN
        RAISE EXCEPTION 'Sign in as the parent';
      END IF;
      IF p_pin IS NULL OR p_pin !~ '^\d{4,6}$' THEN
        RAISE EXCEPTION 'Choose a 4 to 6 digit parent PIN';
      END IF;

      SELECT * INTO v_settings
      FROM public.kids_parent_settings
      WHERE parent_id = (select auth.uid())
      FOR UPDATE;

      IF FOUND THEN
        IF v_settings.locked_until IS NOT NULL
           AND v_settings.locked_until > now() THEN
          RAISE EXCEPTION 'Parent PIN is temporarily locked. Try again later.';
        END IF;
        IF p_old_pin IS NULL
           OR extensions.crypt(p_old_pin, v_settings.pin_hash) <> v_settings.pin_hash THEN
          UPDATE public.kids_parent_settings
          SET failed_attempts = CASE WHEN failed_attempts >= 4 THEN 0
                                     ELSE failed_attempts + 1 END,
              locked_until = CASE WHEN failed_attempts >= 4
                                  THEN now() + interval '5 minutes' ELSE NULL END,
              updated_at = now()
          WHERE parent_id = (select auth.uid());
          RAISE EXCEPTION 'Current parent PIN is incorrect';
        END IF;
      END IF;

      INSERT INTO public.kids_parent_settings(
        parent_id, pin_hash, failed_attempts, locked_until, updated_at
      )
      VALUES (
        (select auth.uid()),
        extensions.crypt(p_pin, extensions.gen_salt('bf')),
        0, NULL, now()
      )
      ON CONFLICT (parent_id) DO UPDATE
        SET pin_hash = excluded.pin_hash,
            failed_attempts = 0,
            locked_until = NULL,
            updated_at = now();
      RETURN true;
    END;
    $body$
  $fn$;

  EXECUTE 'REVOKE ALL ON FUNCTION public.set_kids_parent_pin(text, text) FROM PUBLIC, anon';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.set_kids_parent_pin(text, text) TO authenticated, service_role';
END $$;

NOTIFY pgrst, 'reload schema';
