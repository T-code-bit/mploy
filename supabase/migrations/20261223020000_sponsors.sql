-- Sponsored training/events revenue: admin-managed slots + public enquiries.
CREATE TABLE IF NOT EXISTS public.sponsored_slots(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 sponsor_name text NOT NULL CHECK(char_length(trim(sponsor_name)) BETWEEN 2 AND 160),
 logo_url text, headline text NOT NULL CHECK(char_length(trim(headline)) BETWEEN 2 AND 200),
 description text, cta_label text, cta_url text,
 placement text NOT NULL DEFAULT 'sponsors' CHECK(placement IN ('sponsors','academy','events','home')),
 package_tier text NOT NULL DEFAULT 'training',
 starts_at timestamptz, ends_at timestamptz,
 is_published boolean NOT NULL DEFAULT false, sort_order int NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(ends_at IS NULL OR starts_at IS NULL OR ends_at>=starts_at),
 CHECK(cta_url IS NULL OR cta_url ~ '^https?://'), CHECK(logo_url IS NULL OR logo_url ~ '^https?://'));
CREATE TABLE IF NOT EXISTS public.sponsor_enquiries(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organisation text NOT NULL CHECK(char_length(trim(organisation)) BETWEEN 2 AND 160),
 contact_name text NOT NULL CHECK(char_length(trim(contact_name)) BETWEEN 2 AND 120),
 email text NOT NULL CHECK(email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
 phone text, package_id text NOT NULL DEFAULT 'training' CHECK(package_id IN ('training','event','title','custom')),
 message text NOT NULL CHECK(char_length(trim(message)) BETWEEN 10 AND 3000),
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','won','lost')),
 created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.sponsored_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsor_enquiries ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.sponsored_slots TO anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.sponsored_slots TO authenticated;
GRANT SELECT,UPDATE,DELETE ON public.sponsor_enquiries TO authenticated;
GRANT ALL ON public.sponsored_slots,public.sponsor_enquiries TO service_role;
DROP POLICY IF EXISTS "Published sponsored slots public" ON public.sponsored_slots;
CREATE POLICY "Published sponsored slots public" ON public.sponsored_slots FOR SELECT TO anon,authenticated
 USING(is_published=true AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>=now()));
DROP POLICY IF EXISTS "Admins manage sponsored slots" ON public.sponsored_slots;
CREATE POLICY "Admins manage sponsored slots" ON public.sponsored_slots FOR ALL TO authenticated
 USING((select public.has_role((select auth.uid()),'admin'::public.app_role)))
 WITH CHECK((select public.has_role((select auth.uid()),'admin'::public.app_role)));
DROP POLICY IF EXISTS "Admins manage sponsor enquiries" ON public.sponsor_enquiries;
CREATE POLICY "Admins manage sponsor enquiries" ON public.sponsor_enquiries FOR ALL TO authenticated
 USING((select public.has_role((select auth.uid()),'admin'::public.app_role)))
 WITH CHECK((select public.has_role((select auth.uid()),'admin'::public.app_role)));
DROP TRIGGER IF EXISTS update_sponsored_slots_updated_at ON public.sponsored_slots;
CREATE TRIGGER update_sponsored_slots_updated_at BEFORE UPDATE ON public.sponsored_slots
 FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
