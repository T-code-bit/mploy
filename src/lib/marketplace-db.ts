import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * Untyped view of the Supabase client for marketplace objects that are not
 * yet in the generated Database types (marketplace_enquiries,
 * marketplace_products.approval_status, and the phone-free
 * marketplace_catalog view). RLS still enforces every rule server-side;
 * this only relaxes compile-time table/column checking.
 *
 * TODO(coordinator): regenerate src/integrations/supabase/types.ts after
 * applying 20261221200000_marketplace.sql, then replace marketplaceDb with
 * the typed `supabase` client and delete this file.
 */
export const marketplaceDb = supabase as unknown as SupabaseClient;
