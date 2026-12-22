import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download as DownloadIcon, ShieldCheck, Smartphone, Apple, CheckCircle2, AlertTriangle, Monitor, Share, PlusSquare } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import usePageTitle from "@/hooks/usePageTitle";
import mployLogo from "@/assets/mploy-logo.png";
import {
  APP_MIN_ANDROID,
  APP_PACKAGE_ID,
  APP_VERSION,
  APK_DOWNLOAD_PATH,
  fetchAppReleaseMetadata,
  formatBytes,
  type AppReleaseMetadata,
} from "@/lib/app-download";
import ShareApp from "@/components/app/ShareApp";
import { canPromptInstall, detectPlatform, isStandalonePwa, onInstallPromptChange, promptInstall } from "@/lib/pwa";

const DownloadPage = () => {
  usePageTitle("Get the M-Ploy App", {
    description:
      "Download the official M-Ploy Android app (APK) from go-mploy.com: verified jobs, ATS CV builder, Academy, Kids Hub and Marketplace in one app.",
    path: "/download",
  });
  const [release, setRelease] = useState<AppReleaseMetadata | null>(null);
  const [installable, setInstallable] = useState(canPromptInstall());
  const platform = detectPlatform();
  const standalone = isStandalonePwa();

  useEffect(() => onInstallPromptChange(() => setInstallable(canPromptInstall())), []);

  useEffect(() => {
    let cancelled = false;
    void fetchAppReleaseMetadata().then((data) => {
      if (!cancelled) setRelease(data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const version = release?.version ?? APP_VERSION;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="text-center mb-10">
            <img src={mployLogo} alt="M-Ploy logo" className="h-16 w-auto mx-auto mb-5 object-contain mix-blend-multiply" />
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-foreground tracking-tight mb-4">
              Get the <span className="text-gradient-primary">M-Ploy App</span>
            </h1>
            <p className="text-muted-foreground text-lg leading-relaxed">
              Verified jobs, the ATS CV builder, the Ready-to-Work Academy, M-Ploy Kids and the
              Marketplace — the full platform, in an app built for your phone.
            </p>
          </div>

          <section aria-label="Android download" className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm mb-6">
            <div className="flex items-start gap-4 mb-6">
              <span className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
                <Smartphone className="h-6 w-6 text-primary" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-semibold text-foreground">Android</h2>
                <p className="text-sm text-muted-foreground">
                  Version {version} · {APP_MIN_ANDROID}
                  {release ? ` · ${formatBytes(release.sizeBytes)}` : ""}
                </p>
              </div>
            </div>

            <Button asChild size="lg" className="w-full sm:w-auto bg-gradient-primary text-primary-foreground rounded-xl font-semibold">
              <a href={APK_DOWNLOAD_PATH} download="mploy.apk">
                <DownloadIcon className="h-5 w-5 mr-2" />
                Download M-Ploy for Android (APK)
              </a>
            </Button>

            <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Package</dt>
                <dd className="font-mono text-foreground break-all">{release?.packageId ?? APP_PACKAGE_ID}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Version</dt>
                <dd className="text-foreground">
                  {version}
                  {release ? ` (build ${release.versionCode})` : ""}
                </dd>
              </div>
              {release && (
                <>
                  <div>
                    <dt className="text-muted-foreground">File size</dt>
                    <dd className="text-foreground">{formatBytes(release.sizeBytes)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Released</dt>
                    <dd className="text-foreground">{release.releasedAt}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">SHA-256 checksum</dt>
                    <dd className="font-mono text-xs text-foreground break-all">{release.sha256}</dd>
                  </div>
                </>
              )}
            </dl>
          </section>

          <section aria-label="Install instructions" className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm mb-6">
            <h2 className="font-display text-xl font-semibold text-foreground mb-4">How to install</h2>
            <ol className="space-y-3 text-sm text-muted-foreground leading-relaxed list-none">
              {[
                "Tap the download button above and wait for mploy.apk to finish downloading.",
                "Open the downloaded file. Android will ask you to allow installs from your browser — tap Settings, turn on “Allow from this source”, then go back.",
                "Tap Install. Google Play Protect may show a check or a warning because the app is installed directly from our website rather than the Play Store — choose “Install anyway” / “More details → Install anyway” if shown.",
                "Open M-Ploy and sign in with the same account you use on go-mploy.com. Your jobs, CV, applications and Kids profiles are all there.",
              ].map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="h-6 w-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <div className="mt-5 flex gap-3 rounded-2xl bg-primary/5 border border-primary/15 p-4 text-sm text-muted-foreground">
              <ShieldCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <p>
                <strong className="text-foreground">Only download M-Ploy from go-mploy.com.</strong>{" "}
                The official app is signed by M-Ploy and asks only for internet access. If any other
                site or message offers you an “M-Ploy app”, do not install it — come back to this page.
                You can verify the file against the SHA-256 checksum above.
              </p>
            </div>
            <div className="mt-4 flex gap-3 rounded-2xl bg-muted/60 border border-border p-4 text-sm text-muted-foreground">
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
              <p>
                Updates: when a new version is released, download it from this page and install over the
                old one — your account and data stay intact. We will announce new versions here and on
                the homepage.
              </p>
            </div>
          </section>

          <section aria-label="Install on any device" className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm mb-6">
            <div className="flex items-start gap-4 mb-5">
              <span className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
                <Monitor className="h-6 w-6 text-primary" />
              </span>
              <div>
                <h2 className="font-display text-xl font-semibold text-foreground">Install on any device</h2>
                <p className="text-sm text-muted-foreground leading-relaxed mt-1">
                  M-Ploy App also installs straight from the browser on Android, iPhone, iPad, Windows
                  and Mac — no app store needed. It opens full-screen from your home screen or desktop,
                  with the M-Ploy App icon.
                </p>
              </div>
            </div>

            {standalone ? (
              <p className="text-sm text-foreground flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-primary" /> You are already using the installed M-Ploy App on this device.
              </p>
            ) : installable ? (
              <Button size="lg" onClick={() => void promptInstall()} className="bg-gradient-primary text-primary-foreground rounded-xl font-semibold">
                <DownloadIcon className="h-5 w-5 mr-2" /> Install M-Ploy App on this device
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">
                {platform === "ios"
                  ? "On iPhone/iPad, use the Safari steps below — Apple does not allow one-tap web installs."
                  : "If the install button does not appear, use the steps for your device below."}
              </p>
            )}

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className={`rounded-2xl border p-4 ${platform === "android" ? "border-primary/40 bg-primary/5" : "border-border"}`}>
                <h3 className="font-semibold text-foreground flex items-center gap-2 mb-2"><Smartphone className="h-4 w-4 text-primary" /> Android (Chrome)</h3>
                <p className="text-muted-foreground leading-relaxed">Tap <strong className="text-foreground">Install M-Ploy App</strong> above, or Chrome menu (⋮) → <strong className="text-foreground">Install app</strong> / “Add to Home screen”. Or use the APK download at the top of this page.</p>
              </div>
              <div className={`rounded-2xl border p-4 ${platform === "ios" ? "border-primary/40 bg-primary/5" : "border-border"}`}>
                <h3 className="font-semibold text-foreground flex items-center gap-2 mb-2"><Apple className="h-4 w-4 text-primary" /> iPhone &amp; iPad (Safari)</h3>
                <p className="text-muted-foreground leading-relaxed flex flex-wrap items-center gap-1">
                  Open go-mploy.com in Safari, tap <Share className="inline h-4 w-4" aria-label="Share" /> Share, then
                  <PlusSquare className="inline h-4 w-4" aria-label="Add" /> <strong className="text-foreground">Add to Home Screen</strong>, then Add. The M-Ploy App icon appears on your home screen. (Native iOS app coming soon.)
                </p>
              </div>
              <div className={`rounded-2xl border p-4 ${platform === "windows" ? "border-primary/40 bg-primary/5" : "border-border"}`}>
                <h3 className="font-semibold text-foreground flex items-center gap-2 mb-2"><Monitor className="h-4 w-4 text-primary" /> Windows (Chrome / Edge)</h3>
                <p className="text-muted-foreground leading-relaxed">Click <strong className="text-foreground">Install M-Ploy App</strong> above, or the install icon in the address bar, then Install. It pins to your taskbar/Start menu like a normal app.</p>
              </div>
              <div className={`rounded-2xl border p-4 ${platform === "mac" ? "border-primary/40 bg-primary/5" : "border-border"}`}>
                <h3 className="font-semibold text-foreground flex items-center gap-2 mb-2"><Apple className="h-4 w-4 text-primary" /> MacBook (Chrome / Edge / Safari)</h3>
                <p className="text-muted-foreground leading-relaxed">In Chrome/Edge click <strong className="text-foreground">Install M-Ploy App</strong> above or the address-bar install icon. In Safari: Share → <strong className="text-foreground">Add to Dock</strong>.</p>
              </div>
            </div>
          </section>

          <p className="text-center text-sm text-muted-foreground">
            <CheckCircle2 className="inline h-4 w-4 text-primary mr-1 -mt-0.5" />
            Prefer the browser? Everything also works at{" "}
            <Link to="/" className="font-medium text-primary hover:underline">
              go-mploy.com
            </Link>
            .
          </p>
          <section className="mt-10" aria-label="Share or link another device">
            <h2 className="font-display text-2xl font-bold text-foreground text-center mb-2">Share it, or link another device</h2>
            <p className="text-muted-foreground text-center leading-relaxed mb-5">
              Scan the QR code with another phone to install, then sign in with the same
              account — your CV, applications and Academy progress sync across devices.
            </p>
            <ShareApp />
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default DownloadPage;
