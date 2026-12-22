import { useMemo, useState } from "react";

/** Interactive animated shapes/stars for Kids Hub: tap a star/shape,
 * it pops with confetti dots and counts. Pure CSS/SVG, reduced-motion safe. */
const ITEMS = [
  { emoji: "⭐", label: "Star" }, { emoji: "🚀", label: "Rocket" },
  { emoji: "🦁", label: "Lion" }, { emoji: "🌈", label: "Rainbow" },
  { emoji: "🎈", label: "Balloon" }, { emoji: "🦋", label: "Butterfly" },
];
const DOTS = ["#f59e0b", "#0d9488", "#ec4899", "#38bdf8", "#a78bfa", "#34d399"];

const KidsPlayground = () => {
  const [pops, setPops] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const dots = useMemo(() => DOTS.map((c, i) => ({ c, x: (i - 2.5) * 22, d: i * 40 })), []);
  return (
    <div className="kids-play" aria-label="Tap the stars and shapes to play">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-white">✨ Tap to play!</p>
        <p className="text-xs font-bold bg-white/25 rounded-full px-3 py-1" aria-live="polite">
          {pops} {pops === 1 ? "pop" : "pops"}{pops >= 10 ? " 🏆 Superstar!" : pops >= 5 ? " 🌟 Great!" : ""}
        </p>
      </div>
      <div className="kids-play-row">
        {ITEMS.map((it, i) => (
          <button key={it.label} type="button" aria-label={`Tap the ${it.label}`}
            className={`kids-play-item ${active === i ? "kids-play-item--pop" : ""}`}
            style={{ animationDelay: `${i * 0.35}s` }}
            onClick={() => { setPops((p) => p + 1); setActive(i); window.setTimeout(() => setActive(null), 650); }}>
            <span aria-hidden="true">{it.emoji}</span>
            {active === i && dots.map((d) => (
              <span key={d.c} aria-hidden="true" className="kids-confetti"
                style={{ background: d.c, ["--cx" as string]: `${d.x}px`, animationDelay: `${d.d}ms` }} />
            ))}
          </button>
        ))}
      </div>
    </div>
  );
};

export default KidsPlayground;
