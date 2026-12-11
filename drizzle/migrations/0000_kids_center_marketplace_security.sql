CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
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

CREATE TABLE public.kids_parent_settings (
  parent_id uuid PRIMARY KEY,
  pin_hash text NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.kids_parent_settings TO service_role;
ALTER TABLE public.kids_parent_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.learning_modules (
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
GRANT SELECT ON public.learning_modules TO authenticated;
GRANT ALL ON public.learning_modules TO service_role;
ALTER TABLE public.learning_modules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active lessons are readable by signed-in users"
ON public.learning_modules FOR SELECT TO authenticated USING (is_active = true);
CREATE POLICY "Admins manage learning lessons"
ON public.learning_modules FOR ALL TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE TABLE public.kid_profiles (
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
CREATE INDEX kid_profiles_parent_id_idx ON public.kid_profiles (parent_id, created_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kid_profiles TO authenticated;
GRANT ALL ON public.kid_profiles TO service_role;
ALTER TABLE public.kid_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Parents and admins manage child profiles"
ON public.kid_profiles FOR ALL TO authenticated
USING (
  parent_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
)
WITH CHECK (
  parent_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

CREATE TABLE public.kid_learning_progress (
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
CREATE INDEX kid_learning_progress_kid_updated_idx ON public.kid_learning_progress (kid_id, updated_at DESC);
GRANT SELECT ON public.kid_learning_progress TO authenticated;
GRANT ALL ON public.kid_learning_progress TO service_role;
ALTER TABLE public.kid_learning_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Parents and admins view learning progress"
ON public.kid_learning_progress FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.kid_profiles k WHERE k.id = kid_id AND k.parent_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

CREATE TABLE public.learning_quiz_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL REFERENCES public.learning_modules(id) ON DELETE CASCADE,
  prompt text NOT NULL,
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array'),
  correct_option text NOT NULL,
  explanation text NOT NULL,
  sort_order integer NOT NULL,
  UNIQUE (module_id, sort_order)
);
GRANT ALL ON public.learning_quiz_items TO service_role;
ALTER TABLE public.learning_quiz_items ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.kid_quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kid_id uuid NOT NULL REFERENCES public.kid_profiles(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.learning_modules(id) ON DELETE CASCADE,
  score_percent integer NOT NULL CHECK (score_percent BETWEEN 0 AND 100),
  duration_seconds integer NOT NULL DEFAULT 0,
  review jsonb NOT NULL DEFAULT '[]'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX kid_quiz_attempts_kid_submitted_idx ON public.kid_quiz_attempts (kid_id, submitted_at DESC);
GRANT SELECT ON public.kid_quiz_attempts TO authenticated;
GRANT ALL ON public.kid_quiz_attempts TO service_role;
ALTER TABLE public.kid_quiz_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Parents and admins view submitted quiz results"
ON public.kid_quiz_attempts FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.kid_profiles k WHERE k.id = kid_id AND k.parent_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

CREATE TABLE public.seller_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  store_name text NOT NULL CHECK (char_length(store_name) BETWEEN 2 AND 80),
  public_phone text NOT NULL,
  city text NOT NULL DEFAULT '',
  delivery_coverage text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'suspended')),
  launch_plan text NOT NULL DEFAULT 'early_partner_free' CHECK (launch_plan IN ('early_partner_free', 'standard_monthly')),
  future_fee_usd numeric(6,2) NOT NULL DEFAULT 1.00,
  fee_disclosure_accepted_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX seller_accounts_user_id_idx ON public.seller_accounts (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seller_accounts TO authenticated;
GRANT SELECT (id, store_name, public_phone, city, bio, status, is_active) ON public.seller_accounts TO anon;
GRANT ALL ON public.seller_accounts TO service_role;
ALTER TABLE public.seller_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active seller storefronts are publicly readable"
ON public.seller_accounts FOR SELECT TO anon USING (status = 'active' AND is_active = true);
CREATE POLICY "Sellers and admins view seller accounts"
ON public.seller_accounts FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR status = 'active' OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Sellers and admins insert seller accounts"
ON public.seller_accounts FOR INSERT TO authenticated
WITH CHECK (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Sellers and admins update seller accounts"
ON public.seller_accounts FOR UPDATE TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Sellers and admins delete seller accounts"
ON public.seller_accounts FOR DELETE TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE TABLE public.marketplace_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.seller_accounts(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  author text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  price_kes integer NOT NULL CHECK (price_kes > 0),
  age_tier text NOT NULL CHECK (age_tier IN ('easy', 'medium', 'hard', 'all')),
  format text NOT NULL DEFAULT 'physical' CHECK (format IN ('physical', 'digital_pdf', 'stationery')),
  cover_url text,
  stock integer NOT NULL DEFAULT 1 CHECK (stock >= 0),
  requested_kids_safe boolean NOT NULL DEFAULT false,
  is_kids_safe boolean NOT NULL DEFAULT false,
  is_approved boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX marketplace_products_catalog_idx ON public.marketplace_products (is_active, is_approved, is_kids_safe, age_tier);
CREATE INDEX marketplace_products_seller_id_idx ON public.marketplace_products (seller_id, created_at DESC);
GRANT SELECT ON public.marketplace_products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_products TO authenticated;
GRANT ALL ON public.marketplace_products TO service_role;
ALTER TABLE public.marketplace_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved listings are public"
ON public.marketplace_products FOR SELECT TO anon
USING (
  is_active = true AND is_approved = true
  AND EXISTS (SELECT 1 FROM public.seller_accounts s WHERE s.id = seller_id AND s.status = 'active' AND s.is_active = true)
);
CREATE POLICY "Owners admins and the public see appropriate listings"
ON public.marketplace_products FOR SELECT TO authenticated
USING (
  (is_active = true AND is_approved = true AND EXISTS (SELECT 1 FROM public.seller_accounts s WHERE s.id = seller_id AND s.status = 'active' AND s.is_active = true))
  OR EXISTS (SELECT 1 FROM public.seller_accounts s WHERE s.id = seller_id AND s.user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);
CREATE POLICY "Sellers create their own listings"
ON public.marketplace_products FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM public.seller_accounts s WHERE s.id = seller_id AND s.user_id = (select auth.uid()) AND s.status = 'active' AND s.is_active = true)
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);
CREATE POLICY "Sellers and admins update their own listings"
ON public.marketplace_products FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.seller_accounts s WHERE s.id = seller_id AND s.user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.seller_accounts s WHERE s.id = seller_id AND s.user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);
CREATE POLICY "Sellers and admins delete their own listings"
ON public.marketplace_products FOR DELETE TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.seller_accounts s WHERE s.id = seller_id AND s.user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

CREATE OR REPLACE FUNCTION public.guard_marketplace_listing_controls()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT (select public.has_role((select auth.uid()), 'admin'::public.app_role)) THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_approved := false;
      NEW.is_kids_safe := false;
    ELSE
      IF NEW.seller_id IS DISTINCT FROM OLD.seller_id THEN RAISE EXCEPTION 'Listing seller cannot be changed'; END IF;
      IF NEW.is_approved IS DISTINCT FROM OLD.is_approved OR NEW.is_kids_safe IS DISTINCT FROM OLD.is_kids_safe THEN
        RAISE EXCEPTION 'Only administrators can approve or certify listings';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_marketplace_listing_controls
BEFORE INSERT OR UPDATE ON public.marketplace_products
FOR EACH ROW EXECUTE FUNCTION public.guard_marketplace_listing_controls();

CREATE OR REPLACE VIEW public.marketplace_catalog WITH (security_invoker = true) AS
SELECT p.id, p.seller_id, p.title, p.author, p.description, p.price_kes, p.age_tier,
       p.format, p.cover_url, p.stock, p.requested_kids_safe, p.is_kids_safe,
       s.store_name, s.public_phone AS seller_phone, s.city AS seller_city, s.bio AS seller_bio
FROM public.marketplace_products p
JOIN public.seller_accounts s ON s.id = p.seller_id
WHERE p.is_active = true AND p.is_approved = true AND s.status = 'active' AND s.is_active = true;
GRANT SELECT ON public.marketplace_catalog TO anon, authenticated;

INSERT INTO public.learning_modules (id, slug, title, subject, description, age_tier, lesson_content, sort_order, time_limit_seconds) VALUES
('00000000-0000-4000-8000-000000000001', 'number-safari', 'Number Safari', 'Numeracy', 'Count, compare and add with confidence.', 'easy', 'Count objects one at a time. When you add, combine two groups and count the total. The number after a number is one more than it.', 1, NULL),
('00000000-0000-4000-8000-000000000002', 'story-detectives', 'Story Detectives', 'Reading', 'Find the main idea and useful details in a short story.', 'easy', 'Read carefully, then ask: who is the story about, what happened, and where did it happen? The main idea is what the whole story is mostly about.', 2, NULL),
('00000000-0000-4000-8000-000000000003', 'stem-explorers', 'STEM Explorers', 'Science', 'Explore plants, energy and simple experiments.', 'medium', 'Plants make their own food using sunlight, water and carbon dioxide. The roots take in water, while leaves capture light. Observations help us test ideas fairly.', 1, 600),
('00000000-0000-4000-8000-000000000004', 'math-patterns', 'Math Patterns', 'Mathematics', 'Use number patterns, fractions and reasoning.', 'medium', 'A sequence follows a rule. Find the change between neighbouring terms before predicting the next value. Equivalent fractions name the same amount.', 2, 600),
('00000000-0000-4000-8000-000000000005', 'biology-foundations', 'Biology Foundations', 'Biology', 'Revise cells, photosynthesis and ecology.', 'hard', 'In photosynthesis, chlorophyll absorbs light energy. Carbon dioxide and water are converted into glucose and oxygen. Enzymes and temperature affect the rate of biological reactions.', 1, 900),
('00000000-0000-4000-8000-000000000006', 'digital-thinking', 'Digital Thinking', 'Digital Skills', 'Practise reliable research and safer digital habits.', 'hard', 'Check the author, evidence and publication date before trusting an online claim. Strong passwords are unique; never share verification codes. Break complex problems into smaller steps.', 2, 900)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.learning_quiz_items (module_id, prompt, options, correct_option, explanation, sort_order)
SELECT m.id, q.prompt, q.options::jsonb, q.correct_option, q.explanation, q.sort_order
FROM (VALUES
('number-safari', 'What number comes after 4?', '["3","5","6"]', '5', 'Counting forward adds one. After 4 comes 5.', 1),
('number-safari', 'What is 2 + 3?', '["4","5","6"]', '5', 'Combine two objects and three more: there are five altogether.', 2),
('number-safari', 'Which group has more: 6 or 4?', '["4","6","They are equal"]', '6', 'Six is greater than four, so the group of six has more.', 3),
('story-detectives', 'Amina planted a seed. She watered it every day. What helped the seed grow?', '["Water","A loud song","A toy"]', 'Water', 'The story says Amina watered the seed every day.', 1),
('story-detectives', 'Who planted the seed?', '["Amina","Her teacher","A bird"]', 'Amina', 'Amina is the person named as planting the seed.', 2),
('story-detectives', 'What is the story mostly about?', '["Growing a plant","Buying a book","Playing football"]', 'Growing a plant', 'The events are about planting and caring for a seed.', 3),
('stem-explorers', 'Which part of a plant takes in most water from soil?', '["Roots","Petals","Fruit"]', 'Roots', 'Roots absorb water and minerals from the soil.', 1),
('stem-explorers', 'What is the main energy source for photosynthesis?', '["Sunlight","Sound","Wind"]', 'Sunlight', 'Plants capture light energy to make glucose.', 2),
('stem-explorers', 'Why should a fair test change only one factor at a time?', '["To know what caused the result","To finish faster","To use fewer notes"]', 'To know what caused the result', 'Changing one factor helps link the outcome to that factor.', 3),
('math-patterns', 'What comes next: 3, 6, 9, 12, ...?', '["13","14","15"]', '15', 'The sequence increases by 3 each time.', 1),
('math-patterns', 'Which fraction is equivalent to 1/2?', '["2/4","1/3","3/5"]', '2/4', 'Multiplying both numerator and denominator by 2 gives 2/4.', 2),
('math-patterns', 'A bus has 40 seats and 27 are occupied. How many are empty?', '["13","17","23"]', '13', 'Subtract the occupied seats from the total: 40 − 27 = 13.', 3),
('biology-foundations', 'Which pigment absorbs light energy for photosynthesis?', '["Chlorophyll","Haemoglobin","Keratin"]', 'Chlorophyll', 'Chlorophyll in chloroplasts absorbs light.', 1),
('biology-foundations', 'What is one product of photosynthesis?', '["Glucose","Nitrogen gas","Protein"]', 'Glucose', 'Photosynthesis makes glucose and releases oxygen.', 2),
('biology-foundations', 'Which factor can affect enzyme activity?', '["Temperature","The colour of a container","The page number"]', 'Temperature', 'Temperature can change enzyme activity and reaction rate.', 3),
('digital-thinking', 'Which is the strongest password practice?', '["Use a unique long passphrase","Reuse a short password","Share it with a friend"]', 'Use a unique long passphrase', 'A unique long passphrase is harder to guess and limits reuse risk.', 1),
('digital-thinking', 'How should you check a surprising online claim?', '["Compare reliable sources and evidence","Forward it immediately","Trust it if it has many emojis"]', 'Compare reliable sources and evidence', 'Check who published it and whether other reliable sources support it.', 2),
('digital-thinking', 'A large project feels difficult. What is a useful first step?', '["Break it into smaller tasks","Ignore the instructions","Do every step at once"]', 'Break it into smaller tasks', 'Smaller steps make a complex problem easier to plan and test.', 3)
) AS q(slug, prompt, options, correct_option, explanation, sort_order)
JOIN public.learning_modules m ON m.slug = q.slug
ON CONFLICT (module_id, sort_order) DO NOTHING;

CREATE OR REPLACE FUNCTION public.create_kid_profile(p_display_name text, p_age integer, p_avatar_key text DEFAULT 'owl')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_kid public.kid_profiles; v_first_module uuid;
BEGIN
  IF (select auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in as the parent to create a learner'; END IF;
  IF p_age < 4 OR p_age > 18 THEN RAISE EXCEPTION 'Learner age must be from 4 to 18'; END IF;
  IF length(trim(coalesce(p_display_name, ''))) < 1 OR length(trim(p_display_name)) > 48 THEN RAISE EXCEPTION 'Enter a learner name under 48 characters'; END IF;
  INSERT INTO public.kid_profiles(parent_id, display_name, age, avatar_key)
  VALUES ((select auth.uid()), trim(p_display_name), p_age, coalesce(nullif(p_avatar_key, ''), 'owl'))
  RETURNING * INTO v_kid;
  SELECT id INTO v_first_module FROM public.learning_modules
    WHERE age_tier = v_kid.age_tier AND is_active ORDER BY sort_order LIMIT 1;
  IF v_first_module IS NOT NULL THEN
    INSERT INTO public.kid_learning_progress(kid_id, module_id, status)
    VALUES (v_kid.id, v_first_module, 'unlocked') ON CONFLICT (kid_id, module_id) DO NOTHING;
  END IF;
  RETURN jsonb_build_object('id', v_kid.id, 'display_name', v_kid.display_name, 'age', v_kid.age, 'age_tier', v_kid.age_tier, 'avatar_key', v_kid.avatar_key);
END;
$$;

CREATE OR REPLACE FUNCTION public.set_kids_parent_pin(p_pin text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions, pg_temp AS $$
BEGIN
  IF (select auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in as the parent'; END IF;
  IF p_pin !~ '^\d{4,6}$' THEN RAISE EXCEPTION 'Choose a 4 to 6 digit parent PIN'; END IF;
  INSERT INTO public.kids_parent_settings(parent_id, pin_hash, failed_attempts, locked_until, updated_at)
  VALUES ((select auth.uid()), extensions.crypt(p_pin, extensions.gen_salt('bf')), 0, NULL, now())
  ON CONFLICT (parent_id) DO UPDATE SET pin_hash = excluded.pin_hash, failed_attempts = 0, locked_until = NULL, updated_at = now();
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_kids_parent_pin(p_pin text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions, pg_temp AS $$
DECLARE v_settings public.kids_parent_settings;
BEGIN
  IF (select auth.uid()) IS NULL OR p_pin IS NULL OR p_pin !~ '^\d{4,6}$' THEN RETURN false; END IF;
  SELECT * INTO v_settings FROM public.kids_parent_settings WHERE parent_id = (select auth.uid()) FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF v_settings.locked_until IS NOT NULL AND v_settings.locked_until > now() THEN RETURN false; END IF;
  IF extensions.crypt(p_pin, v_settings.pin_hash) = v_settings.pin_hash THEN
    UPDATE public.kids_parent_settings SET failed_attempts = 0, locked_until = NULL, updated_at = now() WHERE parent_id = (select auth.uid());
    RETURN true;
  END IF;
  UPDATE public.kids_parent_settings
  SET failed_attempts = CASE WHEN failed_attempts >= 4 THEN 0 ELSE failed_attempts + 1 END,
      locked_until = CASE WHEN failed_attempts >= 4 THEN now() + interval '5 minutes' ELSE NULL END,
      updated_at = now()
  WHERE parent_id = (select auth.uid());
  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_kid_learning_checkpoint(p_kid_id uuid, p_module_id uuid, p_last_position integer, p_checkpoint jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.kid_profiles WHERE id = p_kid_id AND (parent_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))) THEN
    RAISE EXCEPTION 'Learner is not available to this account';
  END IF;
  IF p_last_position < 0 OR pg_column_size(coalesce(p_checkpoint, '{}'::jsonb)) > 8192 THEN RAISE EXCEPTION 'Learning checkpoint is invalid'; END IF;
  INSERT INTO public.kid_learning_progress(kid_id, module_id, status, last_position, checkpoint, updated_at)
  VALUES (p_kid_id, p_module_id, 'in_progress', p_last_position, coalesce(p_checkpoint, '{}'::jsonb), now())
  ON CONFLICT (kid_id, module_id) DO UPDATE SET
    status = CASE WHEN public.kid_learning_progress.status IN ('mastered', 'unlocked') THEN public.kid_learning_progress.status ELSE 'in_progress' END,
    last_position = excluded.last_position, checkpoint = excluded.checkpoint, updated_at = now();
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_kid_quiz(p_kid_id uuid, p_module_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_result jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.kid_profiles k JOIN public.kid_learning_progress p ON p.kid_id = k.id AND p.module_id = p_module_id
                 WHERE k.id = p_kid_id AND (k.parent_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
                   AND p.status IN ('unlocked', 'in_progress', 'mastered')) THEN
    RAISE EXCEPTION 'This quiz is locked or not available';
  END IF;
  SELECT jsonb_build_object(
    'module', jsonb_build_object('id', m.id, 'title', m.title, 'subject', m.subject, 'age_tier', m.age_tier, 'time_limit_seconds', m.time_limit_seconds),
    'questions', coalesce(jsonb_agg(jsonb_build_object('id', qi.id, 'prompt', qi.prompt, 'options', qi.options, 'sort_order', qi.sort_order) ORDER BY qi.sort_order), '[]'::jsonb)
  ) INTO v_result
  FROM public.learning_modules m LEFT JOIN public.learning_quiz_items qi ON qi.module_id = m.id
  WHERE m.id = p_module_id AND m.is_active GROUP BY m.id;
  IF v_result IS NULL THEN RAISE EXCEPTION 'Quiz not found'; END IF;
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_kid_quiz(p_kid_id uuid, p_module_id uuid, p_answers jsonb, p_duration_seconds integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_tier text; v_order integer; v_total integer; v_correct integer; v_score integer; v_review jsonb; v_next uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.kid_profiles k JOIN public.kid_learning_progress p ON p.kid_id = k.id AND p.module_id = p_module_id
                 WHERE k.id = p_kid_id AND (k.parent_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
                   AND p.status IN ('unlocked', 'in_progress')) THEN
    RAISE EXCEPTION 'This quiz is locked or not available';
  END IF;
  IF jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) > 100 THEN RAISE EXCEPTION 'Quiz answers are invalid'; END IF;
  SELECT age_tier INTO v_tier FROM public.kid_profiles WHERE id = p_kid_id;
  SELECT sort_order INTO v_order FROM public.learning_modules WHERE id = p_module_id AND is_active;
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
  VALUES (p_kid_id, p_module_id, v_score, greatest(0, least(coalesce(p_duration_seconds, 0), 7200)), coalesce(v_review, '[]'::jsonb));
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
  RETURN jsonb_build_object('score_percent', v_score, 'correct_count', v_correct, 'total_count', v_total,
    'passed', v_score >= 90, 'review', coalesce(v_review, '[]'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.register_seller(p_store_name text, p_public_phone text, p_city text, p_delivery_coverage text, p_bio text, p_accept_future_fee boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_seller public.seller_accounts;
BEGIN
  IF (select auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in to register as a seller'; END IF;
  IF p_accept_future_fee IS DISTINCT FROM true THEN RAISE EXCEPTION 'Please acknowledge the future monthly platform fee'; END IF;
  IF length(trim(coalesce(p_store_name, ''))) < 2 OR length(trim(coalesce(p_store_name, ''))) > 80 THEN RAISE EXCEPTION 'Store name must be 2 to 80 characters'; END IF;
  IF length(regexp_replace(coalesce(p_public_phone, ''), '\D', '', 'g')) < 9 THEN RAISE EXCEPTION 'Enter a valid seller contact number'; END IF;
  INSERT INTO public.seller_accounts(user_id, store_name, public_phone, city, delivery_coverage, bio, fee_disclosure_accepted_at)
  VALUES ((select auth.uid()), trim(p_store_name), trim(p_public_phone), trim(coalesce(p_city, '')), trim(coalesce(p_delivery_coverage, '')), trim(coalesce(p_bio, '')), now())
  ON CONFLICT (user_id) DO UPDATE SET store_name = excluded.store_name, public_phone = excluded.public_phone,
    city = excluded.city, delivery_coverage = excluded.delivery_coverage, bio = excluded.bio, updated_at = now()
  RETURNING * INTO v_seller;
  RETURN jsonb_build_object('id', v_seller.id, 'store_name', v_seller.store_name, 'status', v_seller.status,
    'launch_plan', v_seller.launch_plan, 'fee_disclosure_accepted_at', v_seller.fee_disclosure_accepted_at);
END;
$$;

REVOKE ALL ON FUNCTION public.create_kid_profile(text, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_kids_parent_pin(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.verify_kids_parent_pin(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_kid_learning_checkpoint(uuid, uuid, integer, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_kid_quiz(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_kid_quiz(uuid, uuid, jsonb, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.register_seller(text, text, text, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_kid_profile(text, integer, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_kids_parent_pin(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.verify_kids_parent_pin(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_kid_learning_checkpoint(uuid, uuid, integer, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_kid_quiz(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_kid_quiz(uuid, uuid, jsonb, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.register_seller(text, text, text, text, text, boolean) TO authenticated, service_role;