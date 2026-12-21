import { Link } from "react-router-dom";
import { Download, ShieldCheck, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APK_DOWNLOAD_PATH, isNativeApp } from "@/lib/app-download";

const AppSection = () => {
  if (isNativeApp()) return null;
  return (
    <section aria-label="M-Ploy Android app" className="py-16">
      <div className="container mx-auto px-4">
        <div className="rounded-3xl border border-border bg-card p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center gap-6">
          <span className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
            <Smartphone className="h-7 w-7 text-primary" />
          </span>
          <div className="flex-1">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground mb-2">
              M-Ploy, now on your phone
            </h2>
            <p className="text-muted-foreground leading-relaxed max-w-2xl">
              Download the official M-Ploy Android app directly from go-mploy.com — verified jobs,
              ATS CV builder, Academy, Kids Hub and Marketplace, signed in with your existing account.
            </p>
            <p className="mt-2 text-xs text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Signed official APK · internet permission only · iOS coming soon
            </p>
          </div>
          <div className="flex flex-col sm:flex-row md:flex-col gap-3 shrink-0">
            <Button asChild size="lg" className="bg-gradient-primary text-primary-foreground rounded-xl font-semibold">
              <a href={APK_DOWNLOAD_PATH} download="mploy.apk">
                <Download className="h-5 w-5 mr-2" /> Get the Android app
              </a>
            </Button>
            <Button asChild variant="outline" size="lg" className="rounded-xl font-semibold">
              <Link to="/download">Install guide &amp; safety</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AppSection;
