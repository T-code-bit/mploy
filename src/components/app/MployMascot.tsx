import { useState } from "react";

/**
 * Original M-Ploy cartoon mouse mascot ("Jerry") — hand-drawn SVG, no
 * third-party character likeness. Stands leaning toward the hero banner,
 * pointing at it, waving, blinking and bouncing gently. Tap for a
 * speech bubble with rotating encouragement. Transform/opacity only.
 */
const LINES = [
  "Hi! I'm Jerry 🐭 Tap Browse jobs!",
  "Your CV could be ATS-ready today 📄",
  "36 lessons = your certificate 🎓",
  "Ask the AI Coach anything 🤖",
];

const MployMascot = () => {
  const [taps, setTaps] = useState(0);
  const [show, setShow] = useState(false);
  return (
    <div className="mascot-wrap">
      {show && (
        <div className="mascot-bubble" role="status">{LINES[taps % LINES.length]}</div>
      )}
      <button
        type="button"
        className="mascot-btn"
        aria-label="Jerry, the M-Ploy mascot — tap for a tip"
        onClick={() => { setTaps((t) => t + 1); setShow(true); }}
      >
        <svg viewBox="0 0 140 170" className="mascot-svg" aria-hidden="true">
          {/* tail */}
          <path className="mascot-tail" d="M96 138 Q132 132 126 104" fill="none" stroke="#f9a8d4" strokeWidth="6" strokeLinecap="round" />
          {/* legs / shoes */}
          <ellipse cx="52" cy="160" rx="17" ry="8" fill="#0f766e" />
          <ellipse cx="88" cy="160" rx="17" ry="8" fill="#f59e0b" />
          {/* body leaning left toward banner text */}
          <g className="mascot-body">
            <ellipse cx="70" cy="118" rx="34" ry="40" fill="#92400e" />
            <ellipse cx="64" cy="126" rx="20" ry="27" fill="#fef3c7" />
            {/* teal tee */}
            <path d="M40 96 Q70 82 100 96 L96 122 Q70 112 44 122 Z" fill="#0d9488" />
            <text x="70" y="112" textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff">M</text>
            {/* pointing arm toward banner (left) */}
            <g className="mascot-point">
              <path d="M44 104 Q18 96 10 78" fill="none" stroke="#92400e" strokeWidth="11" strokeLinecap="round" />
              <circle cx="10" cy="76" r="8" fill="#fde68a" />
            </g>
            {/* waving arm */}
            <g className="mascot-wave">
              <path d="M98 102 Q122 88 124 64" fill="none" stroke="#92400e" strokeWidth="11" strokeLinecap="round" />
              <circle cx="125" cy="60" r="9" fill="#fde68a" />
            </g>
            {/* ears */}
            <circle cx="38" cy="34" r="19" fill="#92400e" /><circle cx="38" cy="34" r="10" fill="#fbcfe8" />
            <circle cx="98" cy="30" r="19" fill="#92400e" /><circle cx="98" cy="30" r="10" fill="#fbcfe8" />
            {/* head */}
            <ellipse cx="68" cy="62" rx="38" ry="34" fill="#b45309" />
            <ellipse cx="56" cy="74" rx="24" ry="18" fill="#f8fafc" />
            {/* snout + nose + whiskers */}
            <ellipse cx="38" cy="72" rx="10" ry="7" fill="#fda4af" />
            <path d="M30 78 Q14 80 6 86 M32 84 Q18 90 12 96" stroke="#e2e8f0" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* eyes (blink) */}
            <g className="mascot-eyes">
              <ellipse cx="58" cy="56" rx="5" ry="7" fill="#0f172a" /><circle cx="60" cy="53" r="1.8" fill="#fff" />
              <ellipse cx="82" cy="54" rx="5" ry="7" fill="#0f172a" /><circle cx="84" cy="51" r="1.8" fill="#fff" />
            </g>
            {/* smile + tooth */}
            <path d="M44 84 Q58 94 74 86" fill="none" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
            <rect x="56" y="89" width="8" height="9" rx="2" fill="#fff" stroke="#cbd5e1" />
            {/* cap */}
            <path d="M34 44 Q68 16 102 42 L96 50 Q68 34 40 52 Z" fill="#f59e0b" />
            <ellipse cx="30" cy="50" rx="14" ry="5" fill="#d97706" transform="rotate(-14 30 50)" />
          </g>
        </svg>
      </button>
    </div>
  );
};

export default MployMascot;
