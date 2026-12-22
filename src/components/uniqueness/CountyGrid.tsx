import { MapPin, ShieldCheck } from "lucide-react";
import type { CountyJobCount } from "@/lib/uniqueness";

/**
 * Interactive 47-county grid (map-like, no external map CDN).
 * Tile intensity reflects the real live-job count for that county.
 */
export const CountyGrid = ({
  counts, selected, onSelect,
}: {
  counts: CountyJobCount[];
  selected: string | null;
  onSelect: (county: string | null) => void;
}) => {
  const max = Math.max(1, ...counts.map((c) => c.jobs));
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" role="listbox" aria-label="Kenya counties">
      {counts.map((c) => {
        const active = selected === c.county;
        const heat = c.jobs === 0 ? 0 : 0.25 + (c.jobs / max) * 0.75;
        return (
          <button
            key={c.county}
            type="button"
            role="option"
            aria-selected={active}
            onClick={() => onSelect(active ? null : c.county)}
            className={`rounded-2xl border p-3 text-left transition-all active:scale-[0.98] ${
              active
                ? "border-primary bg-gradient-primary text-primary-foreground shadow-glow"
                : "border-border bg-card hover:border-primary/40"
            }`}
            style={!active && c.jobs > 0 ? { backgroundColor: `hsl(var(--primary) / ${heat * 0.16})` } : undefined}
          >
            <span className={`flex items-center gap-1 text-[13px] font-bold leading-tight ${active ? "" : "text-foreground"}`}>
              <MapPin className={`h-3.5 w-3.5 shrink-0 ${active ? "" : "text-primary"}`} aria-hidden="true" />
              <span className="break-words">{c.county}</span>
            </span>
            <span className={`mt-1 block text-[11px] ${active ? "opacity-90" : "text-muted-foreground"}`}>
              {c.jobs === 0 ? "No live jobs yet" : `${c.jobs} live job${c.jobs === 1 ? "" : "s"}`}
            </span>
            {c.verified > 0 && (
              <span className={`mt-0.5 flex items-center gap-0.5 text-[11px] font-semibold ${active ? "" : "text-primary"}`}>
                <ShieldCheck className="h-3 w-3" aria-hidden="true" /> {c.verified} verified
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
