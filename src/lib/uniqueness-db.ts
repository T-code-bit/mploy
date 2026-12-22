import { supabase } from "@/integrations/supabase/client";
import {
  computeTrustScore, emptyTrustSignals, profileCompleteness,
  type TrustScore, type TrustSignals, type WhatsAppAlertPrefs,
} from "./uniqueness";

/* eslint-disable @typescript-eslint/no-explicit-any */
const db = supabase as any;

/**
 * Trust signals via the server RPC (counts/flags only). Falls back to
 * computing from the member's own readable rows if the RPC is briefly
 * unavailable, so the score never hard-fails the page.
 */
export async function fetchTrustScore(userId: string, ownProfile?: any, emailVerified?: boolean): Promise<TrustScore> {
  try {
    const { data, error } = await db.rpc("get_trust_signals", { _user_id: userId });
    if (error) throw error;
    const s: TrustSignals = {
      profileCompleteness: Number(data?.profile_completeness ?? 0),
      emailVerified: Boolean(data?.email_verified),
      academyLessons: Number(data?.academy_lessons ?? 0),
      academyCertificate: Boolean(data?.academy_certificate),
      hasCv: Boolean(data?.has_cv),
      applications: Number(data?.applications ?? 0),
      positiveOutcomes: Number(data?.positive_outcomes ?? 0),
      employerVerified: Boolean(data?.employer_verified),
      verifiedListings: Number(data?.verified_listings ?? 0),
      approvedListings: Number(data?.approved_listings ?? 0),
    };
    return computeTrustScore(s);
  } catch {
    const s = emptyTrustSignals();
    s.profileCompleteness = profileCompleteness(ownProfile);
    s.emailVerified = Boolean(emailVerified);
    const [progress, apps] = await Promise.all([
      db.from("academy_progress").select("lesson_key").eq("user_id", userId),
      db.from("applications").select("status,cv_url,resume_url").eq("applicant_id", userId),
    ]);
    s.academyLessons = progress.data?.length ?? 0;
    const rows = apps.data ?? [];
    s.applications = rows.length;
    s.hasCv = rows.some((a: any) => a.cv_url || a.resume_url);
    s.positiveOutcomes = rows.filter((a: any) => ["shortlisted", "hired", "accepted"].includes(a.status)).length;
    return computeTrustScore(s);
  }
}

export interface VerifiedEmployer {
  employer_id: string; company: string; contact_name: string | null;
  avatar_url: string | null; company_website: string | null;
  badge_verified: boolean; verified_jobs: number; live_jobs: number;
  locations: string[];
}

export async function fetchVerifiedEmployers(): Promise<VerifiedEmployer[]> {
  const { data, error } = await db.rpc("get_verified_employers");
  if (!error && Array.isArray(data)) return data as VerifiedEmployer[];
  // Fallback: derive from live verified job listings (public rows).
  const { data: jobs } = await db.from("jobs")
    .select("employer_id,company,location,is_verified")
    .eq("is_active", true).eq("is_verified", true);
  const byEmployer = new Map<string, VerifiedEmployer>();
  for (const j of jobs ?? []) {
    const row = byEmployer.get(j.employer_id) ?? {
      employer_id: j.employer_id, company: j.company, contact_name: null,
      avatar_url: null, company_website: null, badge_verified: false,
      verified_jobs: 0, live_jobs: 0, locations: [],
    };
    row.verified_jobs += 1; row.live_jobs += 1;
    if (j.location && !row.locations.includes(j.location)) row.locations.push(j.location);
    byEmployer.set(j.employer_id, row);
  }
  return [...byEmployer.values()];
}

export interface SuccessStats {
  certificates_issued: number; hires: number; shortlisted: number;
  applications: number; approved_listings: number;
  verified_jobs_live: number; approved_stories: number;
}

export async function fetchSuccessStats(): Promise<SuccessStats> {
  const { data, error } = await db.rpc("get_success_stats");
  if (error || !data) {
    return { certificates_issued: 0, hires: 0, shortlisted: 0, applications: 0, approved_listings: 0, verified_jobs_live: 0, approved_stories: 0 };
  }
  return data as SuccessStats;
}

export interface SuccessStory {
  id: string; display_name: string; headline: string; story: string;
  county: string | null; status: string; created_at: string;
}

export async function fetchApprovedStories(): Promise<SuccessStory[]> {
  const { data, error } = await db.from("success_stories")
    .select("id,display_name,headline,story,county,status,created_at")
    .eq("status", "approved").order("created_at", { ascending: false }).limit(24);
  if (error) return [];
  return (data ?? []) as SuccessStory[];
}

export async function submitSuccessStory(userId: string, input: {
  displayName: string; headline: string; story: string; county?: string;
}): Promise<void> {
  const { error } = await db.from("success_stories").insert({
    user_id: userId,
    display_name: input.displayName.trim(),
    headline: input.headline.trim(),
    story: input.story.trim(),
    county: input.county?.trim() || null,
    status: "pending",
  });
  if (error) throw error;
}

export async function fetchWhatsAppPrefs(userId: string): Promise<WhatsAppAlertPrefs> {
  const { data } = await db.from("profiles")
    .select("whatsapp_alerts_opt_in,whatsapp_alert_counties,whatsapp_alert_categories")
    .eq("user_id", userId).maybeSingle();
  return {
    optIn: Boolean(data?.whatsapp_alerts_opt_in),
    counties: data?.whatsapp_alert_counties ?? [],
    categories: data?.whatsapp_alert_categories ?? [],
  };
}

export async function saveWhatsAppPrefs(userId: string, prefs: WhatsAppAlertPrefs): Promise<void> {
  const { error } = await db.from("profiles").update({
    whatsapp_alerts_opt_in: prefs.optIn,
    whatsapp_alert_counties: prefs.counties,
    whatsapp_alert_categories: prefs.categories,
  }).eq("user_id", userId);
  if (error) throw error;
}
