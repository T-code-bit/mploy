import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  COUNTY_NAMES, jobMatchesAlert, whatsAppSubscribeUrl, type WhatsAppAlertPrefs,
} from "@/lib/uniqueness";
import { fetchWhatsAppPrefs, saveWhatsAppPrefs } from "@/lib/uniqueness-db";

const CATEGORIES = ["Technology", "Healthcare", "Education", "Finance", "Sales", "Transport", "Hospitality", "Construction", "Agriculture", "General"];

/**
 * WhatsApp job alerts opt-in. Preferences are stored on the profile and
 * matched against live jobs below. Automated WhatsApp sends need a
 * WhatsApp Business API account (pending) — until then, subscribing
 * opens WhatsApp with the preferences prefilled, and members can share
 * any job to WhatsApp from the job board. We say this plainly in the UI.
 */
export const WhatsAppAlertsCard = () => {
  const { user, profile } = useAuth();
  const [prefs, setPrefs] = useState<WhatsAppAlertPrefs>({ optIn: false, counties: [], categories: [] });
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetchWhatsAppPrefs(user.id).then((p) => { setPrefs(p); setLoaded(true); }).catch(() => setLoaded(true));
  }, [user]);

  const { data: jobs = [] } = useQuery({
    queryKey: ["whatsapp-alert-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs")
        .select("id,title,company,location,category,type,is_verified")
        .eq("is_active", true).order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data ?? [];
    },
    enabled: prefs.optIn,
  });
  const matches = useMemo(() => jobs.filter((j) => jobMatchesAlert(j, prefs)), [jobs, prefs]);

  if (!user) return null;

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const save = async (next: WhatsAppAlertPrefs) => {
    setPrefs(next);
    setSaving(true);
    try {
      await saveWhatsAppPrefs(user.id, next);
      toast.success(next.optIn ? "WhatsApp job alerts on — preferences saved." : "WhatsApp job alerts off.");
    } catch (e: any) {
      toast.error(e.message || "Could not save alert preferences.");
    } finally { setSaving(false); }
  };

  return (
    <section aria-label="WhatsApp job alerts" className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <h2 className="flex items-center gap-2 font-display font-bold text-foreground">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600"><MessageCircle className="h-4 w-4" /></span>
        WhatsApp job alerts
      </h2>
      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
        Opt in and pick your counties and categories. Your preferences are saved to your
        profile{profile?.phone ? ` for ${profile.phone}` : " — add your phone number above first"}.
        Automated WhatsApp sending is being set up; for now, tap “Confirm on WhatsApp” to
        send us your preferences, and we will alert you from the M-Ploy number.
      </p>

      <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3">
        <span className="text-sm font-semibold text-foreground">Send me job alerts on WhatsApp</span>
        <input
          type="checkbox" className="h-5 w-5 shrink-0 accent-emerald-600"
          checked={prefs.optIn} disabled={!loaded || saving}
          onChange={(e) => void save({ ...prefs, optIn: e.target.checked })}
          aria-label="Opt in to WhatsApp job alerts"
        />
      </label>

      {prefs.optIn && (
        <>
          <p className="mt-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">Counties (none = all Kenya)</p>
          <div className="mt-2 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pr-1">
            {COUNTY_NAMES.map((c) => (
              <button key={c} type="button" aria-pressed={prefs.counties.includes(c)}
                onClick={() => void save({ ...prefs, counties: toggle(prefs.counties, c) })}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${prefs.counties.includes(c) ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
                {c}
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">Categories (none = all)</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button key={c} type="button" aria-pressed={prefs.categories.includes(c)}
                onClick={() => void save({ ...prefs, categories: toggle(prefs.categories, c) })}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${prefs.categories.includes(c) ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
                {c}
              </button>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-emerald-600/20 bg-emerald-500/5 p-3.5 text-xs leading-relaxed text-muted-foreground">
            {matches.length > 0 ? (
              <>
                <p className="font-semibold text-foreground">{matches.length} live job{matches.length === 1 ? "" : "s"} match your alerts right now:</p>
                <ul className="mt-1.5 space-y-1">
                  {matches.slice(0, 5).map((j) => (
                    <li key={j.id} className="flex items-start gap-1.5"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />{j.title} — {j.company}{j.location ? ` (${j.location})` : ""}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p>No live jobs match your preferences yet — new matching listings will be included in your alerts.</p>
            )}
          </div>

          <Button asChild className="mt-4 w-full rounded-xl bg-emerald-600 font-semibold text-white hover:bg-emerald-700">
            <a href={whatsAppSubscribeUrl(prefs)} target="_blank" rel="noopener noreferrer">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MessageCircle className="mr-2 h-4 w-4" />}
              Confirm on WhatsApp
            </a>
          </Button>
        </>
      )}
    </section>
  );
};
