import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CalendarDays, Download, Megaphone, CheckCheck } from "lucide-react";
import usePageTitle from "@/hooks/usePageTitle";
import { Button } from "@/components/ui/button";
import { fetchAppNotifications, loadReadIds, markAllRead, type AppNotification } from "@/lib/app-shell";

const ICONS = { update: Download, event: CalendarDays, announcement: Megaphone };

const Notifications = () => {
  usePageTitle("Notifications", { path: "/app/notifications" });
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [read, setRead] = useState<Set<string>>(loadReadIds);

  useEffect(() => {
    void fetchAppNotifications().then(setItems).catch(() => setItems([]));
  }, []);

  const markAll = () => {
    if (!items) return;
    markAllRead(items);
    setRead(new Set(items.map((i) => i.id)));
  };

  return (
    <main className="min-h-screen bg-muted/40 pb-24">
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-bold text-foreground">Notifications</h1>
          {items && items.length > 0 && (
            <Button variant="ghost" size="sm" onClick={markAll}><CheckCheck className="h-4 w-4 mr-1" /> Mark all read</Button>
          )}
        </div>
        {items === null && <p className="text-muted-foreground text-sm" role="status">Loading…</p>}
        {items !== null && items.length === 0 && (
          <div className="bg-background rounded-2xl border border-border p-10 text-center">
            <Bell className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="font-semibold text-foreground">You're all caught up</p>
            <p className="text-sm text-muted-foreground mt-1">App updates and upcoming events will appear here.</p>
          </div>
        )}
        <section className="space-y-3">
          {(items ?? []).map((item) => {
            const Icon = ICONS[item.kind];
            const unread = !read.has(item.id);
            return (
              <Link key={item.id} to={item.href} className={`flex gap-3 rounded-2xl border p-4 ${unread ? "bg-primary/5 border-primary/30" : "bg-background border-border"}`}>
                <span className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><Icon className="h-5 w-5" /></span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-foreground">{item.title}</span>
                    {unread && <span className="h-2 w-2 rounded-full bg-red-600 shrink-0" aria-label="Unread" />}
                  </span>
                  <span className="block text-sm text-muted-foreground mt-0.5">{item.body}</span>
                  <span className="block text-xs text-muted-foreground mt-1">{new Date(item.at).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}</span>
                </span>
              </Link>
            );
          })}
        </section>
        <p className="text-xs text-muted-foreground text-center">
          Manage reminders in <Link to="/app/settings" className="text-primary font-medium">Settings</Link>.
        </p>
      </div>
    </main>
  );
};

export default Notifications;
