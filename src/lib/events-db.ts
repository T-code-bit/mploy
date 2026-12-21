import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * Untyped view of the Supabase client for the `events` table, which is
 * not yet in the generated Database types (same pattern as
 * marketplace-db.ts). RLS still enforces every rule server-side —
 * published-only for the public, full access for admins; this only
 * relaxes compile-time table/column checking. Rows are cast to the
 * explicit `MployEvent` interface in `@/lib/events` at the call site.
 *
 * TODO(coordinator): regenerate src/integrations/supabase/types.ts after
 * applying 20261221210000_events.sql, then replace eventsDb with the
 * typed `supabase` client and delete this file.
 */
export const eventsDb = supabase as unknown as SupabaseClient;

export const EVENT_COLUMNS =
  "id,title,slug,description,start_at,end_at,venue,city,is_online,join_url,image_url,registration_url,organizer,category,is_published,is_featured,created_at,updated_at";
