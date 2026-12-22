import { Link } from "react-router-dom";
import { Smartphone, Monitor, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { APP_VERSION, isNativeApp } from "@/lib/app-download";
import { isStandalonePwa } from "@/lib/pwa";
import ShareApp, { APP_DOWNLOAD_LINK } from "@/components/app/ShareApp";

const deviceLabel = () => {
  const ua = navigator.userAgent;
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iPhone/iPad"
    : /Macintosh/i.test(ua) ? "Mac" : /Windows/i.test(ua) ? "Windows" : "This device";
  const kind = isNativeApp() ? "M-Ploy Android app" : isStandalonePwa() ? "Installed web app (PWA)" : "Web browser";
  return { os, kind };
};

/**
 * Linked devices: this device + how to add another.
 * Honest limits: Supabase does not expose a client-side list of other
 * signed-in sessions, so we cannot show/revoke other devices from here.
 * The same account signs in anywhere; account data syncs via Supabase.
 */
const LinkedDevices = () => {
  const { user } = useAuth();
  const d = deviceLabel();
  return (
    <section className="bg-background rounded-2xl border border-border p-4 space-y-4" aria-label="Linked devices">
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Linked devices</h2>
        <div className="flex items-center gap-3 mt-3">
          <span className="h-11 w-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            {d.os === "Mac" || d.os === "Windows" ? <Monitor className="h-6 w-6" /> : <Smartphone className="h-6 w-6" />}
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-foreground text-sm">{d.os} — this device <span className="text-primary">· Active now</span></p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {d.kind} · M-Ploy App v{APP_VERSION}
              {user?.email ? ` · Signed in as ${user.email}` : " · Browsing as guest"}
            </p>
          </div>
        </div>
      </div>
      <div className="rounded-2xl bg-muted/50 p-4">
        <p className="font-semibold text-sm text-foreground">Add another device</p>
        <ol className="text-sm text-muted-foreground leading-relaxed mt-2 space-y-1.5 list-decimal pl-5">
          <li>On the other phone, tablet or computer, scan the QR code below or open <span className="font-semibold text-primary break-all">{APP_DOWNLOAD_LINK}</span></li>
          <li>Install the app (Android APK, or Add to Home Screen / Dock on iPhone, Windows and Mac).</li>
          <li>Sign in with the same account{user?.email ? ` (${user.email})` : ""} — your CV, applications, Academy progress and listings sync automatically.</li>
        </ol>
        <p className="text-xs text-muted-foreground leading-relaxed mt-3 flex items-start gap-1.5">
          <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          For your security, M-Ploy can&apos;t list or sign out your other devices from inside the
          app. If a device is lost, sign out here and change your password from{" "}
          <Link to="/profile" className="text-primary font-semibold">My Profile</Link> — that protects
          your account everywhere. Kids profiles always re-ask for the parent PIN on a new device.
        </p>
      </div>
      <ShareApp compact />
    </section>
  );
};

export default LinkedDevices;
