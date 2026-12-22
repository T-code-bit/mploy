import { useCallback, useEffect, useState } from "react";
import { Fingerprint, ShieldCheck, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  loadAppLock, saveAppLock, hashPin, newSalt, biometricsSupported, registerBiometric,
} from "@/lib/app-lock";

/**
 * Account security:
 * 1) Biometric app lock (device fingerprint/face + PIN fallback).
 * 2) Authenticator-app 2FA (Supabase MFA TOTP) — real server-side 2FA.
 */
const SecuritySettings = () => {
  const { user } = useAuth();
  const [lockOn, setLockOn] = useState(() => !!loadAppLock()?.enabled);
  const [bioOk, setBioOk] = useState<boolean | null>(null);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [totpFactor, setTotpFactor] = useState<{ id: string; status: string } | null>(null);
  const [enroll, setEnroll] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");

  useEffect(() => { void biometricsSupported().then(setBioOk); }, []);

  const refreshFactors = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await supabase.auth.mfa.listFactors();
      const t = data?.totp?.[0];
      setTotpFactor(t ? { id: t.id, status: t.status } : null);
    } catch { /* MFA may be disabled on project */ }
  }, [user]);
  useEffect(() => { void refreshFactors(); }, [refreshFactors]);

  const enableLock = async () => {
    if (pin.length < 4) { toast.error("Set a 4–8 digit app PIN first (your fallback)."); return; }
    setBusy(true);
    const credentialId = bioOk ? await registerBiometric(user?.email ?? "M-Ploy user") : null;
    const salt = newSalt();
    saveAppLock({ enabled: true, salt, pinHash: await hashPin(pin, salt), credentialId: credentialId ?? undefined });
    setBusy(false); setLockOn(true); setPin("");
    toast.success(credentialId
      ? "Biometric lock on — fingerprint/face will unlock the app."
      : "PIN lock on. Fingerprint/face isn't available in this browser/app view, so PIN unlock applies.");
  };

  const disableLock = async () => {
    const cfg = loadAppLock();
    if (cfg && (await hashPin(pin, cfg.salt)) !== cfg.pinHash) {
      toast.error("Enter your current app PIN to turn the lock off."); return;
    }
    saveAppLock(null); setLockOn(false); setPin("");
    toast.success("App lock off.");
  };

  const startTotp = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "M-Ploy App" });
      if (error) throw error;
      setEnroll({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Authenticator 2FA could not start. It may need enabling in Supabase Auth settings.");
    } finally { setBusy(false); }
  };

  const verifyTotp = async () => {
    if (!enroll) return;
    setBusy(true);
    try {
      const { data: ch, error: chErr } = await supabase.auth.mfa.challenge({ factorId: enroll.factorId });
      if (chErr) throw chErr;
      const { error } = await supabase.auth.mfa.verify({ factorId: enroll.factorId, challengeId: ch.id, code: code.trim() });
      if (error) throw error;
      setEnroll(null); setCode("");
      toast.success("Authenticator 2FA is on for your account.");
      await refreshFactors();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That code didn't verify. Check the time on your phone and try again.");
    } finally { setBusy(false); }
  };

  const removeTotp = async () => {
    if (!totpFactor) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: totpFactor.id });
      if (error) throw error;
      toast.success("Authenticator 2FA removed.");
      await refreshFactors();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not remove 2FA.");
    } finally { setBusy(false); }
  };

  return (
    <section className="bg-background rounded-2xl border border-border p-4 space-y-5" aria-label="Security">
      <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Security · 2FA</h2>

      <div>
        <div className="flex items-center gap-3">
          <span className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><Fingerprint className="h-5 w-5" /></span>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-foreground text-sm">Biometric app lock</p>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              Fingerprint/face unlock when the app opens or resumes, with an app-PIN fallback.
              {bioOk === false && " This device/browser doesn't expose fingerprint/face to the app, so PIN unlock will apply."}
              {" "}Device-level lock — separate from the Kids parent PIN.
            </p>
          </div>
          <Switch checked={lockOn} disabled={busy} aria-label="Biometric app lock"
            onCheckedChange={(v) => void (v ? enableLock() : disableLock())} />
        </div>
        <input
          type="password" inputMode="numeric" autoComplete="off" maxLength={8}
          value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          placeholder={lockOn ? "Current app PIN (to turn off)" : "Set app PIN (4–8 digits)"}
          aria-label="App PIN"
          className="mt-3 w-full rounded-2xl border border-border bg-background px-4 py-3 text-center tracking-[0.4em] text-foreground outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <div className="border-t border-border pt-4">
        <div className="flex items-center gap-3">
          <span className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><ShieldCheck className="h-5 w-5" /></span>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-foreground text-sm">Authenticator app 2FA</p>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              Server-side two-factor for your M-Ploy account (Google Authenticator, Authy, etc.).
              {totpFactor ? ` Status: ${totpFactor.status}.` : " Not set up yet."}
            </p>
          </div>
        </div>
        {!user ? (
          <p className="text-sm text-muted-foreground mt-3">Sign in to set up account 2FA.</p>
        ) : enroll ? (
          <div className="mt-3 space-y-3">
            <img src={enroll.qr} alt="QR code to add M-Ploy to your authenticator app" className="h-44 w-44 mx-auto rounded-2xl border border-border bg-white p-2" />
            <p className="text-xs text-muted-foreground text-center break-all">Or enter this secret manually: {enroll.secret}</p>
            <div className="flex gap-2.5">
              <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric" placeholder="6-digit code" aria-label="Authenticator code"
                className="flex-1 rounded-2xl border border-border px-4 py-3 text-center tracking-[0.3em] text-foreground outline-none focus:ring-2 focus:ring-primary" />
              <Button disabled={busy || code.length !== 6} onClick={() => void verifyTotp()}>
                <KeyRound className="h-4 w-4 mr-1.5" /> Verify
              </Button>
            </div>
          </div>
        ) : totpFactor ? (
          <Button variant="outline" className="mt-3" disabled={busy} onClick={() => void removeTotp()}>Remove authenticator 2FA</Button>
        ) : (
          <Button className="mt-3" disabled={busy} onClick={() => void startTotp()}>Set up authenticator 2FA</Button>
        )}
      </div>
    </section>
  );
};

export default SecuritySettings;
