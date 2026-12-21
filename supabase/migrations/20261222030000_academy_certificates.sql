-- Academy certificates: server-verified Premium completion.
CREATE TABLE IF NOT EXISTS public.academy_progress (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_key text NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_key)
);
ALTER TABLE public.academy_progress ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own progress" ON public.academy_progress;
CREATE POLICY "own progress" ON public.academy_progress FOR ALL TO authenticated
  USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);

CREATE TABLE IF NOT EXISTS public.academy_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  recipient_name text NOT NULL,
  course_title text NOT NULL DEFAULT 'M-Ploy Skills Academy — Employability Mastery',
  issued_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS academy_certificates_one_active
  ON public.academy_certificates(user_id) WHERE revoked_at IS NULL;
ALTER TABLE public.academy_certificates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own or admin certificates" ON public.academy_certificates;
CREATE POLICY "own or admin certificates" ON public.academy_certificates FOR SELECT TO authenticated
  USING (auth.uid()=user_id OR public.has_role(auth.uid(),'admin'));
DROP POLICY IF EXISTS "admin revoke certificates" ON public.academy_certificates;
CREATE POLICY "admin revoke certificates" ON public.academy_certificates FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.issue_academy_certificate()
RETURNS public.academy_certificates LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid := auth.uid(); cert public.academy_certificates; done int; nm text; is_premium boolean;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO cert FROM public.academy_certificates WHERE user_id=uid AND revoked_at IS NULL;
  IF FOUND THEN RETURN cert; END IF;
  SELECT public.has_role(uid,'admin') OR EXISTS (
    SELECT 1 FROM public.paystack_subscribers WHERE user_id=uid AND tier='premium' AND status='active'
      AND (current_period_end IS NULL OR current_period_end > now())) INTO is_premium;
  IF NOT is_premium THEN RAISE EXCEPTION 'Premium plan required for the Academy certificate'; END IF;
  SELECT count(*) INTO done FROM public.academy_progress
    WHERE user_id=uid AND lesson_key IN ('1:0','1:1','1:2','1:3','1:4','2:0','2:1','2:2','2:3','2:4','3:0','3:1','3:2','3:3','3:4','4:0','4:1','4:2','4:3','5:0','5:1','5:2','5:3','6:0','6:1','6:2','6:3','7:0','7:1','7:2','7:3','8:0','8:1','8:2','8:3','8:4');
  IF done < 36 THEN RAISE EXCEPTION 'Complete all 36 Academy lessons first (%/36 done)', done; END IF;
  SELECT COALESCE(NULLIF(trim(full_name),''),'M-Ploy Learner') INTO nm FROM public.profiles WHERE user_id=uid;
  INSERT INTO public.academy_certificates(user_id, code, recipient_name)
  VALUES (uid, 'MPL-'||to_char(now(),'YYYY')||'-'||upper(substr(md5(gen_random_uuid()::text),1,6)), COALESCE(nm,'M-Ploy Learner'))
  RETURNING * INTO cert;
  RETURN cert;
END $$;
REVOKE ALL ON FUNCTION public.issue_academy_certificate() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_academy_certificate() TO authenticated;

CREATE OR REPLACE FUNCTION public.verify_certificate(_code text)
RETURNS TABLE(valid boolean, recipient_name text, course_title text, issued_at timestamptz, code text)
LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
  SELECT (revoked_at IS NULL), recipient_name, course_title, issued_at, code
  FROM public.academy_certificates WHERE upper(code)=upper(trim(_code));
$$;
GRANT EXECUTE ON FUNCTION public.verify_certificate(text) TO anon, authenticated;
