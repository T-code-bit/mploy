import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, Moon, Sun, Globe, Trash2, Info, RefreshCw, Shield, FileText, LogOut, ChevronRight, Share2, Download } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import usePageTitle from "@/hooks/usePageTitle";
import { APP_VERSION, APP_VERSION_CODE, APK_DOWNLOAD_URL, isNativeApp } from "@/lib/app-download";
import { loadPrefs, savePrefs, checkForUpdate, type NotificationPrefs } from "@/lib/app-shell";
import ContactDevelopers from "@/components/app/ContactDevelopers";
import LinkedDevices from "@/components/app/LinkedDevices";
import SecuritySettings from "@/components/app/SecuritySettings";
import { notificationPermission, requestNotificationPermission, syncLocalReminders, pushStatus, shareContent, type PermissionState } from "@/lib/notifications";

const Row = ({ icon: Icon, title, sub, children }: { icon: typeof Bell; title: string; sub?: string; children?: React.ReactNode }) => (
  <div className="flex items-center gap-3 px-4 py-3.5">
    <span className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><Icon className="h-5 w-5" /></span>
    <div className="flex-1 min-w-0">
      <p className="font-medium text-foreground text-sm">{title}</p>
      {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
    </div>
    {children}
  </div>
);

const AppSettings = () => {
  usePageTitle("App Settings", { path: "/app/settings" });
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState<NotificationPrefs>(loadPrefs);
  const [permission, setPermission] = useState<PermissionState>("prompt");
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [checking, setChecking] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);

  useEffect(() => { void notificationPermission().then(setPermission); }, []);

  const updatePref = async (key: keyof NotificationPrefs, value: boolean) => {
    if (value && permission !== "granted") {
      const p = await requestNotificationPermission();
      setPermission(p);
      if (p !== "granted") { toast.error("Notifications are blocked. Allow them in your device settings to enable reminders."); return; }
    }
    const next = { ...prefs, [key]: value };
    setPrefs(next); savePrefs(next);
    await syncLocalReminders(next);
    toast.success("Saved");
  };

  const toggleDark = (value: boolean) => {
    setDark(value);
    document.documentElement.classList.toggle("dark", value);
    try { localStorage.setItem("mploy-theme", value ? "dark" : "light"); } catch { /* ignore */ }
  };

  const clearCache = async () => {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      toast.success("Cache cleared. The app will reload fresh content.");
    } catch { toast.error("Could not clear cache on this device."); }
  };

  const checkUpdates = async () => {
    setChecking(true); setUpdateMsg(null);
    const u = await checkForUpdate();
    setChecking(false);
    if (u.available && u.release) setUpdateMsg(`Version ${u.release.version} is available.`);
    else setUpdateMsg(`You're on the latest version (${APP_VERSION}).`);
  };

  return (
    <main className="min-h-screen bg-muted/40 pb-24">
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
        <h1 className="font-display text-2xl font-bold text-foreground">Settings</h1>

        <section className="bg-background rounded-2xl border border-border overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-4">
            <span className="h-12 w-12 rounded-full bg-primary text-primary-foreground font-bold text-lg flex items-center justify-center overflow-hidden">
              {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" /> : (profile?.full_name ?? user?.email ?? "M").slice(0, 1).toUpperCase()}
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-foreground truncate">{user ? (profile?.full_name ?? "M-Ploy member") : "You're browsing as a guest"}</p>
              <p className="text-sm text-muted-foreground truncate">{user?.email ?? "Sign in to sync your CV, applications and progress."}</p>
            </div>
            <Link to={user ? "/profile" : "/auth"} className="text-primary text-sm font-semibold">{user ? "Profile" : "Sign in"}</Link>
          </div>
        </section>

        <section className="bg-background rounded-2xl border border-border divide-y divide-border">
          <h2 className="px-4 pt-4 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">Notifications</h2>
          <Row icon={Bell} title="Job alerts" sub="New verified jobs matching your interests">
            <Switch checked={prefs.jobAlerts} onCheckedChange={(v) => void updatePref("jobAlerts", v)} aria-label="Job alerts" />
          </Row>
          <Row icon={Bell} title="Academy reminders" sub="Daily 9:00 AM nudge to continue your lesson">
            <Switch checked={prefs.academyReminders} onCheckedChange={(v) => void updatePref("academyReminders", v)} aria-label="Academy reminders" />
          </Row>
          <Row icon={Bell} title="Event reminders" sub="Weekly round-up of upcoming career events">
            <Switch checked={prefs.eventReminders} onCheckedChange={(v) => void updatePref("eventReminders", v)} aria-label="Event reminders" />
          </Row>
          <Row icon={Bell} title="Announcements" sub="App updates and platform news in your inbox">
            <Switch checked={prefs.announcements} onCheckedChange={(v) => void updatePref("announcements", v)} aria-label="Announcements" />
          </Row>
          <p className="px-4 py-3 text-xs text-muted-foreground">{pushStatus().note}</p>
        </section>

        <section className="bg-background rounded-2xl border border-border divide-y divide-border">
          <h2 className="px-4 pt-4 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">App</h2>
          <Row icon={dark ? Moon : Sun} title="Dark mode" sub="Easier on the eyes at night">
            <Switch checked={dark} onCheckedChange={toggleDark} aria-label="Dark mode" />
          </Row>
          <Row icon={Globe} title="Language" sub="English (Kenya) — more languages coming soon" />
          <Row icon={Trash2} title="Storage" sub="Clear cached pages and images">
            <Button variant="outline" size="sm" onClick={() => void clearCache()}>Clear cache</Button>
          </Row>
          <Row icon={RefreshCw} title="Check for updates" sub={updateMsg ?? `Current version ${APP_VERSION}`}>
            <Button variant="outline" size="sm" disabled={checking} onClick={() => void checkUpdates()}>{checking ? "Checking…" : "Check"}</Button>
          </Row>
          {updateMsg?.includes("available") && isNativeApp() && (
            <div className="px-4 py-3">
              <Button asChild className="w-full"><a href={APK_DOWNLOAD_URL}><Download className="h-4 w-4 mr-2" /> Download update</a></Button>
            </div>
          )}
          <Row icon={Share2} title="Share M-Ploy App" sub="Invite a friend to find verified work">
            <Button variant="outline" size="sm" onClick={() => void shareContent("M-Ploy App", "Verified jobs, CV builder and Academy — get the M-Ploy App", "https://www.go-mploy.com/download").then((ok) => ok && toast.success("Thanks for sharing"))}>Share</Button>
          </Row>
        </section>

        <section className="bg-background rounded-2xl border border-border divide-y divide-border">
          <h2 className="px-4 pt-4 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">About & legal</h2>
          <Row icon={Info} title="About M-Ploy App" sub={`Version ${APP_VERSION} (build ${APP_VERSION_CODE}) · com.mploy.app`} />
          <Link to="/privacy" className="block hover:bg-muted/50"><Row icon={Shield} title="Privacy Policy"><ChevronRight className="h-4 w-4 text-muted-foreground" /></Row></Link>
          <Link to="/terms" className="block hover:bg-muted/50"><Row icon={FileText} title="Terms of Service"><ChevronRight className="h-4 w-4 text-muted-foreground" /></Row></Link>
        </section>

        <SecuritySettings />

        <LinkedDevices />

        <ContactDevelopers />

        {user && (
          <Button variant="destructive" className="w-full" onClick={() => void signOut().then(() => navigate("/"))}>
            <LogOut className="h-4 w-4 mr-2" /> Sign out
          </Button>
        )}
        <p className="text-center text-xs text-muted-foreground">M-Ploy App v{APP_VERSION}</p>
      </div>
    </main>
  );
};

export default AppSettings;
