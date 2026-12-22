-- M-Ploy uniqueness suite (2026-12-22): Trust Score signals, verified
-- employer badge, WhatsApp job-alert preferences, Success Wall stories.
-- Real data only: every count/badge below is derived from existing rows
-- or set by an admin. Idempotent; safe to re-run.

-- ------------------------------------------------------------ profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_verified_employer boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS company_website text,
  ADD COLUMN IF NOT EXISTS whatsapp_alerts_opt_in boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_alert_counties text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS whatsapp_alert_categories text[] NOT NULL DEFAULT '{}';

-- The verified-employer badge is admin-granted only; a member can never
-- verify themselves (same rule as marketplace self-approval).
CREATE OR REPLACE FUNCTION public.guard_verified_employer()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.is_verified_employer IS DISTINCT FROM OLD.is_verified_employer
     AND NEW.is_verified_employer = true
     AND auth.uid() IS NOT NULL
     AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only an M-Ploy admin can grant the verified employer badge';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_verified_employer_trg ON public.profiles;
CREATE TRIGGER guard_verified_employer_trg
  BEFORE UPDATE OF is_verified_employer ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_verified_employer();

-- ------------------------------------------------------- success stories
CREATE TABLE IF NOT EXISTS public.success_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 80),
  headline text NOT NULL CHECK (char_length(headline) BETWEEN 4 AND 120),
  story text NOT NULL CHECK (char_length(story) BETWEEN 20 AND 2000),
  county text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS success_stories_status_idx
  ON public.success_stories (status, created_at DESC);
ALTER TABLE public.success_stories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.success_stories FROM PUBLIC, anon;
GRANT SELECT ON public.success_stories TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.success_stories TO authenticated;
GRANT ALL ON public.success_stories TO service_role;

DROP POLICY IF EXISTS "Approved stories are public" ON public.success_stories;
CREATE POLICY "Approved stories are public" ON public.success_stories
  FOR SELECT TO anon, authenticated USING (status = 'approved');
DROP POLICY IF EXISTS "Members see and submit own stories" ON public.success_stories;
CREATE POLICY "Members see own stories" ON public.success_stories
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Members submit own pending story" ON public.success_stories;
CREATE POLICY "Members submit own pending story" ON public.success_stories
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'pending');
DROP POLICY IF EXISTS "Admins moderate stories" ON public.success_stories;
CREATE POLICY "Admins moderate stories" ON public.success_stories
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Members delete own pending story" ON public.success_stories;
CREATE POLICY "Members delete own pending story" ON public.success_stories
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id AND status = 'pending');

-- ------------------------------------------------------------ trust RPC
-- Coarse, real signals only (counts/flags — never phone, email or CV
-- contents). Callable by the member themselves, an employer reviewing a
-- candidate, or an admin.
CREATE OR REPLACE FUNCTION public.get_trust_signals(_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  caller uuid := auth.uid();
  p public.profiles%ROWTYPE;
  filled int;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF caller <> _user_id
     AND NOT public.has_role(caller, 'admin')
     AND NOT public.has_role(caller, 'employer') THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  SELECT * INTO p FROM public.profiles WHERE user_id = _user_id;
  filled := (CASE WHEN coalesce(trim(p.full_name), '') <> '' THEN 1 ELSE 0 END)
          + (CASE WHEN coalesce(trim(p.phone), '') <> '' THEN 1 ELSE 0 END)
          + (CASE WHEN coalesce(trim(p.address), '') <> '' THEN 1 ELSE 0 END)
          + (CASE WHEN coalesce(trim(p.bio), '') <> '' THEN 1 ELSE 0 END)
          + (CASE WHEN coalesce(trim(p.about), '') <> '' THEN 1 ELSE 0 END)
          + (CASE WHEN coalesce(trim(p.avatar_url), '') <> '' THEN 1 ELSE 0 END);
  RETURN jsonb_build_object(
    'profile_completeness', round(filled * 100.0 / 6),
    'email_verified', EXISTS (SELECT 1 FROM auth.users u WHERE u.id = _user_id AND u.email_confirmed_at IS NOT NULL),
    'academy_lessons', (SELECT count(*) FROM public.academy_progress WHERE user_id = _user_id),
    'academy_certificate', EXISTS (SELECT 1 FROM public.academy_certificates WHERE user_id = _user_id AND revoked_at IS NULL),
    'has_cv', EXISTS (SELECT 1 FROM public.applications WHERE applicant_id = _user_id AND (cv_url IS NOT NULL OR resume_url IS NOT NULL))
              OR EXISTS (SELECT 1 FROM public.cv_entitlements WHERE user_id = _user_id AND builds_used > 0),
    'applications', (SELECT count(*) FROM public.applications WHERE applicant_id = _user_id),
    'positive_outcomes', (SELECT count(*) FROM public.applications WHERE applicant_id = _user_id AND status IN ('shortlisted', 'hired', 'accepted')),
    'employer_verified', coalesce(p.is_verified_employer, false),
    'verified_listings', (SELECT count(*) FROM public.jobs WHERE employer_id = _user_id AND is_verified AND is_active),
    'approved_listings', (SELECT count(*) FROM public.marketplace_products mp
                           JOIN public.seller_accounts sa ON sa.id = mp.seller_id
                           WHERE sa.user_id = _user_id AND mp.approval_status = 'approved')
  );
END $$;
REVOKE ALL ON FUNCTION public.get_trust_signals(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_trust_signals(uuid) TO authenticated;

-- --------------------------------------------------- success wall stats
CREATE OR REPLACE FUNCTION public.get_success_stats()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'certificates_issued', (SELECT count(*) FROM public.academy_certificates WHERE revoked_at IS NULL),
    'hires', (SELECT count(*) FROM public.applications WHERE status IN ('hired', 'accepted')),
    'shortlisted', (SELECT count(*) FROM public.applications WHERE status = 'shortlisted'),
    'applications', (SELECT count(*) FROM public.applications),
    'approved_listings', (SELECT count(*) FROM public.marketplace_products WHERE approval_status = 'approved'),
    'verified_jobs_live', (SELECT count(*) FROM public.jobs WHERE is_active AND is_verified),
    'approved_stories', (SELECT count(*) FROM public.success_stories WHERE status = 'approved')
  );
$$;
GRANT EXECUTE ON FUNCTION public.get_success_stats() TO anon, authenticated;

-- ------------------------------------------------- verified employers
-- Real employers only: admin-verified profiles and/or employers whose
-- live listings passed M-Ploy verification (jobs.is_verified). No logos
-- are invented — the UI renders initials.
CREATE OR REPLACE FUNCTION public.get_verified_employers()
RETURNS TABLE (
  employer_id uuid, company text, contact_name text, avatar_url text,
  company_website text, badge_verified boolean,
  verified_jobs bigint, live_jobs bigint, locations text[]
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH job_agg AS (
    SELECT employer_id,
           (array_agg(company ORDER BY created_at DESC))[1] AS company,
           count(*) FILTER (WHERE is_verified) AS verified_jobs,
           count(*) AS live_jobs,
           array_agg(DISTINCT location) FILTER (WHERE coalesce(trim(location), '') <> '') AS locations
    FROM public.jobs WHERE is_active GROUP BY employer_id
  )
  SELECT
    coalesce(ja.employer_id, p.user_id),
    coalesce(nullif(trim(p.company_name), ''), ja.company, nullif(trim(p.full_name), ''), 'M-Ploy employer'),
    p.full_name, p.avatar_url, p.company_website,
    coalesce(p.is_verified_employer, false),
    coalesce(ja.verified_jobs, 0), coalesce(ja.live_jobs, 0),
    coalesce(ja.locations, '{}')
  FROM job_agg ja
  FULL JOIN public.profiles p ON p.user_id = ja.employer_id
  WHERE coalesce(p.is_verified_employer, false) OR coalesce(ja.verified_jobs, 0) > 0
  ORDER BY coalesce(p.is_verified_employer, false) DESC, coalesce(ja.verified_jobs, 0) DESC;
$$;
GRANT EXECUTE ON FUNCTION public.get_verified_employers() TO anon, authenticated;
