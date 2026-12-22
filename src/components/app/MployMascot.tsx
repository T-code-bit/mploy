import { useState } from "react";

/**
 * Original M-Ploy cartoon mouse mascot ("Jerry") — hand-drawn SVG in the
 * classic cartoon-mouse spirit Brian asked for (big pink-lined ears, cream
 * belly/muzzle, big oval eyes, open smile) but an original drawing, not
 * copied third-party character artwork. Stands leaning toward the hero
 * banner, arms spread, blinking and bouncing. Tap for rotating tips.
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
        <svg viewBox="0 0 160 190" className="mascot-svg" aria-hidden="true">
          {/* long tail sweeping right */}
          <path className="mascot-tail" d="M108 152 Q150 146 154 122" fill="none" stroke="#d97706" strokeWidth="5" strokeLinecap="round" />
          <g className="mascot-body">
            {/* feet */}
            <ellipse cx="52" cy="180" rx="20" ry="8" fill="#b45309" />
            <ellipse cx="104" cy="180" rx="20" ry="8" fill="#b45309" />
            {/* legs */}
            <path d="M62 138 L54 176 L76 176 L78 142 Z" fill="#c2701a" />
            <path d="M92 140 L98 176 L120 176 L104 136 Z" fill="#c2701a" />
            {/* torso: warm brown with big cream belly */}
            <path d="M46 82 Q44 140 66 150 Q96 156 108 132 Q116 100 100 80 Q74 66 46 82 Z" fill="#c2701a" />
            <path d="M62 92 Q56 132 72 144 Q94 148 100 124 Q102 100 88 90 Q74 84 62 92 Z" fill="#fde9c8" />
            {/* left arm spread toward banner */}
            <g className="mascot-point">
              <path d="M52 96 Q26 104 14 122" fill="none" stroke="#c2701a" strokeWidth="13" strokeLinecap="round" />
              <ellipse cx="12" cy="126" rx="11" ry="8" fill="#c2701a" transform="rotate(-24 12 126)" />
            </g>
            {/* right arm spread / waving */}
            <g className="mascot-wave">
              <path d="M102 94 Q128 100 140 118" fill="none" stroke="#c2701a" strokeWidth="13" strokeLinecap="round" />
              <ellipse cx="144" cy="122" rx="11" ry="8" fill="#c2701a" transform="rotate(24 144 122)" />
            </g>
            {/* big round ears, pink inner */}
            <circle cx="48" cy="34" r="24" fill="#c2701a" />
            <ellipse cx="50" cy="36" rx="15" ry="17" fill="#f9b8c4" />
            <circle cx="112" cy="30" r="26" fill="#c2701a" />
            <ellipse cx="114" cy="32" rx="16" ry="19" fill="#f9b8c4" />
            {/* head */}
            <path d="M40 58 Q38 26 72 20 Q108 16 116 46 Q120 74 96 86 Q66 96 48 80 Q40 72 40 58 Z" fill="#cd7a24" />
            {/* hair tuft */}
            <path d="M72 20 Q76 8 88 6 M78 20 Q86 10 96 10" fill="none" stroke="#92400e" strokeWidth="3.5" strokeLinecap="round" />
            {/* cream muzzle */}
            <path d="M48 66 Q46 86 68 90 Q94 92 100 74 Q96 60 76 60 Q56 58 48 66 Z" fill="#fde9c8" />
            {/* big oval eyes */}
            <g className="mascot-eyes">
              <ellipse cx="66" cy="48" rx="10" ry="15" fill="#fff" />
              <ellipse cx="90" cy="46" rx="10" ry="15" fill="#fff" />
              <circle cx="63" cy="52" r="4.5" fill="#1c1917" /><circle cx="64.5" cy="50" r="1.6" fill="#fff" />
              <circle cx="87" cy="50" r="4.5" fill="#1c1917" /><circle cx="88.5" cy="48" r="1.6" fill="#fff" />
            </g>
            {/* lashes */}
            <path d="M56 38 L50 33 M100 36 L106 31" stroke="#1c1917" strokeWidth="2.5" strokeLinecap="round" />
            {/* nose + whiskers */}
            <ellipse cx="56" cy="66" rx="7" ry="5" fill="#1c1917" />
            <path d="M48 68 Q30 66 18 60 M48 73 Q32 76 22 82" stroke="#44403c" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* open smile with tongue */}
            <path d="M58 76 Q74 96 94 78 Q90 94 76 95 Q62 94 58 76 Z" fill="#7f1d1d" />
            <path d="M68 90 Q78 84 88 88 Q84 95 76 95 Q70 94 68 90 Z" fill="#f87171" />
            {/* teal neckerchief — M-Ploy touch, keeps him ours */}
            <path d="M56 88 L84 88 L70 104 Z" fill="#0d9488" />
            <circle cx="70" cy="90" r="4" fill="#0f766e" />
          </g>
        </svg>
      </button>
    </div>
  );
};

export default MployMascot;
