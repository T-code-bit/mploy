-- Multi-role "hats": one login, several hats.
-- user_roles already allows multiple rows per user (UNIQUE(user_id, role)).
-- job_seeker = default hat; employer = added only via server-verified
-- access-code flow or admin grant; seller = seller_accounts overlay;
-- admin = separate, never self-granted.
-- This migration: backfill the job_seeker hat for every non-admin account
-- (employers/sellers can also apply, build CVs, use Academy), and block
-- applying to your own job now that an employer can also be a job seeker.

INSERT INTO public.user_roles (user_id, role)
SELECT DISTINCT ur.user_id, 'job_seeker'::public.app_role
FROM public.user_roles ur
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_roles a
  WHERE a.user_id = ur.user_id AND a.role = 'admin'::public.app_role
)
ON CONFLICT (user_id, role) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
SELECT sa.user_id, 'job_seeker'::public.app_role
FROM public.seller_accounts sa
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_roles a
  WHERE a.user_id = sa.user_id AND a.role = 'admin'::public.app_role
)
ON CONFLICT (user_id, role) DO NOTHING;

-- Applications: job-seeker hat required in effect (every account holds it),
-- and never to a job you posted yourself.
DROP POLICY IF EXISTS "Applicants can create applications" ON public.applications;
CREATE POLICY "Applicants can create applications"
ON public.applications FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = applicant_id
  AND status = 'pending'
  AND employer_feedback IS NULL
  AND employer_contact_info IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.jobs
    WHERE jobs.id = applications.job_id AND jobs.employer_id = auth.uid()
  )
);
