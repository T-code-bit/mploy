import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Briefcase, FileText, GraduationCap, Baby, ShoppingBag, CalendarDays, Bot,
  ChevronRight, MapPin, BadgeCheck, Sparkles, LayoutDashboard,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { eventsDb } from "@/lib/events-db";
import { isFestiveSeason } from "@/lib/festive-season";
import { Skeleton } from "@/components/ui/skeleton";
import ContactDevelopers from "@/components/app/ContactDevelopers";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

const ACTIONS = [
  { href: "/jobs", label: "Jobs", icon: Briefcase, tone: "bg-teal-500/10 text-teal-700 dark:text-teal-300" },
  { href: "/cv-builder", label: "CV Builder", icon: FileText, tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" },
  { href: "/academy", label: "Academy", icon: GraduationCap, tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  { href: "/kids", label: "Kids Hub", icon: Baby, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  { href: "/shop", label: "Marketplace", icon: ShoppingBag, tone: "bg-rose-500/10 text-rose-700 dark:text-rose-300" },
  { href: "/events", label: "Events", icon: CalendarDays, tone: "bg-violet-500/10 text-violet-700 dark:text-violet-300" },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
];

interface HomeJob { id: string; title: string; company: string; location: string | null; is_verified: boolean | null }
interface HomeEvent { slug: string; title: string; start_at: string; venue: string | null }

const SectionHead = ({ title, href }: { title: string; href: string }) => (
  <div className="flex items-center justify-between">
    <h2 className="font-display font-bold text-foreground">{title}</h2>
    <Link to={href} className="text-sm font-semibold text-primary inline-flex items-center">See all <ChevronRight className="h-4 w-4" /></Link>
  </div>
);

/** App-mode home: greeting, quick actions, Kids + Marketplace featured, latest jobs/events. */
const AppHome = () => {
  const { user, profile } = useAuth();
  const firstName = (profile?.full_name ?? "").trim().split(" ")[0];

  const jobs = useQuery({
    queryKey: ["app-home-jobs"],
    queryFn: async (): Promise<HomeJob[]> => {
      const { data, error } = await supabase.from("jobs")
        .select("id,title,company,location,is_verified")
        .eq("is_active", true).order("created_at", { ascending: false }).limit(3);
      if (error) throw error;
      return (data ?? []) as HomeJob[];
    },
  });
  const events = useQuery({
    queryKey: ["app-home-events"],
    queryFn: async (): Promise<HomeEvent[]> => {
      const { data, error } = await eventsDb.from("events")
        .select("slug,title,start_at,venue").eq("is_published", true)
        .gte("start_at", new Date().toISOString()).order("start_at").limit(3);
      if (error) throw error;
      return (data ?? []) as HomeEvent[];
    },
  });

  return (
    <main className="min-h-screen bg-muted/40 pb-6">
      <div className="max-w-2xl mx-auto px-4 py-5 space-y-6">
        <header>
          <p className="text-sm text-muted-foreground">{greeting()}{firstName ? `, ${firstName}` : ""} 👋</p>
          <h1 className="font-display text-2xl font-bold text-foreground mt-0.5">What are we building today?</h1>
          {isFestiveSeason() && (
            <p className="text-sm text-primary font-medium mt-1 inline-flex items-center gap-1"><Sparkles className="h-4 w-4" /> Merry Christmas &amp; Happy New Year from M-Ploy 🎄</p>
          )}
          {!user && (
            <Link to="/auth" className="mt-3 flex items-center justify-between rounded-2xl bg-primary text-primary-foreground px-4 py-3 font-semibold text-sm">
              Sign in to sync your CV, applications &amp; progress <ChevronRight className="h-5 w-5" />
            </Link>
          )}
        </header>

        <nav aria-label="Quick actions" className="grid grid-cols-4 gap-2">
          {ACTIONS.map((a) => (
            <Link key={a.href} to={a.href} className="flex flex-col items-center gap-1.5 rounded-3xl bg-background border border-border py-3.5 px-1 shadow-sm active:scale-[0.97] transition-transform">
              <span className={`h-11 w-11 rounded-2xl flex items-center justify-center ${a.tone}`}><a.icon className="h-6 w-6" /></span>
              <span className="text-[11px] font-semibold text-foreground text-center leading-tight">{a.label}</span>
            </Link>
          ))}
          <button type="button" onClick={() => window.dispatchEvent(new Event("mploy:open-coach"))}
            className="flex flex-col items-center gap-1.5 rounded-3xl bg-background border border-border py-3.5 px-1 shadow-sm active:scale-[0.97] transition-transform">
            <span className="h-11 w-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center"><Bot className="h-6 w-6" /></span>
            <span className="text-[11px] font-semibold text-foreground text-center leading-tight">AI Coach</span>
          </button>
        </nav>

        {/* Kids + Marketplace — first-class in the app */}
        <section className="grid grid-cols-2 gap-3" aria-label="Featured">
          <Link to="/kids" className="rounded-3xl bg-gradient-to-br from-sky-500 to-blue-600 text-white p-4 shadow-sm active:scale-[0.98] transition-transform">
            <Baby className="h-8 w-8" />
            <p className="font-display font-bold mt-2">Kids Learning Center</p>
            <p className="text-xs opacity-90 mt-0.5">Safe lessons &amp; quizzes for ages 4–18, parent PIN protected.</p>
            <span className="inline-flex items-center text-xs font-bold mt-3">Open Kids Hub <ChevronRight className="h-4 w-4" /></span>
          </Link>
          <Link to="/shop" className="rounded-3xl bg-gradient-to-br from-rose-500 to-orange-500 text-white p-4 shadow-sm active:scale-[0.98] transition-transform">
            <ShoppingBag className="h-8 w-8" />
            <p className="font-display font-bold mt-2">Marketplace</p>
            <p className="text-xs opacity-90 mt-0.5">Books &amp; learning materials from Kenyan sellers.</p>
            <span className="inline-flex items-center text-xs font-bold mt-3">Browse shop <ChevronRight className="h-4 w-4" /></span>
          </Link>
        </section>

        <section className="space-y-3">
          <SectionHead title="Latest verified jobs" href="/jobs" />
          {jobs.isLoading ? (
            <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-[72px] rounded-3xl" />)}</div>
          ) : jobs.isError ? (
            <div className="rounded-3xl bg-background border border-border p-4 text-sm text-muted-foreground">
              Couldn&apos;t load jobs right now. <button type="button" className="text-primary font-semibold" onClick={() => void jobs.refetch()}>Retry</button>
            </div>
          ) : jobs.data.length === 0 ? (
            <div className="rounded-3xl bg-background border border-border p-4 text-sm text-muted-foreground">No active jobs at the moment — new reviewed listings land here first.</div>
          ) : (
            <div className="space-y-2">
              {jobs.data.map((j) => (
                <Link key={j.id} to="/jobs" className="flex items-center gap-3 rounded-3xl bg-background border border-border p-4 shadow-sm active:scale-[0.99] transition-transform">
                  <span className="h-11 w-11 rounded-2xl bg-teal-500/10 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0"><Briefcase className="h-6 w-6" /></span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-1 font-semibold text-foreground text-sm truncate">{j.title}{j.is_verified && <BadgeCheck className="h-4 w-4 text-primary shrink-0" aria-label="Verified" />}</span>
                    <span className="block text-xs text-muted-foreground truncate">{j.company}{j.location ? ` · ${j.location}` : ""}</span>
                  </span>
                  <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <SectionHead title="Upcoming events" href="/events" />
          {events.isLoading ? (
            <Skeleton className="h-[72px] rounded-3xl" />
          ) : !events.data || events.data.length === 0 ? (
            <div className="rounded-3xl bg-background border border-border p-4 text-sm text-muted-foreground flex items-center gap-3">
              <CalendarDays className="h-6 w-6 text-primary shrink-0" />
              No upcoming events published yet — career clinics and summits will appear here.
            </div>
          ) : (
            <div className="space-y-2">
              {events.data.map((e) => (
                <Link key={e.slug} to={`/events/${e.slug}`} className="flex items-center gap-3 rounded-3xl bg-background border border-border p-4 shadow-sm">
                  <span className="h-11 w-11 rounded-2xl bg-violet-500/10 text-violet-700 dark:text-violet-300 flex items-center justify-center shrink-0"><CalendarDays className="h-6 w-6" /></span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-foreground text-sm truncate">{e.title}</span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      {new Date(e.start_at).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" })}
                      {e.venue && <><MapPin className="h-3 w-3" /> {e.venue}</>}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </section>

        <ContactDevelopers />
      </div>
    </main>
  );
};

export default AppHome;
