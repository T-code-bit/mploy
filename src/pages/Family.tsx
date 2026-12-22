import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Users, Briefcase, GraduationCap, Baby, Trophy, ChevronRight, Award, Send,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import usePageTitle from "@/hooks/usePageTitle";
import { isAppMode } from "@/lib/app-shell";
import { useAuth } from "@/contexts/AuthContext";
import useAcademyProgress from "@/hooks/useAcademyProgress";
import { TOTAL_LESSONS } from "@/lib/academy";
import { fetchKidProfiles, fetchLearningModules, fetchProgress } from "@/lib/kids-api";
import { TrustScoreCard } from "@/components/uniqueness/TrustScore";

/**
 * Family account: one household dashboard linking the parent's job
 * search + Academy progress with their children's Kids Learning
 * progress (parent-owned rows, existing RLS).
 */
const Family = () => {
  usePageTitle("Family Account", {
    description: "Your household on M-Ploy: your job search, Academy progress and your children's Kids Learning progress in one place.",
    path: "/family",
  });
  const appMode = isAppMode();
  const { user, profile } = useAuth();
  const { completed } = useAcademyProgress();
  const academyDone = Math.min(completed.length, TOTAL_LESSONS);

  const applications = useQuery({
    queryKey: ["family-applications", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from("applications")
        .select("id,status,created_at,jobs(title,company)")
        .eq("applicant_id", user!.id).order("created_at", { ascending: false }).limit(5);
      if (error) throw error;
      return data ?? [];
    },
  });

  const kids = useQuery({
    queryKey: ["family-kids", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const profiles = await fetchKidProfiles(user!.id);
      const [modules, progress] = await Promise.all([
        fetchLearningModules(),
        profiles.length ? fetchProgress(profiles.map((k) => k.id)) : Promise.resolve([]),
      ]);
      return profiles.map((kid) => {
        const mine = progress.filter((p: any) => p.kid_id === kid.id);
        const tierModules = modules.filter((m: any) => m.age_tier === kid.age_tier);
        return {
          kid,
          mastered: mine.filter((p: any) => p.status === "mastered").length,
          started: mine.filter((p: any) => ["in_progress", "mastered"].includes(p.status)).length,
          total: tierModules.length,
          best: mine.reduce((max: number, p: any) => Math.max(max, p.best_score ?? 0), 0),
        };
      });
    },
  });

  const statusLabel = (s: string) =>
    ({ pending: "Pending", reviewing: "Under review", reviewed: "Reviewed", shortlisted: "Shortlisted 🎉", hired: "Hired 🎉", accepted: "Accepted 🎉", rejected: "Not this time" } as Record<string, string>)[s] ?? s;

  return (
    <div className="min-h-screen bg-background">
      {!appMode && <Navbar />}
      <div className={appMode ? "pb-24 pt-6" : "pb-16 pt-8"}>
        <div className="container mx-auto max-w-5xl px-4">
          <div className="relative mb-8 overflow-hidden rounded-2xl bg-hero p-8 sm:p-12">
            <div className="absolute right-0 top-0 h-[280px] w-[280px] rounded-full bg-sky-400/10 blur-[100px]" />
            <div className="relative z-10">
              <p className="mb-3 flex items-center gap-2 text-sm font-medium text-primary-foreground/70">
                <Users className="h-5 w-5 text-secondary" /> Family account
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-primary-foreground sm:text-4xl">
                {profile?.full_name ? `${profile.full_name.split(" ")[0]}'s household` : "Your household"}
              </h1>
              <p className="mt-2 max-w-lg text-primary-foreground/60">
                Your career and your children's learning, side by side. Children's records
                stay parent-owned and PIN-protected in the Kids Learning Center.
              </p>
            </div>
          </div>

          {!user ? (
            <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-card">
              <Users className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="font-display text-lg font-bold text-foreground">Sign in to see your family dashboard</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                Link your job search, Academy progress and Kids profiles under one household view.
              </p>
              <Button asChild className="mt-5 rounded-xl"><Link to="/auth" state={{ from: "/family" }}>Sign in</Link></Button>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <TrustScoreCard userId={user.id} compact />

              <section aria-label="Your job search" className="rounded-2xl border border-border bg-card p-5 shadow-card">
                <h2 className="flex items-center gap-2 font-display font-bold text-foreground">
                  <Briefcase className="h-4 w-4 text-primary" /> Your job search
                </h2>
                {applications.isLoading ? (
                  <div className="mt-4 h-24 animate-pulse rounded-xl bg-muted" />
                ) : (applications.data?.length ?? 0) === 0 ? (
                  <>
                    <p className="mt-2 text-sm text-muted-foreground">No applications yet. Verified listings are marked with a badge.</p>
                    <Button asChild size="sm" className="mt-4 rounded-xl"><Link to="/jobs">Browse verified jobs</Link></Button>
                  </>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {applications.data!.map((a: any) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-3.5 py-2.5">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-foreground">{a.jobs?.title ?? "Job"}</span>
                          <span className="block truncate text-xs text-muted-foreground">{a.jobs?.company ?? ""}</span>
                        </span>
                        <span className="shrink-0 rounded-lg bg-primary/10 px-2 py-1 text-[11px] font-bold text-primary">{statusLabel(a.status)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Link to="/dashboard" className="mt-4 inline-flex items-center text-xs font-bold text-primary">
                  Full dashboard <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </section>

              <section aria-label="Your Academy progress" className="rounded-2xl border border-border bg-card p-5 shadow-card">
                <h2 className="flex items-center gap-2 font-display font-bold text-foreground">
                  <GraduationCap className="h-4 w-4 text-primary" /> Your Skills Academy
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {academyDone} of {TOTAL_LESSONS} lessons complete
                  {academyDone >= TOTAL_LESSONS ? " — certificate level reached! 🎓" : ` — ${TOTAL_LESSONS - academyDone} to your verifiable certificate.`}
                </p>
                <Progress value={(academyDone / TOTAL_LESSONS) * 100} className="mt-3 h-2" aria-label={`Academy progress ${academyDone} of ${TOTAL_LESSONS}`} />
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm" className="rounded-xl"><Link to="/academy">Continue learning</Link></Button>
                  <Button asChild size="sm" variant="outline" className="gap-1.5 rounded-xl"><Link to="/mock-interview"><Award className="h-3.5 w-3.5" /> Mock interview</Link></Button>
                </div>
              </section>

              <section aria-label="Children's learning" className="rounded-2xl border border-border bg-card p-5 shadow-card">
                <h2 className="flex items-center gap-2 font-display font-bold text-foreground">
                  <Baby className="h-4 w-4 text-primary" /> Children's learning
                </h2>
                {kids.isLoading ? (
                  <div className="mt-4 h-24 animate-pulse rounded-xl bg-muted" />
                ) : (kids.data?.length ?? 0) === 0 ? (
                  <>
                    <p className="mt-2 text-sm text-muted-foreground">
                      No child profiles yet. Add your children (ages 4–18) in the Kids Learning
                      Center — lessons, quizzes and progress scorecards, protected by your parent PIN.
                    </p>
                    <Button asChild size="sm" className="mt-4 rounded-xl"><Link to="/kids">Open Kids Hub</Link></Button>
                  </>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {kids.data!.map(({ kid, mastered, started, total, best }) => (
                      <li key={kid.id} className="rounded-xl bg-muted/50 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-foreground">{kid.display_name} <span className="font-normal text-muted-foreground">· age {kid.age}</span></p>
                          {best > 0 && <span className="flex items-center gap-1 text-xs font-bold text-amber-600"><Trophy className="h-3.5 w-3.5" /> Best {best}%</span>}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {mastered} module{mastered === 1 ? "" : "s"} mastered · {started} started{total ? ` of ${total} in their age tier` : ""}
                        </p>
                        {total > 0 && <Progress value={(mastered / total) * 100} className="mt-2 h-1.5" aria-label={`${kid.display_name} mastered ${mastered} of ${total} modules`} />}
                      </li>
                    ))}
                  </ul>
                )}
                <Link to="/kids/parent" className="mt-4 inline-flex items-center text-xs font-bold text-primary">
                  Parent Hub & PIN <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </section>

              <section aria-label="Household next steps" className="rounded-2xl border border-border bg-gradient-to-br from-teal-600 to-emerald-700 p-5 text-white shadow-card lg:col-span-2">
                <h2 className="flex items-center gap-2 font-display font-bold"><Send className="h-4 w-4" /> Household next steps</h2>
                <div className="mt-3 grid gap-2.5 text-sm sm:grid-cols-3">
                  <Link to="/counties" className="rounded-xl bg-white/10 px-4 py-3 font-semibold backdrop-blur transition-colors hover:bg-white/20">Jobs in your county →</Link>
                  <Link to="/profile" className="rounded-xl bg-white/10 px-4 py-3 font-semibold backdrop-blur transition-colors hover:bg-white/20">WhatsApp job alerts →</Link>
                  <Link to="/success" className="rounded-xl bg-white/10 px-4 py-3 font-semibold backdrop-blur transition-colors hover:bg-white/20">Share your success story →</Link>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
      {!appMode && <Footer />}
    </div>
  );
};

export default Family;
