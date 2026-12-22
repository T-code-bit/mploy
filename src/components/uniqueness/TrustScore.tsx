import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ShieldCheck, BadgeCheck, ChevronRight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { fetchTrustScore } from "@/lib/uniqueness-db";
import { useAuth } from "@/contexts/AuthContext";

/** Admin-granted verified employer badge (never self-awarded). */
export const VerifiedEmployerBadge = ({ className = "" }: { className?: string }) => (
  <span className={`inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary ${className}`}>
    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified employer
  </span>
);

/**
 * M-Ploy Trust Score — computed server-side from real signals
 * (profile, verified email, Academy, CV, applications, verified
 * listings, approved marketplace listings). Factors are explained so
 * members know exactly how to raise it.
 */
export const TrustScoreCard = ({
  userId, compact = false, title = "M-Ploy Trust Score",
}: { userId: string; compact?: boolean; title?: string }) => {
  const { profile, user } = useAuth();
  const own = user?.id === userId;
  const { data, isLoading } = useQuery({
    queryKey: ["trust-score", userId],
    queryFn: () => fetchTrustScore(userId, own ? profile : undefined, Boolean(user?.email_confirmed_at)),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });

  return (
    <section aria-label={title} className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <div className="flex items-center gap-4">
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow">
          <span className="font-display text-xl font-extrabold">{isLoading ? "…" : data?.score ?? 0}</span>
          <span className="absolute -bottom-1 rounded-full bg-background px-1.5 text-[9px] font-bold text-muted-foreground border border-border">/ 100</span>
        </div>
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 font-display font-bold text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /> {title}
          </h2>
          <p className="text-sm font-semibold text-primary">{isLoading ? "Calculating…" : data?.level}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            From real M-Ploy signals only — profile, verified email, Academy, CV,
            applications, verified listings and approved marketplace listings.
          </p>
        </div>
      </div>
      {!compact && data && (
        <ul className="mt-4 space-y-2.5">
          {data.factors.map((f) => (
            <li key={f.key}>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-foreground">{f.label}</span>
                <span className="shrink-0 font-semibold text-muted-foreground">{f.earned}/{f.max}</span>
              </div>
              <Progress value={(f.earned / f.max) * 100} className="mt-1 h-1.5" aria-label={`${f.label}: ${f.earned} of ${f.max}`} />
              {own && f.earned < f.max && <p className="mt-0.5 text-[11px] text-muted-foreground">{f.hint}</p>}
            </li>
          ))}
        </ul>
      )}
      {compact && own && (
        <Link to="/profile" className="mt-3 inline-flex items-center text-xs font-bold text-primary">
          See how to raise your score <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </section>
  );
};
