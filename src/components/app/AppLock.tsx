import { useCallback, useEffect, useRef, useState } from "react";
import { Fingerprint, Lock } from "lucide-react";
import { loadAppLock, hashPin, verifyBiometric } from "@/lib/app-lock";
import { isAppMode } from "@/lib/app-shell";

/** Full-screen lock on app open/resume when biometric/PIN lock is enabled. */
const AppLock = () => {
  const [locked, setLocked] = useState(() => isAppMode() && !!loadAppLock()?.enabled);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hiddenAt = useRef<number | null>(null);

  const tryBiometric = useCallback(async () => {
    const cfg = loadAppLock();
    if (!cfg?.credentialId) return;
    setBusy(true);
    const ok = await verifyBiometric(cfg.credentialId);
    setBusy(false);
    if (ok) { setLocked(false); setPin(""); setError(null); }
  }, []);

  useEffect(() => { if (locked) void tryBiometric(); }, [locked, tryBiometric]);

  // Re-lock after 1 minute in background.
  useEffect(() => {
    const onVis = () => {
      if (!loadAppLock()?.enabled) return;
      if (document.visibilityState === "hidden") hiddenAt.current = Date.now();
      else if (hiddenAt.current && Date.now() - hiddenAt.current > 60_000) setLocked(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  if (!locked) return null;

  const submitPin = async () => {
    const cfg = loadAppLock();
    if (!cfg) { setLocked(false); return; }
    if ((await hashPin(pin, cfg.salt)) === cfg.pinHash) { setLocked(false); setPin(""); setError(null); }
    else { setError("Wrong PIN. Try again, or use fingerprint/face."); setPin(""); }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-background flex flex-col items-center justify-center px-6" role="dialog" aria-modal="true" aria-label="M-Ploy App locked">
      <span className="h-16 w-16 rounded-3xl bg-primary/10 text-primary flex items-center justify-center"><Lock className="h-8 w-8" /></span>
      <h1 className="font-display text-2xl font-bold text-foreground mt-5">M-Ploy is locked</h1>
      <p className="text-sm text-muted-foreground text-center leading-relaxed mt-2 max-w-xs">
        Unlock with your fingerprint or face, or enter your app PIN.
        (The Kids parent PIN is separate.)
      </p>
      <button type="button" disabled={busy} onClick={() => void tryBiometric()}
        className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-primary text-primary-foreground px-6 py-3.5 font-semibold active:scale-[0.98] transition-transform disabled:opacity-60">
        <Fingerprint className="h-5 w-5" /> {busy ? "Waiting…" : "Use fingerprint / face"}
      </button>
      <div className="flex items-center gap-2.5 mt-6 w-full max-w-xs">
        <input
          type="password" inputMode="numeric" autoComplete="off" maxLength={8}
          value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          onKeyDown={(e) => { if (e.key === "Enter") void submitPin(); }}
          placeholder="App PIN" aria-label="App PIN"
          className="flex-1 rounded-2xl border border-border bg-background px-4 py-3.5 text-center tracking-[0.4em] text-foreground outline-none focus:ring-2 focus:ring-primary"
        />
        <button type="button" onClick={() => void submitPin()}
          className="rounded-2xl border border-border px-5 py-3.5 font-semibold text-foreground active:scale-[0.98] transition-transform">
          Unlock
        </button>
      </div>
      {error && <p className="text-sm text-red-600 mt-3 text-center">{error}</p>}
    </div>
  );
};

export default AppLock;
