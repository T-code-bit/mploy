
import type {SupabaseClient} from "@supabase/supabase-js";
import {supabase} from "@/integrations/supabase/client";
export const sponsorsDb=supabase as unknown as SupabaseClient;
export const SLOT_COLUMNS="id,sponsor_name,logo_url,headline,description,cta_label,cta_url,placement,package_tier,starts_at,ends_at,is_published,sort_order,created_at,updated_at";
