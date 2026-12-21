import { FESTIVE_GREETING } from "@/lib/festive-season";
import { useFestiveSeason } from "@/hooks/useFestiveSeason";

/**
 * Premium Christmas / New Year layer (21 Dec 2026 – 2 Jan 2027,
 * Africa/Nairobi; see src/lib/festive-season.ts). Pure CSS decoration:
 * no libraries, pointer-events none, and snow/twinkle are disabled under
 * prefers-reduced-motion via index.css. Rechecks every minute so an open
 * page turns itself off at Nairobi midnight on 3 Jan 2027.
 */
const BULB_COLORS = ["#e8b34b", "#c0392b", "#1e8449", "#fdf6e3"] as const;

/** Twinkling string lights. Render inside a relative/sticky header. */
export const FestiveLights = ({ className = "" }: { className?: string }) => {
  const festive = useFestiveSeason();
  if (!festive) return null;
  return (
    <div aria-hidden="true" className={`festive-lights ${className}`}>
      {Array.from({ length: 48 }, (_, i) => (
        <span
          key={i}
          className="festive-bulb"
          style={{
            backgroundColor: BULB_COLORS[i % BULB_COLORS.length],
            color: BULB_COLORS[i % BULB_COLORS.length],
            animationDelay: `${(i % 8) * 0.35}s`,
          }}
        />
      ))}
    </div>
  );
};

/** Slim evergreen-and-gold greeting bar for the top of the adult navbar. */
export const FestiveGreetingBar = () => {
  const festive = useFestiveSeason();
  if (!festive) return null;
  return (
    <div className="festive-greeting-bar">
      <span className="truncate">{FESTIVE_GREETING}</span>
      <span className="hidden sm:inline text-amber-100/70">· Season’s greetings from the M-Ploy team</span>
    </div>
  );
};

const FLAKES = Array.from({ length: 36 }, (_, i) => ({
  left: `${(i * 29 + 7) % 100}%`,
  size: 3 + (i % 4),
  duration: 11 + (i % 7) * 2,
  delay: -((i * 1.7) % 14),
  drift: i % 2 === 0 ? 24 : -24,
  opacity: 0.35 + (i % 5) * 0.12,
}));

/** Gentle snowfall overlay; parent must be relative + overflow-hidden. */
export const FestiveSnow = () => {
  const festive = useFestiveSeason();
  if (!festive) return null;
  return (
    <div aria-hidden="true" className="festive-snow">
      {FLAKES.map((flake, i) => (
        <span
          key={i}
          className="festive-flake"
          style={
            {
              left: flake.left,
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              "--festive-drift": `${flake.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};

/** Gold hero badge greeting (homepage hero). */
export const FestiveHeroBadge = () => {
  const festive = useFestiveSeason();
  if (!festive) return null;
  return (
    <span className="festive-hero-badge">
      <span aria-hidden="true">✨</span> {FESTIVE_GREETING}
    </span>
  );
};

/** Festive footer greeting line. */
export const FestiveFooterGreeting = ({ className = "" }: { className?: string }) => {
  const festive = useFestiveSeason();
  if (!festive) return null;
  return <p className={`festive-footer-greeting ${className}`}>{FESTIVE_GREETING} — from all of us at M-Ploy 🎁</p>;
};
