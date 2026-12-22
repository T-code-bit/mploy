import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Map as MapIcon, Briefcase, ShieldCheck, MessageCircle, ChevronRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import usePageTitle from "@/hooks/usePageTitle";
import { isAppMode } from "@/lib/app-shell";
import { countJobsByCounty, countyForLocation, whatsAppShareJobUrl } from "@/lib/uniqueness";
import { CountyGrid } from "@/components/uniqueness/CountyGrid";

/** County jobs map: all 47 Kenya counties with real live-job counts. */
const Counties = () => {
  usePageTitle("Jobs by County — All 47 Kenya Counties", {
    description: "Explore live M-Ploy jobs across all 47 Kenya counties, with verified listings marked. Real counts from current listings only.",
    path: "/counties",
  });
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<string | null>(params.get("county"));
  const appMode = isAppMode();

  const { data: jobs = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["county-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs")
        .select("id,title,company,location,category,type,is_verified,created_at")
        .eq("is_active", true).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { counts, remote, unmapped } = useMemo(() => countJobsByCounty(jobs), [jobs]);
  const withJobs = counts.filter((c) => c.jobs > 0).length;
  const selectedJobs = useMemo(
    () => (selected ? jobs.filter((j) => countyForLocation(j.location) === selected) : []),
    [jobs, selected],
  );

  const pick = (county: string | null) => {
    setSelected(county);
    setParams(county ? { county } : {}, { replace: true });
  };

  return (
    <div className="min-h-screen bg-background">
      {!appMode && <Navbar />}
      <div className={appMode ? "pb-24 pt-6" : "pb-16 pt-8"}>
        <div className="container mx-auto px-4">
          <div className="relative mb-8 overflow-hidden rounded-2xl bg-hero p-8 sm:p-12">
            <div className="absolute right-0 top-0 h-[280px] w-[280px] rounded-full bg-primary/10 blur-[100px]" />
            <div className="relative z-10">
              <p className="mb-3 flex items-center gap-2 text-sm font-medium text-primary-foreground/70">
                <MapIcon className="h-5 w-5 text-secondary" /> 47 counties, one job board
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-primary-foreground sm:text-4xl">Jobs by county</h1>
              <p className="mt-2 max-w-lg text-primary-foreground/60">
                {isLoading
                  ? "Counting live listings in every county…"
                  : `${jobs.length} live job${jobs.length === 1 ? "" : "s"} across ${withJobs} ${withJobs === 1 ? "county" : "counties"}${remote ? `, plus ${remote} remote` : ""}. Tap a county to see its listings.`}
              </p>
            </div>
          </div>

          {isError ? (
            <div className="py-16 text-center">
              <p className="mb-2 text-lg font-medium text-foreground">We couldn't load jobs.</p>
              <Button onClick={() => refetch()} className="rounded-xl">Retry</Button>
            </div>
          ) : (
            <>
              <CountyGrid counts={counts} selected={selected} onSelect={pick} />
              {unmapped > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  {unmapped} live listing{unmapped === 1 ? "" : "s"} could not be matched to a county from its location text — find {unmapped === 1 ? "it" : "them"} on the <Link to="/jobs" className="font-semibold text-primary">full job board</Link>.
                </p>
              )}

              {selected && (
                <section aria-label={`Jobs in ${selected}`} className="mt-8">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-2xl font-bold text-foreground">Jobs in {selected} County</h2>
                    <Link to={`/jobs?county=${encodeURIComponent(selected)}`} className="inline-flex items-center text-sm font-bold text-primary">
                      Open in job board <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                  {selectedJobs.length === 0 ? (
                    <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-card">
                      <Briefcase className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
                      <p className="font-medium text-foreground">No live jobs in {selected} yet.</p>
                      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                        New listings are reviewed before publishing. Opt in to WhatsApp alerts for {selected} in your
                        profile and we will include matching jobs as they arrive.
                      </p>
                      <Button asChild className="mt-5 rounded-xl"><Link to="/profile">Set WhatsApp alerts</Link></Button>
                    </div>
                  ) : (
                    <div className="grid gap-3">
                      {selectedJobs.map((job) => (
                        <article key={job.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5 shadow-card">
                          <div className="min-w-0">
                            <h3 className="flex flex-wrap items-center gap-2 font-display font-semibold text-foreground">
                              {job.title}
                              {job.is_verified && (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                                  <ShieldCheck className="h-3.5 w-3.5" /> Verified
                                </span>
                              )}
                            </h3>
                            <p className="text-sm text-muted-foreground">{job.company} · {job.location} · {job.type}</p>
                          </div>
                          <div className="flex gap-2">
                            <Button asChild size="sm" variant="outline" className="gap-1.5 rounded-xl">
                              <a href={whatsAppShareJobUrl(job)} target="_blank" rel="noopener noreferrer" aria-label={`Share ${job.title} on WhatsApp`}>
                                <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> WhatsApp
                              </a>
                            </Button>
                            <Button asChild size="sm" className="rounded-xl bg-gradient-primary text-primary-foreground">
                              <Link to={`/jobs?q=${encodeURIComponent(job.title)}`}>View & apply</Link>
                            </Button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>
      {!appMode && <Footer />}
    </div>
  );
};

export default Counties;
