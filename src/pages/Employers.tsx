import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Building2, ShieldCheck, ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import usePageTitle from "@/hooks/usePageTitle";
import { isAppMode } from "@/lib/app-shell";
import { fetchVerifiedEmployers } from "@/lib/uniqueness-db";
import { EmployerCard } from "@/components/uniqueness/EmployerSpotlight";

/** Employer spotlight: real verified employers only, no invented logos. */
const Employers = () => {
  usePageTitle("Verified Employers", {
    description: "Employers hiring on M-Ploy whose listings passed verification or who carry the admin-granted verified employer badge.",
    path: "/employers",
  });
  const appMode = isAppMode();
  const { data: employers = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["verified-employers"],
    queryFn: fetchVerifiedEmployers,
    staleTime: 5 * 60_000,
  });

  return (
    <div className="min-h-screen bg-background">
      {!appMode && <Navbar />}
      <div className={appMode ? "pb-24 pt-6" : "pb-16 pt-8"}>
        <div className="container mx-auto px-4">
          <div className="relative mb-8 overflow-hidden rounded-2xl bg-hero p-8 sm:p-12">
            <div className="absolute right-0 top-0 h-[280px] w-[280px] rounded-full bg-primary/10 blur-[100px]" />
            <div className="relative z-10">
              <p className="mb-3 flex items-center gap-2 text-sm font-medium text-primary-foreground/70">
                <Building2 className="h-5 w-5 text-secondary" /> Employer spotlight
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-primary-foreground sm:text-4xl">Verified employers</h1>
              <p className="mt-2 max-w-lg text-primary-foreground/60">
                Every employer here is real: their live listings passed M-Ploy verification,
                or an admin granted them the verified employer badge after checking them.
                No badge, no spotlight — and never pay anyone to apply for a job.
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading employers">
              {[0, 1, 2].map((i) => <div key={i} className="h-44 animate-pulse rounded-2xl bg-muted" />)}
            </div>
          ) : isError ? (
            <div className="py-16 text-center">
              <p className="mb-2 text-lg font-medium text-foreground">We couldn't load employers.</p>
              <Button onClick={() => refetch()} className="rounded-xl">Retry</Button>
            </div>
          ) : employers.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-card">
              <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="font-display text-lg font-bold text-foreground">No verified employers yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                Employers appear here once their listings pass verification. Hiring?
                Post a job and ask our team to verify your company.
              </p>
              <Button asChild className="mt-5 rounded-xl"><Link to="/employer">Post a job</Link></Button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {employers.map((e) => <EmployerCard key={e.employer_id} employer={e} />)}
            </div>
          )}

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-card">
            <div>
              <h2 className="font-display font-bold text-foreground">Hiring in Kenya?</h2>
              <p className="mt-1 max-w-lg text-sm text-muted-foreground">
                Post a listing, pass verification, and earn the badge job seekers look for.
                Candidates' M-Ploy Trust Scores help you spot prepared applicants faster.
              </p>
            </div>
            <Button asChild className="gap-2 rounded-xl bg-gradient-primary text-primary-foreground">
              <Link to="/employer">Employer portal <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </div>
        </div>
      </div>
      {!appMode && <Footer />}
    </div>
  );
};

export default Employers;
