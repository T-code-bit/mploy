-- RLS hardening (2026-12-21 audit: H4, H5). Companion to
-- 20261221180000_security_hardening.sql (trigger guards). Every policy is
-- dropped-if-exists then recreated so this file is re-runnable.
-- Canonical migration source is supabase/migrations/; drizzle/ is legacy.

-- ---------------------------------------------------------------------------
-- H5: profiles were SELECT USING (true) -- every profile (phone, address,
-- bio) was world-readable with the anon key. Now: owner, admin, or an
-- employer who has an application from that user. (Same rule the legacy
-- drizzle 0000 migration described; this makes it real in the canonical
-- chain.)
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Profiles visible to owners admins and applicant employers" ON public.profiles;
CREATE POLICY "Profiles visible to owners admins and applicant employers"
ON public.profiles FOR SELECT TO authenticated
USING (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  OR EXISTS (
    SELECT 1
    FROM public.applications a
    JOIN public.jobs j ON j.id = a.job_id
    WHERE a.applicant_id = profiles.user_id
      AND j.employer_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
ON public.profiles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND role = 'job_seeker'::public.app_role);

DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile"
ON public.profiles FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins can delete any profile" ON public.profiles;
CREATE POLICY "Admins can delete any profile"
ON public.profiles FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- user_roles: readable by owner/admin; writable by admins only. There is
-- deliberately no self-service insert/update/delete policy.
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;
CREATE POLICY "Users can view their own roles"
ON public.user_roles FOR SELECT TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
CREATE POLICY "Admins can view all roles"
ON public.user_roles FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins can insert roles" ON public.user_roles;
CREATE POLICY "Admins can insert roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins can update roles" ON public.user_roles;
CREATE POLICY "Admins can update roles"
ON public.user_roles FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins can delete roles" ON public.user_roles;
CREATE POLICY "Admins can delete roles"
ON public.user_roles FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- H4: only employer/admin role holders may post jobs, and only admins may
-- create an already-verified job (trigger guard covers updates).
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Jobs are viewable by everyone" ON public.jobs;
CREATE POLICY "Jobs are viewable by everyone"
ON public.jobs FOR SELECT
USING (is_active = true OR employer_id = auth.uid());

DROP POLICY IF EXISTS "Employers can insert their own jobs" ON public.jobs;
CREATE POLICY "Employers can insert their own jobs"
ON public.jobs FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = employer_id
  AND (
    public.has_role(auth.uid(), 'employer'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  )
  AND (
    is_verified = false
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  )
);

DROP POLICY IF EXISTS "Employers can update their own jobs" ON public.jobs;
CREATE POLICY "Employers can update their own jobs"
ON public.jobs FOR UPDATE TO authenticated
USING (
  auth.uid() = employer_id
  AND (
    public.has_role(auth.uid(), 'employer'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  )
)
WITH CHECK (
  auth.uid() = employer_id
  AND (
    public.has_role(auth.uid(), 'employer'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  )
);

DROP POLICY IF EXISTS "Employers can delete their own jobs" ON public.jobs;
CREATE POLICY "Employers can delete their own jobs"
ON public.jobs FOR DELETE TO authenticated
USING (
  auth.uid() = employer_id
  AND (
    public.has_role(auth.uid(), 'employer'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  )
);

DROP POLICY IF EXISTS "Admins can view all jobs" ON public.jobs;
CREATE POLICY "Admins can view all jobs"
ON public.jobs FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins can update any job" ON public.jobs;
CREATE POLICY "Admins can update any job"
ON public.jobs FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins can delete any job" ON public.jobs;
CREATE POLICY "Admins can delete any job"
ON public.jobs FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- H4: applications start 'pending' with no employer feedback; only the
-- owning employer may update (WITH CHECK stops moving an application to a
-- job the caller does not own). No applicant UPDATE policy exists, so
-- applicants cannot set their own status; the trigger guard is backstop.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Applicants can create applications" ON public.applications;
CREATE POLICY "Applicants can create applications"
ON public.applications FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = applicant_id
  AND status = 'pending'
  AND employer_feedback IS NULL
  AND employer_contact_info IS NULL
);

DROP POLICY IF EXISTS "Employers can update application status" ON public.applications;
CREATE POLICY "Employers can update application status"
ON public.applications FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.jobs
    WHERE jobs.id = applications.job_id AND jobs.employer_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.jobs
    WHERE jobs.id = applications.job_id AND jobs.employer_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Admins can update any application" ON public.applications;
CREATE POLICY "Admins can update any application"
ON public.applications FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- H4: reviews cannot self-approve, and cannot be attributed to another
-- user. Admins may insert pre-approved reviews.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can submit a review" ON public.reviews;
CREATE POLICY "Anyone can submit a review"
ON public.reviews FOR INSERT
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (
    is_approved = false
    AND (user_id IS NULL OR user_id = auth.uid())
  )
);

DROP POLICY IF EXISTS "Admins can update any review" ON public.reviews;
CREATE POLICY "Admins can update any review"
ON public.reviews FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- Medium: anonymous contact/newsletter inserts keep working (public forms)
-- but only with well-formed, bounded values. Spam rate-limiting still needs
-- the captcha/edge layer; these checks bound payload size and shape.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can submit contact messages" ON public.contact_messages;
CREATE POLICY "Anyone can submit contact messages"
ON public.contact_messages FOR INSERT
TO anon, authenticated
WITH CHECK (
  char_length(btrim(name)) BETWEEN 1 AND 120
  AND char_length(email) BETWEEN 3 AND 320
  AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  AND (subject IS NULL OR char_length(subject) <= 200)
  AND char_length(btrim(message)) BETWEEN 1 AND 5000
);

DROP POLICY IF EXISTS "Anyone can subscribe to newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Anyone can subscribe to newsletter"
ON public.newsletter_subscribers FOR INSERT
TO anon, authenticated
WITH CHECK (
  char_length(email) BETWEEN 3 AND 320
  AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  AND unsubscribed_at IS NULL
);

NOTIFY pgrst, 'reload schema';
