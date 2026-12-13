DROP POLICY IF EXISTS "Active lessons are readable by signed-in users" ON public.learning_modules;
DROP POLICY IF EXISTS "Admins manage learning lessons" ON public.learning_modules;
CREATE POLICY "Families and admins read active lessons" ON public.learning_modules FOR SELECT TO authenticated
USING (is_active = true OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add learning lessons" ON public.learning_modules FOR INSERT TO authenticated
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update learning lessons" ON public.learning_modules FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete learning lessons" ON public.learning_modules FOR DELETE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE INDEX IF NOT EXISTS kid_learning_progress_module_id_idx ON public.kid_learning_progress (module_id);
CREATE INDEX IF NOT EXISTS kid_quiz_attempts_module_id_idx ON public.kid_quiz_attempts (module_id);

CREATE OR REPLACE FUNCTION public.has_kids_parent_pin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.kids_parent_settings
    WHERE parent_id = (select auth.uid())
  );
$$;
REVOKE ALL ON FUNCTION public.has_kids_parent_pin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_kids_parent_pin() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.save_kid_learning_checkpoint(p_kid_id uuid, p_module_id uuid, p_last_position integer, p_checkpoint jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.kid_profiles k
    WHERE k.id = p_kid_id
      AND (k.parent_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  ) THEN
    RAISE EXCEPTION 'Learner is not available to this account';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.kid_profiles k
    JOIN public.learning_modules m ON m.id = p_module_id AND m.age_tier = k.age_tier AND m.is_active
    JOIN public.kid_learning_progress p ON p.kid_id = k.id AND p.module_id = m.id
    WHERE k.id = p_kid_id AND p.status IN ('unlocked', 'in_progress', 'mastered')
  ) THEN
    RAISE EXCEPTION 'This lesson is locked or not available for this learner';
  END IF;
  IF p_last_position < 0 OR pg_column_size(coalesce(p_checkpoint, '{}'::jsonb)) > 8192 THEN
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

CREATE OR REPLACE FUNCTION public.submit_kid_quiz(p_kid_id uuid, p_module_id uuid, p_answers jsonb, p_duration_seconds integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_tier text; v_order integer; v_total integer; v_correct integer; v_score integer; v_review jsonb; v_next uuid; v_attempt_id uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.kid_profiles k JOIN public.kid_learning_progress p ON p.kid_id = k.id AND p.module_id = p_module_id
    WHERE k.id = p_kid_id
      AND (k.parent_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
      AND p.status IN ('unlocked', 'in_progress')
  ) THEN
    RAISE EXCEPTION 'This quiz is locked or not available';
  END IF;
  IF jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) > 100 THEN RAISE EXCEPTION 'Quiz answers are invalid'; END IF;
  SELECT age_tier INTO v_tier FROM public.kid_profiles WHERE id = p_kid_id;
  SELECT sort_order INTO v_order FROM public.learning_modules WHERE id = p_module_id AND is_active AND age_tier = v_tier;
  IF v_order IS NULL THEN RAISE EXCEPTION 'This quiz is not available for this learner'; END IF;
  SELECT count(*) INTO v_total FROM public.learning_quiz_items WHERE module_id = p_module_id;
  IF v_total = 0 OR jsonb_array_length(p_answers) <> v_total THEN RAISE EXCEPTION 'Submit an answer for every quiz question'; END IF;
  IF (SELECT count(DISTINCT answer.question_id) FROM jsonb_to_recordset(p_answers) AS answer(question_id uuid, selected_option text)) <> v_total THEN
    RAISE EXCEPTION 'Each quiz question must be answered once';
  END IF;
  SELECT count(*) FILTER (WHERE qi.correct_option = answers.selected_option),
         jsonb_agg(jsonb_build_object('question_id', qi.id, 'prompt', qi.prompt, 'selected_option', answers.selected_option,
           'correct_option', qi.correct_option, 'is_correct', qi.correct_option = answers.selected_option,
           'explanation', qi.explanation) ORDER BY qi.sort_order)
  INTO v_correct, v_review
  FROM jsonb_to_recordset(p_answers) AS answers(question_id uuid, selected_option text)
  JOIN public.learning_quiz_items qi ON qi.id = answers.question_id AND qi.module_id = p_module_id;
  IF (SELECT count(*) FROM jsonb_to_recordset(p_answers) AS answer(question_id uuid, selected_option text)
      WHERE NOT EXISTS (SELECT 1 FROM public.learning_quiz_items q WHERE q.id = answer.question_id AND q.module_id = p_module_id)) > 0 THEN
    RAISE EXCEPTION 'Quiz contains an unknown question';
  END IF;
  v_score := round(v_correct::numeric * 100 / v_total)::integer;
  INSERT INTO public.kid_quiz_attempts(kid_id, module_id, score_percent, duration_seconds, review)
  VALUES (p_kid_id, p_module_id, v_score, greatest(0, least(coalesce(p_duration_seconds, 0), 7200)), coalesce(v_review, '[]'::jsonb))
  RETURNING id INTO v_attempt_id;
  UPDATE public.kid_learning_progress SET
    status = CASE WHEN v_score >= 90 THEN 'mastered' ELSE 'in_progress' END,
    best_score = greatest(best_score, v_score), attempts_count = attempts_count + 1,
    checkpoint = jsonb_build_object('submitted', true, 'score_percent', v_score), updated_at = now()
  WHERE kid_id = p_kid_id AND module_id = p_module_id;
  IF v_score >= 90 THEN
    SELECT id INTO v_next FROM public.learning_modules
    WHERE age_tier = v_tier AND is_active AND sort_order > v_order ORDER BY sort_order LIMIT 1;
    IF v_next IS NOT NULL THEN
      INSERT INTO public.kid_learning_progress(kid_id, module_id, status)
      VALUES (p_kid_id, v_next, 'unlocked')
      ON CONFLICT (kid_id, module_id) DO UPDATE SET
        status = CASE WHEN public.kid_learning_progress.status = 'locked' THEN 'unlocked' ELSE public.kid_learning_progress.status END,
        updated_at = now();
    END IF;
  END IF;
  RETURN jsonb_build_object('attempt_id', v_attempt_id, 'module_id', p_module_id, 'score_percent', v_score,
    'correct_count', v_correct, 'total_count', v_total, 'passed', v_score >= 90, 'review', coalesce(v_review, '[]'::jsonb));
END;
$$;
REVOKE ALL ON FUNCTION public.submit_kid_quiz(uuid, uuid, jsonb, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_kid_quiz(uuid, uuid, jsonb, integer) TO authenticated, service_role;