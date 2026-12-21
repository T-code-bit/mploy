-- Events — public events page (/events) backed by public.events.
-- Published events are readable by everyone (anon + authenticated);
-- only admins (public.has_role(uid, 'admin'), the pattern used by the
-- marketplace/RLS-hardening migrations) can create, edit or delete.
-- Safe to re-run: table/indexes IF NOT EXISTS, policies/trigger dropped
-- before being recreated, seed ON CONFLICT DO NOTHING.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 200),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  start_at timestamptz NOT NULL,
  end_at timestamptz,
  venue text,
  city text,
  is_online boolean NOT NULL DEFAULT false,
  join_url text,
  image_url text,
  registration_url text,
  organizer text,
  category text,
  is_published boolean NOT NULL DEFAULT false,
  is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT events_end_after_start CHECK (end_at IS NULL OR end_at >= start_at)
);

CREATE INDEX IF NOT EXISTS events_slug_idx ON public.events (slug);
CREATE INDEX IF NOT EXISTS events_start_at_idx ON public.events (start_at);
CREATE INDEX IF NOT EXISTS events_published_start_idx
  ON public.events (is_published, start_at);

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.events TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated;
GRANT ALL ON public.events TO service_role;

DROP POLICY IF EXISTS "Published events are publicly readable" ON public.events;
CREATE POLICY "Published events are publicly readable"
ON public.events FOR SELECT TO anon, authenticated
USING (is_published = true);

DROP POLICY IF EXISTS "Admins view all events" ON public.events;
CREATE POLICY "Admins view all events"
ON public.events FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

DROP POLICY IF EXISTS "Admins insert events" ON public.events;
CREATE POLICY "Admins insert events"
ON public.events FOR INSERT TO authenticated
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

DROP POLICY IF EXISTS "Admins update events" ON public.events;
CREATE POLICY "Admins update events"
ON public.events FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

DROP POLICY IF EXISTS "Admins delete events" ON public.events;
CREATE POLICY "Admins delete events"
ON public.events FOR DELETE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

-- updated_at maintenance, reusing the existing shared trigger function
-- (public.update_updated_at_column from the earliest migrations).
DROP TRIGGER IF EXISTS update_events_updated_at ON public.events;
CREATE TRIGGER update_events_updated_at
BEFORE UPDATE ON public.events
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed: the one real event evidenced in the codebase
-- (src/components/PromoBanners.tsx — African Employability Summit 2026,
-- 5–6 November 2026 at The Nairobi National Polytechnic, Nairobi;
-- "Building Africa's future workforce. Connect. Empower. Employ.";
-- registration via AES_FORM_URL). It is in the past relative to this
-- migration, so it lands in the page's "Past events" section.
-- Times are date-based approximations (08:00–17:00 EAT) — the promo only
-- ever published the dates. No organizer is asserted beyond the promo
-- copy, so organizer is left null. No upcoming events are invented;
-- admins add them from the Admin Console → Events tab.
INSERT INTO public.events (
  title, slug, description, start_at, end_at, venue, city,
  is_online, registration_url, category, is_published, is_featured
) VALUES (
  'African Employability Summit 2026',
  'african-employability-summit-2026',
  'Building Africa''s future workforce. Connect. Empower. Employ.',
  '2026-11-05T08:00:00+03:00',
  '2026-11-06T17:00:00+03:00',
  'The Nairobi National Polytechnic',
  'Nairobi',
  false,
  'https://forms.gle/5KMudVrZ6d3DGxUu7',
  'Summit',
  true,
  false
)
ON CONFLICT (slug) DO NOTHING;
