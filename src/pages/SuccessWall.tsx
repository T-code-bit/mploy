import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trophy, Award, Briefcase, Store, ShieldCheck, Send, Loader2, MapPin } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import usePageTitle from "@/hooks/usePageTitle";
import { isAppMode } from "@/lib/app-shell";
import { useAuth } from "@/contexts/AuthContext";
import { COUNTY_NAMES } from "@/lib/uniqueness";
import { fetchApprovedStories, fetchSuccessStats, submitSuccessStory } from "@/lib/uniqueness-db";

/**
 * Success Wall — real numbers from the database and admin-approved
 * member stories only. Honest empty states until the first wins land.
 */
const SuccessWall = () => {
  usePageTitle("Success Wall", {
    description: "Real M-Ploy outcomes: Academy certificates issued, hires, verified jobs and admin-approved member stories. Nothing invented.",
    path: "/success",
  });
  const appMode = isAppMode();
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ headline: "", story: "", county: "" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const stats = useQuery({ queryKey: ["success-stats"], queryFn: fetchSuccessStats, staleTime: 60_000 });
  const stories = useQuery({ queryKey: ["success-stories"], queryFn: fetchApprovedStories, staleTime: 60_000 });
  const s = stats.data;

  const tiles = [
    { icon: Award, value: s?.certificates_issued, label: "Academy certificates issued", empty: "First certificate still to be claimed — complete all 36 lessons on Premium." },
    { icon: Trophy, value: s?.hires, label: "Members hired through M-Ploy", empty: "No hires recorded yet. The first one could be you." },
    { icon: ShieldCheck, value: s?.verified_jobs_live, label: "Verified jobs live now", empty: "Verified listings appear here as employers pass checks." },
    { icon: Store, value: s?.approved_listings, label: "Approved marketplace listings", empty: "Seller listings join after admin approval." },
  ];

  const submit = async () => {
    if (!user) return;
    if (form.headline.trim().length < 4 || form.story.trim().length < 20) {
      toast.error("Add a headline and a story of at least 20 characters.");
      return;
    }
    setSending(true);
    try {
      await submitSuccessStory(user.id, {
        displayName: profile?.full_name || "M-Ploy member",
        headline: form.headline, story: form.story, county: form.county,
      });
      setSent(true);
      setForm({ headline: "", story: "", county: "" });
      queryClient.invalidateQueries({ queryKey: ["success-stories"] });
      toast.success("Story submitted — our team will review it before it appears.");
    } catch (e: any) {
      toast.error(e.message || "Could not submit your story.");
    } finally { setSending(false); }
  };

  return (
    <div className="min-h-screen bg-background">
      {!appMode && <Navbar />}
      <div className={appMode ? "pb-24 pt-6" : "pb-16 pt-8"}>
        <div className="container mx-auto px-4">
          <div className="relative mb-8 overflow-hidden rounded-2xl bg-hero p-8 sm:p-12">
            <div className="absolute right-0 top-0 h-[280px] w-[280px] rounded-full bg-amber-400/10 blur-[100px]" />
            <div className="relative z-10">
              <p className="mb-3 flex items-center gap-2 text-sm font-medium text-primary-foreground/70">
                <Trophy className="h-5 w-5 text-amber-400" /> Real wins, counted honestly
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-primary-foreground sm:text-4xl">Success Wall</h1>
              <p className="mt-2 max-w-lg text-primary-foreground/60">
                Every number below comes straight from the M-Ploy database, and every story
                is reviewed by our team before it appears. No invented testimonials — ever.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-2xl border border-border bg-card p-5 shadow-card">
                <t.icon className="h-6 w-6 text-primary" aria-hidden="true" />
                <p className="mt-3 font-display text-3xl font-extrabold text-foreground">
                  {stats.isLoading ? "…" : t.value ?? 0}
                </p>
                <p className="text-sm font-semibold text-foreground">{t.label}</p>
                {!stats.isLoading && (t.value ?? 0) === 0 && (
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t.empty}</p>
                )}
              </div>
            ))}
          </div>
          {s && s.applications > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              So far {s.applications} application{s.applications === 1 ? "" : "s"} sent through M-Ploy
              {s.shortlisted > 0 ? `, ${s.shortlisted} shortlisted` : ""}.
            </p>
          )}

          <h2 className="mb-4 mt-10 font-display text-2xl font-bold text-foreground">Member stories</h2>
          {stories.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-muted" />)}
            </div>
          ) : (stories.data?.length ?? 0) === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
              <Trophy className="mx-auto mb-3 h-10 w-10 text-amber-500/60" />
              <p className="font-display text-lg font-bold text-foreground">The wall is waiting for its first story</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                Got hired, earned your certificate, or made your first marketplace sale through
                M-Ploy? Share it below — approved stories inspire the next job seeker.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {stories.data!.map((story) => (
                <article key={story.id} className="rounded-2xl border border-border bg-card p-5 shadow-card">
                  <h3 className="font-display font-bold leading-snug text-foreground">{story.headline}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{story.story}</p>
                  <p className="mt-4 flex flex-wrap items-center gap-x-3 text-xs font-semibold text-foreground">
                    {story.display_name}
                    {story.county && <span className="flex items-center gap-1 font-normal text-muted-foreground"><MapPin className="h-3 w-3" />{story.county}</span>}
                    <span className="font-normal text-muted-foreground">{new Date(story.created_at).toLocaleDateString()}</span>
                  </p>
                </article>
              ))}
            </div>
          )}

          <section aria-label="Share your story" className="mx-auto mt-10 max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-foreground">
              <Briefcase className="h-5 w-5 text-primary" /> Share your success story
            </h2>
            {!user ? (
              <>
                <p className="mt-2 text-sm text-muted-foreground">Sign in to submit your story. Our team reviews every story before it is published.</p>
                <Button asChild className="mt-4 rounded-xl"><Link to="/auth" state={{ from: "/success" }}>Sign in to share</Link></Button>
              </>
            ) : sent ? (
              <p className="mt-3 rounded-xl bg-emerald-500/10 p-4 text-sm font-medium text-emerald-700">
                Asante! Your story is with our team for review. Once approved, it will appear on this wall.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="story-headline">Headline</Label>
                  <Input id="story-headline" className="h-11 rounded-xl" maxLength={120}
                    placeholder="e.g. Hired as a sales rep in Nakuru"
                    value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="story-body">Your story</Label>
                  <Textarea id="story-body" className="rounded-xl" rows={4} maxLength={2000}
                    placeholder="What happened, and how did M-Ploy help?"
                    value={form.story} onChange={(e) => setForm({ ...form, story: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="story-county">County (optional)</Label>
                  <select id="story-county" className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                    value={form.county} onChange={(e) => setForm({ ...form, county: e.target.value })}>
                    <option value="">Select county</option>
                    {COUNTY_NAMES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <p className="text-xs text-muted-foreground">
                  Published under your profile name ({profile?.full_name || "M-Ploy member"}) after admin approval. Only share what you are happy for employers to read.
                </p>
                <Button onClick={submit} disabled={sending} className="w-full rounded-xl bg-gradient-primary font-semibold text-primary-foreground">
                  {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  Submit for review
                </Button>
              </div>
            )}
          </section>
        </div>
      </div>
      {!appMode && <Footer />}
    </div>
  );
};

export default SuccessWall;
