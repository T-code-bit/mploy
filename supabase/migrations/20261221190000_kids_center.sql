-- Kids Learning Center (authoritative migration).
--
-- Idempotent port of drizzle/migrations 0000 + 0001 (kids parts only)
-- into supabase/migrations, so `supabase db push` produces the full
-- Kids Center whether or not the drizzle migrations were ever applied.
-- Safe to run more than once.
--
-- Security model:
--   * Child records are parent-owned (RLS); admins get oversight READ.
--   * No anon access to any kids table.
--   * Quiz items (incl. correct answers) are service-role only; the
--     client receives questions via get_kid_quiz (no answers) and is
--     scored server-side by submit_kid_quiz.
--   * The parent PIN is stored only as a bcrypt hash. There is NO
--     master/bypass PIN anywhere — this repo is public. Changing a PIN
--     requires the current PIN (set_kids_parent_pin(p_pin, p_old_pin);
--     this definition is authoritative and replaces the old 1-arg one,
--     which could overwrite a PIN without proving knowledge of it).
--     Repeated wrong PINs lock PIN entry for 5 minutes.
--   * Progression: first module per tier starts unlocked; scoring
--     >= 90% masters a module and unlocks the next by sort_order
--     within the same tier. Locked quizzes/lessons are rejected
--     server-side, not just hidden in the UI.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ---------------------------------------------------------------- tables
CREATE TABLE IF NOT EXISTS public.kids_parent_settings (
  parent_id uuid PRIMARY KEY,
  pin_hash text NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.learning_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  subject text NOT NULL,
  description text NOT NULL DEFAULT '',
  age_tier text NOT NULL CHECK (age_tier IN ('easy', 'medium', 'hard')),
  lesson_content text NOT NULL,
  sort_order integer NOT NULL,
  time_limit_seconds integer,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (time_limit_seconds IS NULL OR time_limit_seconds > 0)
);

CREATE TABLE IF NOT EXISTS public.kid_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 48),
  age integer NOT NULL CHECK (age BETWEEN 4 AND 18),
  age_tier text GENERATED ALWAYS AS (
    CASE WHEN age <= 8 THEN 'easy' WHEN age <= 14 THEN 'medium' ELSE 'hard' END
  ) STORED,
  avatar_key text NOT NULL DEFAULT 'owl',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.kid_learning_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kid_id uuid NOT NULL REFERENCES public.kid_profiles(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.learning_modules(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'locked' CHECK (status IN ('locked', 'unlocked', 'in_progress', 'mastered')),
  best_score integer NOT NULL DEFAULT 0 CHECK (best_score BETWEEN 0 AND 100),
  attempts_count integer NOT NULL DEFAULT 0,
  last_position integer NOT NULL DEFAULT 0 CHECK (last_position >= 0),
  checkpoint jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kid_id, module_id)
);

CREATE TABLE IF NOT EXISTS public.learning_quiz_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL REFERENCES public.learning_modules(id) ON DELETE CASCADE,
  prompt text NOT NULL,
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array'),
  correct_option text NOT NULL,
  explanation text NOT NULL,
  sort_order integer NOT NULL,
  UNIQUE (module_id, sort_order)
);

CREATE TABLE IF NOT EXISTS public.kid_quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kid_id uuid NOT NULL REFERENCES public.kid_profiles(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.learning_modules(id) ON DELETE CASCADE,
  score_percent integer NOT NULL CHECK (score_percent BETWEEN 0 AND 100),
  duration_seconds integer NOT NULL DEFAULT 0,
  review jsonb NOT NULL DEFAULT '[]'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kid_profiles_parent_id_idx
  ON public.kid_profiles (parent_id, created_at);
CREATE INDEX IF NOT EXISTS kid_learning_progress_kid_updated_idx
  ON public.kid_learning_progress (kid_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS kid_learning_progress_module_id_idx
  ON public.kid_learning_progress (module_id);
CREATE INDEX IF NOT EXISTS kid_quiz_attempts_kid_submitted_idx
  ON public.kid_quiz_attempts (kid_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS kid_quiz_attempts_module_id_idx
  ON public.kid_quiz_attempts (module_id);
CREATE INDEX IF NOT EXISTS learning_modules_tier_order_idx
  ON public.learning_modules (age_tier, sort_order) WHERE is_active;

-- ---------------------------------------------------------------- grants + RLS
ALTER TABLE public.kids_parent_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kid_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kid_learning_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_quiz_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kid_quiz_attempts ENABLE ROW LEVEL SECURITY;

-- PIN hashes and quiz answers: service-role only, no client policies.
REVOKE ALL ON public.kids_parent_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.kids_parent_settings TO service_role;
REVOKE ALL ON public.learning_quiz_items FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.learning_quiz_items TO service_role;

REVOKE ALL ON public.learning_modules FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_modules TO authenticated;
GRANT ALL ON public.learning_modules TO service_role;

REVOKE ALL ON public.kid_profiles FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kid_profiles TO authenticated;
GRANT ALL ON public.kid_profiles TO service_role;

-- Progress/attempts are written only by SECURITY DEFINER RPCs.
REVOKE ALL ON public.kid_learning_progress FROM PUBLIC, anon;
GRANT SELECT ON public.kid_learning_progress TO authenticated;
GRANT ALL ON public.kid_learning_progress TO service_role;

REVOKE ALL ON public.kid_quiz_attempts FROM PUBLIC, anon;
GRANT SELECT ON public.kid_quiz_attempts TO authenticated;
GRANT ALL ON public.kid_quiz_attempts TO service_role;

-- Drop policies from the drizzle scaffolding and any earlier run.
DROP POLICY IF EXISTS "Active lessons are readable by signed-in users" ON public.learning_modules;
DROP POLICY IF EXISTS "Admins manage learning lessons" ON public.learning_modules;
DROP POLICY IF EXISTS "Families and admins read active lessons" ON public.learning_modules;
DROP POLICY IF EXISTS "Admins add learning lessons" ON public.learning_modules;
DROP POLICY IF EXISTS "Admins update learning lessons" ON public.learning_modules;
DROP POLICY IF EXISTS "Admins delete learning lessons" ON public.learning_modules;
DROP POLICY IF EXISTS "Kids modules readable when active or admin" ON public.learning_modules;
DROP POLICY IF EXISTS "Kids modules admin insert" ON public.learning_modules;
DROP POLICY IF EXISTS "Kids modules admin update" ON public.learning_modules;
DROP POLICY IF EXISTS "Kids modules admin delete" ON public.learning_modules;
CREATE POLICY "Kids modules readable when active or admin"
ON public.learning_modules FOR SELECT TO authenticated
USING (is_active = true OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Kids modules admin insert"
ON public.learning_modules FOR INSERT TO authenticated
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Kids modules admin update"
ON public.learning_modules FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Kids modules admin delete"
ON public.learning_modules FOR DELETE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

DROP POLICY IF EXISTS "Parents and admins manage child profiles" ON public.kid_profiles;
DROP POLICY IF EXISTS "Kids profiles parent or admin read" ON public.kid_profiles;
DROP POLICY IF EXISTS "Kids profiles parent insert" ON public.kid_profiles;
DROP POLICY IF EXISTS "Kids profiles parent update" ON public.kid_profiles;
DROP POLICY IF EXISTS "Kids profiles parent delete" ON public.kid_profiles;
CREATE POLICY "Kids profiles parent or admin read"
ON public.kid_profiles FOR SELECT TO authenticated
USING (
  parent_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);
CREATE POLICY "Kids profiles parent insert"
ON public.kid_profiles FOR INSERT TO authenticated
WITH CHECK (parent_id = (select auth.uid()));
CREATE POLICY "Kids profiles parent update"
ON public.kid_profiles FOR UPDATE TO authenticated
USING (parent_id = (select auth.uid()))
WITH CHECK (parent_id = (select auth.uid()));
CREATE POLICY "Kids profiles parent delete"
ON public.kid_profiles FOR DELETE TO authenticated
USING (parent_id = (select auth.uid()));

DROP POLICY IF EXISTS "Parents and admins view learning progress" ON public.kid_learning_progress;
DROP POLICY IF EXISTS "Kids progress parent or admin read" ON public.kid_learning_progress;
CREATE POLICY "Kids progress parent or admin read"
ON public.kid_learning_progress FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.kid_profiles k
          WHERE k.id = kid_id AND k.parent_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

DROP POLICY IF EXISTS "Parents and admins view submitted quiz results" ON public.kid_quiz_attempts;
DROP POLICY IF EXISTS "Kids attempts parent or admin read" ON public.kid_quiz_attempts;
CREATE POLICY "Kids attempts parent or admin read"
ON public.kid_quiz_attempts FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.kid_profiles k
          WHERE k.id = kid_id AND k.parent_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

-- ---------------------------------------------------------------- RPCs
-- Internal helper (not granted to clients): if the module is the first
-- active module in the child's tier, materialise an "unlocked"
-- progress row. Covers profiles created before lessons were seeded.
CREATE OR REPLACE FUNCTION public.ensure_kid_first_module(p_kid_id uuid, p_module_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  INSERT INTO public.kid_learning_progress (kid_id, module_id, status)
  SELECT k.id, m.id, 'unlocked'
  FROM public.kid_profiles k
  JOIN public.learning_modules m
    ON m.id = p_module_id AND m.age_tier = k.age_tier AND m.is_active
  WHERE k.id = p_kid_id
    AND (k.parent_id = (select auth.uid())
         OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
    AND m.sort_order = (
      SELECT min(m2.sort_order) FROM public.learning_modules m2
      WHERE m2.age_tier = k.age_tier AND m2.is_active
    )
  ON CONFLICT (kid_id, module_id) DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.ensure_kid_first_module(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_kid_first_module(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.create_kid_profile(
  p_display_name text, p_age integer, p_avatar_key text DEFAULT 'owl'
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_kid public.kid_profiles; v_first_module uuid; v_count integer;
BEGIN
  IF (select auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in as the parent to create a learner'; END IF;
  IF p_age IS NULL OR p_age < 4 OR p_age > 18 THEN RAISE EXCEPTION 'Learner age must be from 4 to 18'; END IF;
  IF length(trim(coalesce(p_display_name, ''))) < 1 OR length(trim(p_display_name)) > 48 THEN
    RAISE EXCEPTION 'Enter a learner nickname under 48 characters';
  END IF;
  SELECT count(*) INTO v_count FROM public.kid_profiles WHERE parent_id = (select auth.uid());
  IF v_count >= 8 THEN RAISE EXCEPTION 'This account already has the maximum of 8 learner profiles'; END IF;
  INSERT INTO public.kid_profiles (parent_id, display_name, age, avatar_key)
  VALUES (
    (select auth.uid()),
    trim(p_display_name),
    p_age,
    CASE WHEN p_avatar_key IN ('owl','lion','turtle','butterfly','rocket','star','elephant','giraffe')
         THEN p_avatar_key ELSE 'owl' END
  )
  RETURNING * INTO v_kid;
  SELECT id INTO v_first_module FROM public.learning_modules
    WHERE age_tier = v_kid.age_tier AND is_active ORDER BY sort_order LIMIT 1;
  IF v_first_module IS NOT NULL THEN
    INSERT INTO public.kid_learning_progress (kid_id, module_id, status)
    VALUES (v_kid.id, v_first_module, 'unlocked')
    ON CONFLICT (kid_id, module_id) DO NOTHING;
  END IF;
  RETURN jsonb_build_object(
    'id', v_kid.id, 'parent_id', v_kid.parent_id, 'display_name', v_kid.display_name,
    'age', v_kid.age, 'age_tier', v_kid.age_tier, 'avatar_key', v_kid.avatar_key,
    'created_at', v_kid.created_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.has_kids_parent_pin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.kids_parent_settings
    WHERE parent_id = (select auth.uid())
  );
$$;

-- Replace the old 1-arg version: it allowed overwriting a PIN without
-- proving knowledge of the current one. The 2-arg version with a
-- default keeps 1-arg calls working for first-time setup only.
DROP FUNCTION IF EXISTS public.set_kids_parent_pin(text);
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
    INSERT INTO public.kids_parent_settings (parent_id, pin_hash, failed_attempts, locked_until, updated_at)
    VALUES ((select auth.uid()), crypt(p_pin, gen_salt('bf')), 0, NULL, now());
    RETURN true;
  END IF;
  -- A PIN exists: the current PIN is required. Wrong/locked returns
  -- false (raising would roll back the failed-attempt counter).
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

CREATE OR REPLACE FUNCTION public.verify_kids_parent_pin(p_pin text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp AS $$
DECLARE v_settings public.kids_parent_settings; v_attempts integer;
BEGIN
  IF (select auth.uid()) IS NULL OR p_pin IS NULL OR p_pin !~ '^\d{4,6}$' THEN RETURN false; END IF;
  SELECT * INTO v_settings FROM public.kids_parent_settings
    WHERE parent_id = (select auth.uid()) FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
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

CREATE OR REPLACE FUNCTION public.save_kid_learning_checkpoint(
  p_kid_id uuid, p_module_id uuid, p_last_position integer, p_checkpoint jsonb
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.kid_profiles k
    WHERE k.id = p_kid_id
      AND (k.parent_id = (select auth.uid())
           OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  ) THEN
    RAISE EXCEPTION 'Learner is not available to this account';
  END IF;
  PERFORM public.ensure_kid_first_module(p_kid_id, p_module_id);
  IF NOT EXISTS (
    SELECT 1 FROM public.kid_profiles k
    JOIN public.learning_modules m
      ON m.id = p_module_id AND m.age_tier = k.age_tier AND m.is_active
    JOIN public.kid_learning_progress p ON p.kid_id = k.id AND p.module_id = m.id
    WHERE k.id = p_kid_id AND p.status IN ('unlocked', 'in_progress', 'mastered')
  ) THEN
    RAISE EXCEPTION 'This lesson is locked or not available for this learner';
  END IF;
  IF p_last_position IS NULL OR p_last_position < 0
     OR pg_column_size(coalesce(p_checkpoint, '{}'::jsonb)) > 8192 THEN
    RAISE EXCEPTION 'Learning checkpoint is invalid';
  END IF;
  UPDATE public.kid_learning_progress
  SET status = CASE WHEN status = 'mastered' THEN status ELSE 'in_progress' END,
      last_position = p_last_position,
      checkpoint = coalesce(p_checkpoint, '{}'::jsonb),
      updated_at = now()
  WHERE kid_id = p_kid_id AND module_id = p_module_id;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_kid_quiz(p_kid_id uuid, p_module_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_result jsonb;
BEGIN
  PERFORM public.ensure_kid_first_module(p_kid_id, p_module_id);
  IF NOT EXISTS (
    SELECT 1 FROM public.kid_profiles k
    JOIN public.learning_modules m
      ON m.id = p_module_id AND m.age_tier = k.age_tier AND m.is_active
    JOIN public.kid_learning_progress p ON p.kid_id = k.id AND p.module_id = p_module_id
    WHERE k.id = p_kid_id
      AND (k.parent_id = (select auth.uid())
           OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
      AND p.status IN ('unlocked', 'in_progress', 'mastered')
  ) THEN
    RAISE EXCEPTION 'This quiz is locked or not available';
  END IF;
  -- Prompts and options only: correct answers never leave the server here.
  SELECT jsonb_build_object(
    'module', jsonb_build_object(
      'id', m.id, 'title', m.title, 'subject', m.subject,
      'age_tier', m.age_tier, 'time_limit_seconds', m.time_limit_seconds
    ),
    'questions', coalesce(
      jsonb_agg(
        jsonb_build_object('id', qi.id, 'prompt', qi.prompt,
                           'options', qi.options, 'sort_order', qi.sort_order)
        ORDER BY qi.sort_order
      ),
      '[]'::jsonb
    )
  ) INTO v_result
  FROM public.learning_modules m
  LEFT JOIN public.learning_quiz_items qi ON qi.module_id = m.id
  WHERE m.id = p_module_id AND m.is_active
  GROUP BY m.id;
  IF v_result IS NULL THEN RAISE EXCEPTION 'Quiz not found'; END IF;
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_kid_quiz(
  p_kid_id uuid, p_module_id uuid, p_answers jsonb, p_duration_seconds integer DEFAULT 0
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_tier text; v_order integer; v_total integer; v_correct integer;
  v_score integer; v_review jsonb; v_next uuid; v_next_title text;
  v_attempt_id uuid; v_prev_status text;
BEGIN
  PERFORM public.ensure_kid_first_module(p_kid_id, p_module_id);
  SELECT p.status INTO v_prev_status
  FROM public.kid_profiles k
  JOIN public.kid_learning_progress p ON p.kid_id = k.id AND p.module_id = p_module_id
  WHERE k.id = p_kid_id
    AND (k.parent_id = (select auth.uid())
         OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
    AND p.status IN ('unlocked', 'in_progress', 'mastered');
  IF v_prev_status IS NULL THEN
    RAISE EXCEPTION 'This quiz is locked or not available';
  END IF;
  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array'
     OR jsonb_array_length(p_answers) > 100 THEN
    RAISE EXCEPTION 'Quiz answers are invalid';
  END IF;
  SELECT age_tier INTO v_tier FROM public.kid_profiles WHERE id = p_kid_id;
  SELECT sort_order INTO v_order FROM public.learning_modules
    WHERE id = p_module_id AND is_active AND age_tier = v_tier;
  IF v_order IS NULL THEN RAISE EXCEPTION 'This quiz is not available for this learner'; END IF;
  SELECT count(*) INTO v_total FROM public.learning_quiz_items WHERE module_id = p_module_id;
  IF v_total = 0 OR jsonb_array_length(p_answers) <> v_total THEN
    RAISE EXCEPTION 'Submit an answer for every quiz question';
  END IF;
  IF (SELECT count(DISTINCT answer.question_id)
      FROM jsonb_to_recordset(p_answers) AS answer(question_id uuid, selected_option text)) <> v_total THEN
    RAISE EXCEPTION 'Each quiz question must be answered once';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(p_answers) AS answer(question_id uuid, selected_option text)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.learning_quiz_items q
      WHERE q.id = answer.question_id AND q.module_id = p_module_id
    )
  ) THEN
    RAISE EXCEPTION 'Quiz contains an unknown question';
  END IF;
  SELECT count(*) FILTER (WHERE qi.correct_option = answers.selected_option),
         jsonb_agg(
           jsonb_build_object(
             'question_id', qi.id, 'prompt', qi.prompt,
             'selected_option', answers.selected_option,
             'correct_option', qi.correct_option,
             'is_correct', qi.correct_option = answers.selected_option,
             'explanation', qi.explanation
           ) ORDER BY qi.sort_order
         )
  INTO v_correct, v_review
  FROM jsonb_to_recordset(p_answers) AS answers(question_id uuid, selected_option text)
  JOIN public.learning_quiz_items qi
    ON qi.id = answers.question_id AND qi.module_id = p_module_id;
  v_score := round(v_correct::numeric * 100 / v_total)::integer;
  INSERT INTO public.kid_quiz_attempts (kid_id, module_id, score_percent, duration_seconds, review)
  VALUES (p_kid_id, p_module_id, v_score,
          greatest(0, least(coalesce(p_duration_seconds, 0), 7200)),
          coalesce(v_review, '[]'::jsonb))
  RETURNING id INTO v_attempt_id;
  UPDATE public.kid_learning_progress SET
    -- A mastered lesson stays mastered even on a weaker practice retake.
    status = CASE WHEN v_score >= 90 OR v_prev_status = 'mastered'
                  THEN 'mastered' ELSE 'in_progress' END,
    best_score = greatest(best_score, v_score),
    attempts_count = attempts_count + 1,
    checkpoint = jsonb_build_object('submitted', true, 'score_percent', v_score),
    updated_at = now()
  WHERE kid_id = p_kid_id AND module_id = p_module_id;
  IF v_score >= 90 THEN
    SELECT id, title INTO v_next, v_next_title FROM public.learning_modules
    WHERE age_tier = v_tier AND is_active AND sort_order > v_order
    ORDER BY sort_order LIMIT 1;
    IF v_next IS NOT NULL THEN
      INSERT INTO public.kid_learning_progress (kid_id, module_id, status)
      VALUES (p_kid_id, v_next, 'unlocked')
      ON CONFLICT (kid_id, module_id) DO UPDATE SET
        status = CASE WHEN public.kid_learning_progress.status = 'locked'
                      THEN 'unlocked' ELSE public.kid_learning_progress.status END,
        updated_at = now();
    END IF;
  END IF;
  RETURN jsonb_build_object(
    'attempt_id', v_attempt_id, 'module_id', p_module_id,
    'score_percent', v_score, 'correct_count', v_correct, 'total_count', v_total,
    'passed', v_score >= 90,
    'next_module_id', v_next, 'next_module_title', v_next_title,
    'review', coalesce(v_review, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_kid_profile(text, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_kids_parent_pin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_kids_parent_pin(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.verify_kids_parent_pin(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_kid_learning_checkpoint(uuid, uuid, integer, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_kid_quiz(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_kid_quiz(uuid, uuid, jsonb, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_kid_profile(text, integer, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_kids_parent_pin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_kids_parent_pin(text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.verify_kids_parent_pin(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_kid_learning_checkpoint(uuid, uuid, integer, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_kid_quiz(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_kid_quiz(uuid, uuid, jsonb, integer) TO authenticated, service_role;

-- ---------------------------------------------------------------- seed lessons
-- Original lesson content written for M-Ploy. 4 modules per tier.
-- Easy quizzes are untimed; Medium 300s; Hard 420s.
INSERT INTO public.learning_modules
  (id, slug, title, subject, description, age_tier, lesson_content, sort_order, time_limit_seconds, is_active)
VALUES
('00000000-0000-4000-8000-000000000001', 'number-safari', 'Number Safari', 'Numeracy',
 'Count, compare and add with confidence.', 'easy',
 $lesson$## Counting one by one
Counting means saying the numbers in order: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10. When you count things, point to each one and say one number for each thing. The last number you say tells you how many there are altogether.

Try it with mangoes. Point and count: one mango, two mangoes, three mangoes. There are 3 mangoes.

## The number after
Every number has a number that comes after it. The number after 4 is 5, because 5 is one more than 4. The number after 9 is 10.

- After 2 comes 3
- After 6 comes 7
- After 8 comes 9

## Adding means putting groups together
Adding joins two groups into one bigger group. If you have 2 pencils and a friend gives you 3 more, count them all: 1, 2, 3, 4, 5. So 2 + 3 = 5.

A good trick is to start from the bigger number and count on. For 5 + 2, start at 5 and count on two: 6, 7. So 5 + 2 = 7.

## Bigger and smaller
When we compare numbers, the bigger number means more things. 6 is bigger than 4, so a group of 6 bananas has more than a group of 4 bananas. The number that comes later when we count is the bigger number.$lesson$,
 1, NULL, true),
('00000000-0000-4000-8000-000000000002', 'story-detectives', 'Story Detectives', 'Reading',
 'Find the main idea and useful details in a short story.', 'easy',
 $lesson$## Read like a detective
A story detective reads slowly and looks for clues. The clues tell us who the story is about, where it happens, and what happens.

Here is a tiny story: "Amina planted a seed in her garden. She watered it every day. Soon a small green shoot pushed out of the soil, and Amina smiled."

## Who, where and what
Ask three questions about every story:
- Who is the story about? Amina.
- Where does it happen? In her garden.
- What happens? She plants a seed, waters it, and it begins to grow.

## The main idea
The main idea is what the whole story is mostly about. The tiny story is mostly about growing a plant. It is not mostly about buying a book or playing football, because those things never happen in the story.

## Details are clues
Details are the small facts inside a story. "She watered it every day" is a detail. It tells us how Amina helped the seed grow. When a question asks something, look back at the story and find the detail that answers it. Good detectives always check the clues.$lesson$,
 2, NULL, true),
('00000000-0000-4000-8000-000000000007', 'nature-explorers', 'Nature Explorers', 'Nature',
 'Discover how plants and animals live and grow.', 'easy',
 $lesson$## Plants need three things
Plants are living things. To grow well, most plants need sunlight, water and air. A seed also needs soil to hold it while its roots grow.

## Parts of a plant
- Roots grow under the soil. They drink water for the plant and hold it steady.
- The stem holds the plant up and carries water to the leaves.
- Leaves catch sunlight and help the plant make its food.
- Flowers can turn into fruits, and fruits hold seeds for new plants.

## Animals need food and shelter
Animals are living things too. They need food, water and a safe place to rest, called shelter. A bird builds a nest in a tree. A goat sleeps in a shed. Some animals eat plants, some eat other animals, and some eat both.

## Living and non-living
Living things grow, need food and water, and can make babies or seeds. A tree, a dog and you are living. A stone, a cup and a bicycle are non-living: they do not grow or eat. When you explore outside, look carefully and be gentle with every living thing you meet.$lesson$,
 3, NULL, true),
('00000000-0000-4000-8000-000000000008', 'sounds-and-words', 'Sounds and Words', 'Literacy',
 'Hear letter sounds and build simple words.', 'easy',
 $lesson$## Letters make sounds
Every letter has a sound. The letter B says "buh", like the start of ball. The letter M says "mmm", like the start of mango. When we put sounds together, we can read words.

## Building words
Listen to the sounds in "cat": c-a-t. Say them slowly, then faster: cat. Now try "sun": s-u-n, sun. And "hen": h-e-n, hen.

- b-a-t makes bat
- p-i-g makes pig
- d-o-g makes dog

## First and last sounds
The first sound of a word is the sound you hear at the start. "Fish" starts with the f sound. The last sound is the one at the end. "Fish" ends with the sh sound.

## Rhyming words
Rhyming words end with the same sound, like cat and hat, or sun and run. Rhymes are fun to say and they help us hear sounds in words. Can you think of a word that rhymes with "bee"? Tree, see and three all rhyme with bee.$lesson$,
 4, NULL, true),
('00000000-0000-4000-8000-000000000009', 'reading-quest', 'Reading Quest', 'English',
 'Read with understanding: main ideas, inference and vocabulary.', 'medium',
 $lesson$## Reading to understand
Good readers do more than say the words. They build a picture in their mind and keep asking: what is this about, and how do I know? Read this passage, then use it to practise.

"When the rains failed for the second season, the farmers of Baraka village met under the big acacia tree. Wanjiru, who kept the village seed store, suggested they plant sorghum instead of maize, because sorghum needs less water. Some farmers were doubtful, but they agreed to try it on half their land. When harvest time came, the sorghum fields were heavy with grain, while much of the maize had withered. The next season, almost every farmer planted sorghum."

## Finding the main idea
The main idea is the point the writer most wants you to remember. Details support it, but they are not the main idea by themselves. Here, the main idea is that changing to a drought-resistant crop helped the village. The meeting under the tree and Wanjiru keeping the seed store are supporting details.

## Inference: reading between the lines
An inference is a sensible conclusion drawn from clues. The passage never says the farmers trusted Wanjiru, but they followed her suggestion and later copied the idea — so we can infer her advice earned their trust. In exams, an inference answer must be supported by something in the text, not by your own opinion.

## Vocabulary in context
When you meet an unfamiliar word, use the sentence around it. "Withered" describes maize after failed rains, so it must mean dried up and shrivelled. Checking the surrounding words is faster and more reliable than guessing randomly.

## A strategy for comprehension questions
- Read the passage once for the main idea.
- Read the questions, then scan the passage for the relevant part.
- Answer in your own words unless the question asks you to quote.
- For inference questions, point to the clue that supports your answer.$lesson$,
 1, 300, true),
('00000000-0000-4000-8000-000000000004', 'math-patterns', 'Math Patterns', 'Mathematics',
 'Use number patterns, fractions and careful reasoning.', 'medium',
 $lesson$## Sequences follow a rule
A sequence is a list of numbers in order. Most sequences follow a rule. In 3, 6, 9, 12, ... each term is 3 more than the one before, so the next term is 15. Always find the change between neighbouring terms before predicting what comes next.

Some sequences multiply instead: 2, 4, 8, 16, ... doubles each time, so the next term is 32. Checking whether the rule adds or multiplies is the key first step.

## Equivalent fractions
A fraction names part of a whole. Equivalent fractions name the same amount in different ways. 1/2 is the same as 2/4 and 3/6, because multiplying the numerator and denominator by the same number does not change the value.

To compare fractions, rewrite them with the same denominator. 2/3 = 8/12 and 3/4 = 9/12, so 3/4 is larger than 2/3.

## Word problems: choose the operation
Read the problem and ask what is happening. A bus has 40 seats and 27 are occupied. The empty seats are what remains, so subtract: 40 − 27 = 13. If 6 crates hold 24 bottles each, the total is repeated addition, so multiply: 6 × 24 = 144.

- Joining groups together: add.
- Finding what is left or the difference: subtract.
- Equal groups: multiply.
- Sharing equally: divide.

## Checking your answer
Estimate before you calculate, then check afterwards. If a shopkeeper sells 9 pens at KSh 20 each, the answer should be near 9 × 20 = 180. An answer of 18 or 1,800 would be clearly wrong. A quick estimate catches most slips.$lesson$,
 2, 300, true),
('00000000-0000-4000-8000-000000000003', 'stem-explorers', 'STEM Explorers', 'Science',
 'Explore plants, energy and fair experiments.', 'medium',
 $lesson$## How plants make food
Green plants make their own food by photosynthesis. Leaves capture light energy from the sun, roots absorb water from the soil, and tiny holes in the leaves take in carbon dioxide from the air. The plant uses these to make glucose, a sugar that stores energy, and releases oxygen.

## Parts and their jobs
- Roots absorb water and minerals and anchor the plant.
- The stem supports the plant and transports water and food.
- Leaves are the main site of photosynthesis.
- Flowers are for reproduction; they can form fruits and seeds.

## Energy changes
Energy is never used up; it changes form. A torch changes chemical energy in its battery into light and heat. A falling ball changes stored (potential) energy into movement (kinetic) energy. When you eat food, your body changes chemical energy into movement and heat.

## Fair tests
A fair test changes only one factor at a time and keeps everything else the same. If you want to test whether plants grow faster in sunlight or shade, use the same type of seed, the same soil and the same amount of water — only the light should differ. That way, any difference in growth can be linked to light.

## Recording observations
Scientists write down what they observe, with measurements where possible: "the seedling grew 2 cm in three days" is stronger evidence than "it grew a lot". Tables and simple graphs make patterns easier to see and conclusions easier to defend.$lesson$,
 3, 300, true),
('00000000-0000-4000-8000-000000000010', 'digital-safety-heroes', 'Digital Safety Heroes', 'Digital Skills',
 'Stay safe, kind and smart when using devices and the internet.', 'medium',
 $lesson$## Your information is valuable
Your full name, school, home address, photos and passwords are personal information. Sharing them with strangers online can put you at risk. A good rule: if you would not tell it to a stranger at the market, do not post it online.

## Passwords and codes
A strong password is long, hard to guess and used for only one account. Never share your password or a verification code with anyone — not even someone claiming to be from a company. Real companies do not ask for your password or codes.

## Think before you click or share
- A message promising a free prize for clicking a link is usually a trick.
- Check who sent a message before opening attachments or links.
- If a post makes you feel scared, confused or uncomfortable, stop and tell a trusted adult.
- Before sharing a photo or story about someone else, ask their permission.

## Be kind online
Words on a screen affect real people. Do not send mean messages, spread rumours or forward embarrassing photos. If someone is being unkind to you or a friend online, save the evidence, block the person if you can, and tell a trusted adult. Blocking and reporting are safety tools, not snitching.

## Balance your screen time
Devices are tools for learning and fun, but your body and brain also need sleep, exercise, reading and time with family and friends. Agree screen-time rules with your parents and keep devices out of the bedroom at night where possible.$lesson$,
 4, 300, true)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  subject = EXCLUDED.subject,
  description = EXCLUDED.description,
  age_tier = EXCLUDED.age_tier,
  lesson_content = EXCLUDED.lesson_content,
  sort_order = EXCLUDED.sort_order,
  time_limit_seconds = EXCLUDED.time_limit_seconds,
  is_active = true;

INSERT INTO public.learning_modules
  (id, slug, title, subject, description, age_tier, lesson_content, sort_order, time_limit_seconds, is_active)
VALUES
('00000000-0000-4000-8000-000000000011', 'kcse-maths-foundations', 'KCSE Maths Foundations', 'Mathematics',
 'Algebra, indices and percentages in KCSE style.', 'hard',
 $lesson$## Working with indices
The laws of indices save time and prevent errors. When multiplying powers with the same base, add the indices: a^m × a^n = a^(m+n). When dividing, subtract: a^m ÷ a^n = a^(m−n). A power of a power multiplies the indices: (a^m)^n = a^(mn). Any non-zero number to the power zero equals 1, and a negative index means a reciprocal: a^(−2) = 1/a^2.

Example: simplify (2^3 × 2^4) ÷ 2^5. Add the top indices to get 2^7, then subtract: 2^(7−5) = 2^2 = 4.

## Solving linear equations
Keep the equation balanced: whatever you do to one side, do to the other. For 3x + 7 = 25, subtract 7 from both sides to get 3x = 18, then divide by 3 to get x = 6. Always substitute back to check: 3(6) + 7 = 25. Correct.

For simultaneous equations, elimination or substitution both work. Choose the method that avoids fractions where possible, and present each step clearly — in KCSE marking, method marks reward visible working even if the final value slips.

## Percentages: increase, decrease and reverse
To increase a quantity by 15%, multiply by 1.15. To decrease by 15%, multiply by 0.85. A jacket priced at KSh 2,000 with a 15% discount costs 2,000 × 0.85 = KSh 1,700.

Reverse percentages undo the change. If a price after a 20% increase is KSh 2,400, the original price is 2,400 ÷ 1.20 = KSh 2,000 — not 2,400 minus 20% of 2,400. This is a common KCSE trap.

## Exam technique
- Read the question twice and underline what is being asked.
- Show working; a correct method with an arithmetic slip still earns marks.
- Give units where the quantity has them, and round only at the final step.
- If stuck, move on and return — one hard question should not consume the time for three easier ones.$lesson$,
 1, 420, true),
('00000000-0000-4000-8000-000000000012', 'english-mastery', 'English Mastery', 'English',
 'Comprehension, grammar and summary skills for secondary school.', 'hard',
 $lesson$## Comprehension: evidence first
KCSE comprehension rewards answers anchored in the passage. Before writing, locate the exact lines that support your point. If the question asks why a character acted in a certain way, your answer should combine the reason with textual evidence, expressed in your own words unless quotation is requested.

Distinguish literal questions (the answer is stated), inference questions (the answer is implied by clues) and vocabulary questions (meaning from context). Naming the question type tells you how to answer it.

## Grammar in use
Subject–verb agreement: a singular subject takes a singular verb. "The list of items is on the table" — the subject is "list", not "items". Watch collective nouns and phrases that come between subject and verb.

Tense consistency matters in composition. If your narrative begins in the past tense, keep it there unless you deliberately signal a shift. Examiners also reward varied sentence structure: combine short sentences with conjunctions and subordinate clauses instead of writing only simple sentences.

## Summary writing
A summary captures the main points of a passage in far fewer words, in your own language, without examples, repetition or personal opinion. Method:
- Read the passage and the summary question carefully; note what to include.
- Underline the key points that answer the question.
- Draft in continuous prose (unless points are requested), keeping the original order.
- Count your words and trim to the limit; exceeding it loses marks.

## Building vocabulary
Learn words in families and in context rather than as isolated lists. When you meet a new word, note its meaning, its part of speech and a sentence of your own using it. Precise vocabulary — "reluctant" instead of "not wanting" — lifts both comprehension answers and compositions.$lesson$,
 2, 420, true),
('00000000-0000-4000-8000-000000000005', 'biology-foundations', 'Biology Foundations', 'Biology',
 'Revise cells, photosynthesis and ecology.', 'hard',
 $lesson$## Cells: the unit of life
All living organisms are made of cells. Plant and animal cells share a cell membrane, cytoplasm, a nucleus containing DNA, and mitochondria where respiration releases energy. Plant cells additionally have a cellulose cell wall, a large permanent vacuole, and chloroplasts containing the green pigment chlorophyll.

Structure matches function: root hair cells have a large surface area for absorbing water; red blood cells have no nucleus, leaving more room for haemoglobin to carry oxygen.

## Photosynthesis
In photosynthesis, chlorophyll absorbs light energy. Carbon dioxide and water are converted into glucose and oxygen. The glucose may be used in respiration, stored as starch, or built into cellulose and other compounds.

The rate of photosynthesis is limited by whichever factor is in shortest supply — light intensity, carbon dioxide concentration or temperature. This is the limiting factor principle, and it explains why adding more light does not help if carbon dioxide is already the bottleneck.

## Enzymes
Enzymes are protein catalysts that speed up reactions without being used up. Each enzyme fits a specific substrate, like a lock and key. Activity rises with temperature up to an optimum, then falls sharply as the enzyme denatures — its shape changes and the substrate no longer fits. pH extremes denature enzymes in the same way.

## Ecology basics
A habitat is where an organism lives; its niche is its role, including what it eats and what eats it. Energy flows through food chains from producers to consumers, with most energy lost as heat, movement and waste at each level — which is why food chains rarely exceed four or five links. Decomposers recycle nutrients back into the soil, completing the cycle.$lesson$,
 3, 420, true),
('00000000-0000-4000-8000-000000000006', 'digital-thinking', 'Digital Thinking', 'Digital Skills',
 'Practise reliable research and safer digital habits.', 'hard',
 $lesson$## Evaluating online information
Before trusting an online claim, check who published it, what evidence they offer, and when it was published. A dramatic headline with no named author, no sources and no date deserves suspicion. Cross-check surprising claims against at least two independent, reputable sources — if only one site is reporting it, wait.

Watch for manipulated images and out-of-context quotes. Reverse image search and reading beyond the headline expose many misleading posts.

## Protecting your accounts
Use a unique, long passphrase for every important account, and turn on two-factor authentication where available. Never share verification codes: anyone asking for one is trying to take over your account, whatever story they tell. Keep software updated, because updates close security holes that attackers actively exploit.

## Thinking like a programmer
Computational thinking breaks problems into parts: decompose the problem, spot patterns, ignore irrelevant detail (abstraction), and write step-by-step instructions (an algorithm). Before coding, trace your algorithm by hand with sample values. Most bugs are logic errors visible on paper long before they appear on screen.

## Your digital footprint
Posts, photos and comments can be copied and kept long after you delete them. Employers and institutions do look at public profiles. Post as if a future employer, teacher and your grandmother will all read it — because one day, they might. Privacy settings help, but they are not a guarantee; the safest post is the one you would defend in person.$lesson$,
 4, 420, true)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  subject = EXCLUDED.subject,
  description = EXCLUDED.description,
  age_tier = EXCLUDED.age_tier,
  lesson_content = EXCLUDED.lesson_content,
  sort_order = EXCLUDED.sort_order,
  time_limit_seconds = EXCLUDED.time_limit_seconds,
  is_active = true;

-- ---------------------------------------------------------------- seed quizzes
-- 5 questions per module. correct_option must match one of options.
INSERT INTO public.learning_quiz_items (module_id, prompt, options, correct_option, explanation, sort_order)
SELECT m.id, q.prompt, q.options::jsonb, q.correct_option, q.explanation, q.sort_order
FROM (VALUES
('number-safari', 'What number comes after 4?', '["3","5","6"]', '5', 'Counting forward adds one. After 4 comes 5.', 1),
('number-safari', 'What is 2 + 3?', '["4","5","6"]', '5', 'Combine two objects and three more: there are five altogether.', 2),
('number-safari', 'Which group has more: 6 or 4?', '["4","6","They are equal"]', '6', 'Six is greater than four, so the group of six has more.', 3),
('number-safari', 'What is 5 + 2? Count on from 5.', '["6","7","8"]', '7', 'Start at 5 and count on two: 6, 7.', 4),
('number-safari', 'Which number comes after 9?', '["8","10","11"]', '10', 'After 9 comes 10, because 10 is one more than 9.', 5),
('story-detectives', 'Amina planted a seed. She watered it every day. What helped the seed grow?', '["Water","A loud song","A toy"]', 'Water', 'The story says Amina watered the seed every day.', 1),
('story-detectives', 'Who planted the seed?', '["Amina","Her teacher","A bird"]', 'Amina', 'Amina is the person named as planting the seed.', 2),
('story-detectives', 'What is the story mostly about?', '["Growing a plant","Buying a book","Playing football"]', 'Growing a plant', 'The events are about planting and caring for a seed.', 3),
('story-detectives', 'Where did Amina plant the seed?', '["In her garden","At the shop","On a bus"]', 'In her garden', 'The story says she planted it in her garden.', 4),
('story-detectives', 'What pushed out of the soil?', '["A small green shoot","A big tree","A flower pot"]', 'A small green shoot', 'The story says a small green shoot pushed out of the soil.', 5),
('nature-explorers', 'What do most plants need to grow well?', '["Sunlight, water and air","Toys and songs","Shoes and hats"]', 'Sunlight, water and air', 'Plants need sunlight, water and air to grow well.', 1),
('nature-explorers', 'Which part of a plant drinks water from the soil?', '["Roots","Flowers","Fruit"]', 'Roots', 'Roots grow under the soil and take in water.', 2),
('nature-explorers', 'What do leaves do?', '["Catch sunlight to help make food","Drink milk","Make rain"]', 'Catch sunlight to help make food', 'Leaves catch sunlight and help the plant make its food.', 3),
('nature-explorers', 'Which of these is a living thing?', '["A stone","A goat","A cup"]', 'A goat', 'A goat grows, eats and drinks, so it is living. A stone and a cup are non-living.', 4),
('nature-explorers', 'Where does a bird rest and keep its eggs?', '["In a nest","In a shoe","Under a stone"]', 'In a nest', 'A bird builds a nest as its shelter.', 5),
('sounds-and-words', 'Which word starts with the b sound?', '["Ball","Sun","Fish"]', 'Ball', 'Ball starts with the letter B, which says buh.', 1),
('sounds-and-words', 'What word do the sounds c-a-t make?', '["Cat","Can","Cup"]', 'Cat', 'Put the sounds together: c-a-t makes cat.', 2),
('sounds-and-words', 'Which word rhymes with hat?', '["Cat","Dog","Sun"]', 'Cat', 'Cat and hat end with the same sound, so they rhyme.', 3),
('sounds-and-words', 'What is the first sound in fish?', '["The f sound","The sh sound","The m sound"]', 'The f sound', 'Fish starts with the f sound. The sh sound is at the end.', 4),
('sounds-and-words', 'What word do the sounds s-u-n make?', '["Run","Sun","Hen"]', 'Sun', 'Put the sounds together: s-u-n makes sun.', 5),
('reading-quest', 'In the Baraka village passage, why did Wanjiru suggest planting sorghum?', '["Sorghum needs less water than maize","Sorghum grows in the dark","Maize was too expensive to sell"]', 'Sorghum needs less water than maize', 'The passage says sorghum was chosen because it needs less water.', 1),
('reading-quest', 'What is the main idea of the Baraka village passage?', '["Changing to a drought-resistant crop helped the village","Meetings should be held under trees","Seed stores should be locked"]', 'Changing to a drought-resistant crop helped the village', 'The whole passage shows the crop change solving the problem of failed rains.', 2),
('reading-quest', 'What can we infer about Wanjiru from the passage?', '["Her advice earned the farmers trust","She owned the biggest farm","She disliked maize"]', 'Her advice earned the farmers trust', 'The farmers followed her suggestion and copied it the next season, which shows trust.', 3),
('reading-quest', 'In the passage, the word withered most nearly means:', '["Dried up and shrivelled","Grew taller","Turned green"]', 'Dried up and shrivelled', 'After failed rains the maize withered, meaning it dried up.', 4),
('reading-quest', 'How much of their land did the farmers first plant with sorghum?', '["Half of it","All of it","None of it"]', 'Half of it', 'They agreed to try sorghum on half their land first.', 5)
) AS q(slug, prompt, options, correct_option, explanation, sort_order)
JOIN public.learning_modules m ON m.slug = q.slug
ON CONFLICT (module_id, sort_order) DO UPDATE SET
  prompt = EXCLUDED.prompt,
  options = EXCLUDED.options,
  correct_option = EXCLUDED.correct_option,
  explanation = EXCLUDED.explanation;

INSERT INTO public.learning_quiz_items (module_id, prompt, options, correct_option, explanation, sort_order)
SELECT m.id, q.prompt, q.options::jsonb, q.correct_option, q.explanation, q.sort_order
FROM (VALUES
('math-patterns', 'What comes next: 3, 6, 9, 12, ...?', '["13","14","15"]', '15', 'The sequence increases by 3 each time, so after 12 comes 15.', 1),
('math-patterns', 'Which fraction is equivalent to 1/2?', '["2/4","1/3","3/5"]', '2/4', 'Multiplying numerator and denominator by 2 gives 2/4, the same amount.', 2),
('math-patterns', 'A bus has 40 seats and 27 are occupied. How many are empty?', '["13","17","23"]', '13', 'Subtract the occupied seats from the total: 40 minus 27 equals 13.', 3),
('math-patterns', 'What comes next: 2, 4, 8, 16, ...?', '["20","24","32"]', '32', 'Each term doubles, so after 16 comes 32.', 4),
('math-patterns', 'Six crates hold 24 bottles each. How many bottles in total?', '["120","144","30"]', '144', 'Equal groups means multiply: 6 times 24 equals 144.', 5),
('stem-explorers', 'Which part of a plant takes in most water from soil?', '["Roots","Petals","Fruit"]', 'Roots', 'Roots absorb water and minerals from the soil.', 1),
('stem-explorers', 'What is the main energy source for photosynthesis?', '["Sunlight","Sound","Wind"]', 'Sunlight', 'Plants capture light energy to make glucose.', 2),
('stem-explorers', 'Why should a fair test change only one factor at a time?', '["To know what caused the result","To finish faster","To use fewer notes"]', 'To know what caused the result', 'Changing one factor helps link the outcome to that factor.', 3),
('stem-explorers', 'A torch changes battery energy mainly into:', '["Light and heat","Sound only","Water"]', 'Light and heat', 'Chemical energy in the battery becomes light and heat energy.', 4),
('stem-explorers', 'Which observation is the strongest evidence?', '["The seedling grew 2 cm in three days","It grew a lot","It looked nice"]', 'The seedling grew 2 cm in three days', 'A measurement is stronger evidence than a vague description.', 5),
('digital-safety-heroes', 'Which of these is personal information you should not share with strangers online?', '["Your home address","Your favourite colour","The name of a story you like"]', 'Your home address', 'Your address, school, photos and passwords are personal and should stay private.', 1),
('digital-safety-heroes', 'What should you do with a verification code sent to your phone?', '["Keep it secret and never share it","Send it to anyone who asks","Post it online"]', 'Keep it secret and never share it', 'Real companies never ask for your password or verification codes.', 2),
('digital-safety-heroes', 'A message says you won a free prize if you click a link. What is the safest action?', '["Do not click; tell a trusted adult","Click quickly before it expires","Forward it to friends"]', 'Do not click; tell a trusted adult', 'Prize messages with links are usually tricks to steal information.', 3),
('digital-safety-heroes', 'Someone sends mean messages to your friend online. What should you do?', '["Save evidence, block if you can, and tell a trusted adult","Send mean messages back","Forward the messages to everyone"]', 'Save evidence, block if you can, and tell a trusted adult', 'Blocking, reporting and telling an adult keeps people safe.', 4),
('digital-safety-heroes', 'Before sharing a photo of someone else, you should:', '["Ask their permission","Share it quickly","Add a funny caption"]', 'Ask their permission', 'Always ask permission before sharing photos or stories about others.', 5),
('kcse-maths-foundations', 'Simplify (2^3 x 2^4) divided by 2^5.', '["2","4","8"]', '4', 'Add the top indices to get 2^7, subtract 5 to get 2^2, which equals 4.', 1),
('kcse-maths-foundations', 'Solve 3x + 7 = 25.', '["x = 5","x = 6","x = 7"]', 'x = 6', 'Subtract 7 from both sides: 3x = 18, so x = 6. Check: 3(6) + 7 = 25.', 2),
('kcse-maths-foundations', 'A jacket costs KSh 2,000 with a 15% discount. What do you pay?', '["KSh 1,700","KSh 1,850","KSh 300"]', 'KSh 1,700', 'A 15% decrease means multiply by 0.85: 2,000 x 0.85 = 1,700.', 3),
('kcse-maths-foundations', 'After a 20% increase, a price is KSh 2,400. What was the original price?', '["KSh 1,920","KSh 2,000","KSh 2,880"]', 'KSh 2,000', 'Reverse the increase by dividing by 1.20: 2,400 divided by 1.20 equals 2,000.', 4),
('kcse-maths-foundations', 'What is 5^0?', '["0","1","5"]', '1', 'Any non-zero number raised to the power zero equals 1.', 5)
) AS q(slug, prompt, options, correct_option, explanation, sort_order)
JOIN public.learning_modules m ON m.slug = q.slug
ON CONFLICT (module_id, sort_order) DO UPDATE SET
  prompt = EXCLUDED.prompt,
  options = EXCLUDED.options,
  correct_option = EXCLUDED.correct_option,
  explanation = EXCLUDED.explanation;

INSERT INTO public.learning_quiz_items (module_id, prompt, options, correct_option, explanation, sort_order)
SELECT m.id, q.prompt, q.options::jsonb, q.correct_option, q.explanation, q.sort_order
FROM (VALUES
('english-mastery', 'Which sentence has correct subject-verb agreement?', '["The list of items is on the table","The list of items are on the table","The list of items were on the table"]', 'The list of items is on the table', 'The subject is list (singular), so the verb is is.', 1),
('english-mastery', 'An inference question asks you to:', '["Draw a conclusion from clues in the passage","Copy a sentence word for word","Give your personal opinion"]', 'Draw a conclusion from clues in the passage', 'Inference means concluding from textual clues, not guessing or opining.', 2),
('english-mastery', 'In summary writing, you should:', '["Use your own words and leave out examples","Copy whole sentences from the passage","Add your own opinion at the end"]', 'Use your own words and leave out examples', 'A summary keeps main points in your own language, without examples or opinion.', 3),
('english-mastery', 'The word reluctant most nearly means:', '["Unwilling","Excited","Careless"]', 'Unwilling', 'Reluctant describes someone who is unwilling or hesitant.', 4),
('english-mastery', 'Why keep a narrative in one tense?', '["Tense consistency keeps the writing clear and correct","It makes the story longer","Examiners only accept past tense"]', 'Tense consistency keeps the writing clear and correct', 'Shifting tenses without signalling confuses the reader and loses marks.', 5),
('biology-foundations', 'Which pigment absorbs light energy for photosynthesis?', '["Chlorophyll","Haemoglobin","Keratin"]', 'Chlorophyll', 'Chlorophyll in chloroplasts absorbs light.', 1),
('biology-foundations', 'What is one product of photosynthesis?', '["Glucose","Nitrogen gas","Protein"]', 'Glucose', 'Photosynthesis makes glucose and releases oxygen.', 2),
('biology-foundations', 'Which factor can affect enzyme activity?', '["Temperature","The colour of a container","The page number"]', 'Temperature', 'Temperature can change enzyme activity and denature the enzyme if too high.', 3),
('biology-foundations', 'Why do red blood cells have no nucleus?', '["To leave more room for haemoglobin","To make them green","To help them divide"]', 'To leave more room for haemoglobin', 'Without a nucleus there is more space for haemoglobin to carry oxygen.', 4),
('biology-foundations', 'If light is plentiful but carbon dioxide is scarce, the rate of photosynthesis is limited by:', '["Carbon dioxide","Light intensity","The colour of the leaf"]', 'Carbon dioxide', 'The factor in shortest supply is the limiting factor.', 5),
('digital-thinking', 'Which is the strongest password practice?', '["Use a unique long passphrase","Reuse a short password","Share it with a friend"]', 'Use a unique long passphrase', 'A unique long passphrase is harder to guess and limits reuse risk.', 1),
('digital-thinking', 'How should you check a surprising online claim?', '["Compare reliable sources and evidence","Forward it immediately","Trust it if it has many emojis"]', 'Compare reliable sources and evidence', 'Check who published it and whether other reliable sources support it.', 2),
('digital-thinking', 'A large project feels difficult. What is a useful first step?', '["Break it into smaller tasks","Ignore the instructions","Do every step at once"]', 'Break it into smaller tasks', 'Smaller steps make a complex problem easier to plan and test.', 3),
('digital-thinking', 'Someone asks for your verification code, claiming to be from your bank. You should:', '["Refuse; it is an account takeover attempt","Share it if they sound professional","Share half of it"]', 'Refuse; it is an account takeover attempt', 'No legitimate company asks for verification codes.', 4),
('digital-thinking', 'Your digital footprint means:', '["Posts and photos can be copied and kept after deletion","Only your search history","The size of your phone storage"]', 'Posts and photos can be copied and kept after deletion', 'Content can persist beyond deletion, so post what you can defend in person.', 5)
) AS q(slug, prompt, options, correct_option, explanation, sort_order)
JOIN public.learning_modules m ON m.slug = q.slug
ON CONFLICT (module_id, sort_order) DO UPDATE SET
  prompt = EXCLUDED.prompt,
  options = EXCLUDED.options,
  correct_option = EXCLUDED.correct_option,
  explanation = EXCLUDED.explanation;
