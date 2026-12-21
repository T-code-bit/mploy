import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Cookie, X } from "lucide-react";
import { Link } from "react-router-dom";

const COOKIE_CONSENT_KEY = "mploy-cookie-consent";
export const COOKIE_CONSENT_EVENT = "mploy:cookie-consent";

export type CookiePreferences = {
  essential: true;
  /** Gates Google AdSense loading. */
  analytics: boolean;
  /** Gates third-party embeds: YouTube players and reCAPTCHA. */
  preferences: boolean;
};

export const getCookiePreferences = (): CookiePreferences | null => {
  try {
    const stored = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return {
      essential: true,
      analytics: Boolean(parsed?.analytics),
      preferences: Boolean(parsed?.preferences),
    };
  } catch {
    return null;
  }
};

/** True only when the user has explicitly consented to that category. */
export const hasCookieConsent = (category: "analytics" | "preferences"): boolean =>
  getCookiePreferences()?.[category] === true;

export const saveCookiePreferences = (prefs: CookiePreferences) => {
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(prefs));
  } catch {
    // Storage unavailable; consent applies to this page view via the event.
  }
  window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT, { detail: prefs }));
  if (prefs.analytics) loadAdSense();
};

/** Grant one category (used by inline "allow & load" prompts for embeds). */
export const grantCookieConsent = (category: "analytics" | "preferences") => {
  const current = getCookiePreferences() ?? { essential: true as const, analytics: false, preferences: false };
  saveCookiePreferences({ ...current, [category]: true });
};

let adSenseRequested = false;
/**
 * AdSense is injected ONLY after analytics consent. The publisher id is read
 * from the google-adsense-account meta tag already present in index.html;
 * no ad script is loaded before consent.
 */
export const loadAdSense = () => {
  if (adSenseRequested || !hasCookieConsent("analytics")) return;
  const client = document
    .querySelector<HTMLMetaElement>('meta[name="google-adsense-account"]')
    ?.content?.trim();
  if (!client) return;
  adSenseRequested = true;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  script.crossOrigin = "anonymous";
  document.head.appendChild(script);
};

/** Reactive consent state for components that gate third-party embeds. */
export const useCookieConsent = () => {
  const [prefs, setPrefs] = useState<CookiePreferences | null>(() => getCookiePreferences());
  useEffect(() => {
    const onChange = () => setPrefs(getCookiePreferences());
    window.addEventListener(COOKIE_CONSENT_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(COOKIE_CONSENT_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  return {
    preferences: prefs,
    analytics: prefs?.analytics === true,
    embeds: prefs?.preferences === true,
    grant: useCallback(grantCookieConsent, []),
  };
};

const CookieConsent = () => {
  const [visible, setVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [preferences, setPreferences] = useState(false);

  useEffect(() => {
    const existing = getCookiePreferences();
    if (existing?.analytics) loadAdSense();
    if (!existing) {
      const timer = setTimeout(() => setVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const save = (prefs: CookiePreferences) => {
    saveCookiePreferences(prefs);
    setVisible(false);
  };
  const acceptAll = () => save({ essential: true, analytics: true, preferences: true });
  const rejectOptional = () => save({ essential: true, analytics: false, preferences: false });
  const saveCustom = () => save({ essential: true, analytics, preferences });

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          data-cookie-consent className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-lg"
          role="dialog"
          aria-label="Cookie preferences"
        >
          <div className="bg-card border border-border rounded-2xl shadow-xl p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-primary/10">
                  <Cookie className="h-4 w-4 text-primary" aria-hidden="true" />
                </div>
                <h3 className="font-display font-semibold text-card-foreground text-sm">Cookie Preferences</h3>
              </div>
              <button onClick={rejectOptional} aria-label="Reject optional cookies and close" className="text-muted-foreground hover:text-foreground transition-colors">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed mb-4">
              Essential cookies keep you signed in. Optional cookies load ads (analytics)
              and third-party embeds such as YouTube and reCAPTCHA (preferences) — neither
              loads until you allow it.{" "}
              <Link to="/cookies" className="text-primary hover:underline">Learn more</Link>
            </p>

            <AnimatePresence>
              {showDetails && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden mb-4"
                >
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-muted/50 border border-border">
                      <div>
                        <p className="text-xs font-semibold text-card-foreground">Essential</p>
                        <p className="text-xs text-muted-foreground">Required for site functionality</p>
                      </div>
                      <input type="checkbox" checked disabled aria-label="Essential cookies (always on)" className="h-4 w-4 accent-primary" />
                    </div>
                    <label htmlFor="cookie-analytics" className="flex items-center justify-between p-3 rounded-xl bg-muted/50 border border-border cursor-pointer">
                      <span>
                        <span className="block text-xs font-semibold text-card-foreground">Analytics &amp; ads</span>
                        <span className="block text-xs text-muted-foreground">Loads Google AdSense</span>
                      </span>
                      <input id="cookie-analytics" type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} className="h-4 w-4 accent-primary" />
                    </label>
                    <label htmlFor="cookie-preferences" className="flex items-center justify-between p-3 rounded-xl bg-muted/50 border border-border cursor-pointer">
                      <span>
                        <span className="block text-xs font-semibold text-card-foreground">Preferences &amp; embeds</span>
                        <span className="block text-xs text-muted-foreground">Loads YouTube videos and reCAPTCHA</span>
                      </span>
                      <input id="cookie-preferences" type="checkbox" checked={preferences} onChange={(e) => setPreferences(e.target.checked)} className="h-4 w-4 accent-primary" />
                    </label>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-col gap-2 sm:flex-row">
              {showDetails ? (
                <>
                  <Button variant="outline" size="sm" onClick={rejectOptional} className="flex-1 rounded-xl text-xs h-9">
                    Reject Optional
                  </Button>
                  <Button size="sm" onClick={saveCustom} className="flex-1 bg-gradient-primary text-primary-foreground rounded-xl text-xs h-9">
                    Save Preferences
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="outline" size="sm" onClick={rejectOptional} className="flex-1 rounded-xl text-xs h-9">
                    Reject Optional
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setShowDetails(true)} className="flex-1 rounded-xl text-xs h-9">
                    Customize
                  </Button>
                  <Button size="sm" onClick={acceptAll} className="flex-1 bg-gradient-primary text-primary-foreground rounded-xl text-xs h-9">
                    Accept All
                  </Button>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CookieConsent;
