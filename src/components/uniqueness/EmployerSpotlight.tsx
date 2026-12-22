import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Building2, MapPin, Briefcase, ChevronRight, Globe } from "lucide-react";
import { fetchVerifiedEmployers, type VerifiedEmployer } from "@/lib/uniqueness-db";
import { VerifiedEmployerBadge } from "./TrustScore";

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "M";

export const EmployerCard = ({ employer }: { employer: VerifiedEmployer }) => (
  <article className="rounded-2xl border border-border bg-card p-5 shadow-card">
    <div className="flex items-start gap-3.5">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-primary font-display text-base font-extrabold text-primary-foreground" aria-hidden="true">
        {initials(employer.company)}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="break-words font-display font-bold leading-snug text-foreground">{employer.company.trim()}</h3>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {employer.badge_verified
            ? <VerifiedEmployerBadge />
            : <span className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">Verified listings</span>}
        </div>
        {employer.contact_name && <p className="mt-1.5 text-xs text-muted-foreground">Hiring contact: {employer.contact_name}</p>}
      </div>
    </div>
    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
      <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5 text-primary" />{employer.live_jobs} live job{employer.live_jobs === 1 ? "" : "s"}{employer.verified_jobs > 0 ? ` · ${employer.verified_jobs} verified` : ""}</span>
      {employer.locations.length > 0 && (
        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-primary" />{employer.locations.slice(0, 3).join(" · ")}</span>
      )}
      {employer.company_website && (
        <a href={employer.company_website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-semibold text-primary hover:underline">
          <Globe className="h-3.5 w-3.5" /> Website
        </a>
      )}
    </div>
    <Link
      to={`/jobs?q=${encodeURIComponent(employer.company.trim())}`}
      className="mt-4 inline-flex items-center text-sm font-bold text-primary"
    >
      See their jobs <ChevronRight className="h-4 w-4" />
    </Link>
  </article>
);

/** Verified-employer spotlight from real employer rows — no invented logos. */
export const EmployerSpotlightSection = ({ limit = 3 }: { limit?: number }) => {
  const { data: employers = [], isLoading } = useQuery({
    queryKey: ["verified-employers"],
    queryFn: fetchVerifiedEmployers,
    staleTime: 5 * 60_000,
  });
  if (!isLoading && employers.length === 0) return null;
  return (
    <section aria-label="Verified employers" className="py-14 sm:py-16">
      <div className="container mx-auto px-4">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary"><Building2 className="h-4 w-4" /> Employer spotlight</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-foreground">Verified employers hiring on M-Ploy</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
              Real employers whose listings passed M-Ploy verification or who carry the
              admin-granted verified badge. Always check for the badge — and never pay anyone to apply.
            </p>
          </div>
          <Link to="/employers" className="inline-flex items-center text-sm font-bold text-primary">
            All verified employers <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading employers">
            {[0, 1, 2].map((i) => <div key={i} className="h-44 animate-pulse rounded-2xl bg-muted" />)}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {employers.slice(0, limit).map((e) => <EmployerCard key={e.employer_id} employer={e} />)}
          </div>
        )}
      </div>
    </section>
  );
};
