import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Briefcase, FileText, GraduationCap, Baby, ShoppingBag, CalendarDays, Bot,
  ChevronRight, MapPin, BadgeCheck, Sparkles, Award, BookOpen, Crown,
  HelpCircle, Check, LayoutDashboard, Map as MapIcon, Mic, Users, Trophy,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { eventsDb } from "@/lib/events-db";
import { isFestiveSeason } from "@/lib/festive-season";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import useAcademyProgress from "@/hooks/useAcademyProgress";
import { TOTAL_LESSONS, ACADEMY_COURSES } from "@/lib/academy";
import { SUBSCRIPTION_TIERS } from "@/lib/subscription";
import ShareApp from "@/components/app/ShareApp";
import { useEffect, useRef, useState } from "react";
import mployLogo from "@/assets/mploy-logo.png";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

const ACTIONS = [
  { href: "/jobs", label: "Jobs", icon: Briefcase, tone: "bg-teal-500/10 text-teal-700 dark:text-teal-300" },
  { href: "/cv-builder", label: "CV Builder", icon: FileText, tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" },
  { href: "/academy", label: "Academy", icon: GraduationCap, tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, tone: "bg-violet-500/10 text-violet-700 dark:text-violet-300" },
  { href: "/events", label: "Events", icon: CalendarDays, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  { href: "/kids", label: "Kids Hub", icon: Baby, tone: "bg-blue-500/10 text-blue-700 dark:text-blue-300" },
  { href: "/shop", label: "Marketplace", icon: ShoppingBag, tone: "bg-rose-500/10 text-rose-700 dark:text-rose-300" },
  { href: "/counties", label: "Counties", icon: MapIcon, tone: "bg-teal-500/10 text-teal-700 dark:text-teal-300" },
  { href: "/mock-interview", label: "Mock Interview", icon: Mic, tone: "bg-violet-500/10 text-violet-700 dark:text-violet-300" },
  { href: "/family", label: "Family", icon: Users, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  { href: "/success", label: "Success Wall", icon: Trophy, tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
];

interface HomeJob { id: string; title: string; company: string; location: string | null; is_verified: boolean | null }
interface HomeEvent { slug: string; title: string; start_at: string; venue: string | null }

const SectionHead = ({ title, href, sub }: { title: string; href?: string; sub?: string }) => (
  <div className="flex items-end justify-between gap-3">
    <div>
      <h2 className="font-display font-bold text-foreground">{title}</h2>
      {sub && <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{sub}</p>}
    </div>
    {href && <Link to={href} className="text-sm font-semibold text-primary inline-flex items-center shrink-0">See all <ChevronRight className="h-4 w-4" /></Link>}
  </div>
);

const FAQS = [
  { q: "How do I pay for Basic or Premium?", a: "Choose a plan, then pay with M-Pesa — an STK prompt pops up on your phone (Till 6466361, registered name Brian Olela). Outside Kenya or prefer a card? Paystack card / international is available at checkout. Never enter your M-Pesa PIN anywhere except the prompt on your own phone." },
  { q: "How do I earn the Academy certificate?", a: "Be on Premium and complete all 36 Academy lessons across 8 courses. You then claim a downloadable certificate with a unique number employers can verify at go-mploy.com/verify." },
  { q: "Is the Kids Learning Center safe?", a: "Yes — it is a walled garden for ages 4–18. A parent PIN (set by you, no master code) gates learner switching, the Parent Hub and exiting." },
  { q: "How does the Marketplace work?", a: "Browse books and learning materials from Kenyan sellers and send an enquiry in the app. Seller phone numbers are never shown publicly. Selling is free at launch; a future $1 USD/month seller fee is disclosed before any charge." },
];

const AnimatedCount = ({ value }: { value: number }) => {
  const [n, setN] = useState(0); const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(value); return; }
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => { const k = Math.min(1, (t - t0) / 900); setN(Math.round(value * k)); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el); return () => io.disconnect();
  }, [value]);
  return <span ref={ref}>{n}</span>;
};

/** App-mode home: detailed, information-packed, scrollable (Brian, 2026-12-22). */
const AppHome = () => {
  const { user, profile } = useAuth();
  const firstName = (profile?.full_name ?? "").trim().split(" ")[0];
  const { completed, lastLesson } = useAcademyProgress();
  const doneCount = Math.min(completed.length, TOTAL_LESSONS);
  const pct = Math.round((doneCount / TOTAL_LESSONS) * 100);

  const jobs = useQuery({
    queryKey: ["app-home-jobs"],
    queryFn: async (): Promise<HomeJob[]> => {
      const { data, error } = await supabase.from("jobs")
        .select("id,title,company,location,is_verified")
        .eq("is_active", true).order("created_at", { ascending: false }).limit(5);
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
    <main className="min-h-screen bg-muted/40 pb-10">
      <div className="max-w-2xl mx-auto px-5 pt-7 pb-2 space-y-8">
        <header>
          {/* Animated introductive hero (Brian, 2026-12-22): word reveal +
              gradient sweep, transform/opacity only, reduced-motion safe. */}
          <section aria-label="Welcome to M-Ploy" className="app-hero mt-4 rounded-[28px] text-white px-6 pt-7 pb-8 shadow-lg shadow-teal-900/20 overflow-hidden relative">
            <span aria-hidden="true" className="app-hero-orb app-hero-orb--a" />
            <span aria-hidden="true" className="app-hero-orb app-hero-orb--b" />
            <span aria-hidden="true" className="app-hero-chip app-hero-chip--1">✓ Verified Jobs</span>
            <span aria-hidden="true" className="app-hero-chip app-hero-chip--2">🎓 Certificate</span>
            <span aria-hidden="true" className="app-hero-chip app-hero-chip--3">📄 ATS CV</span>
            <span aria-hidden="true" className="app-hero-chip app-hero-chip--4">🤖 AI Coach</span>
            <div className="relative">
              <div className="flex items-center gap-3">
                <img src={mployLogo} alt="" width={48} height={48} className="app-hero-logo h-12 w-12 rounded-2xl bg-white object-contain p-1 shadow-md" />
                <div>
                  <p className="app-hero-eyebrow text-[11px] font-bold uppercase tracking-[0.18em] text-teal-100">Welcome to M-Ploy</p>
                  <p className="text-xs text-teal-50/90 mt-0.5">{greeting()}{firstName ? `, ${firstName}` : ""} · Nairobi, Kenya{isFestiveSeason() ? " 🎄" : ""}</p>
                </div>
              </div>
              <h1 className="font-display text-[36px] leading-[1.08] font-extrabold mt-5" aria-label="Stop Searching. Start Getting Hired.">
                {["Stop", "Searching."].map((w, i) => (
                  <span key={w} aria-hidden="true" className="app-hero-word" style={{ animationDelay: `${i * 160}ms` }}>{w}{" "}</span>
                ))}
                <br aria-hidden="true" />
                {["Start", "Getting", "Hired."].map((w, i) => (
                  <span key={w} aria-hidden="true" className="app-hero-word app-hero-word--gold" style={{ animationDelay: `${380 + i * 160}ms` }}>{w}{" "}</span>
                ))}
              </h1>
              <p className="app-hero-sub text-sm leading-relaxed text-teal-50 mt-3.5 max-w-[92%]">
                Verified jobs, an ATS CV builder, the Skills Academy, Kids learning and a seller
                marketplace — your whole employability journey in one app.
              </p>
              <div className="app-hero-cta flex flex-wrap gap-2.5 mt-6 max-w-full">
                <Link to="/jobs" className="rounded-full bg-white text-teal-800 px-5 py-2.5 text-sm font-bold shadow-md active:scale-[0.97] transition-transform">Browse jobs →</Link>
                <button type="button" onClick={() => window.dispatchEvent(new Event("mploy:open-coach"))}
                  className="rounded-full bg-teal-950/35 border border-white/50 text-white px-5 py-2.5 text-sm font-bold active:scale-[0.97] transition-transform">Ask AI Coach</button>
              </div>
            </div>
          </section>
          {isFestiveSeason() && (
            <p className="text-[13px] leading-snug text-primary font-medium mt-2.5 flex items-start gap-1.5"><Sparkles className="h-4 w-4" /> Merry Christmas &amp; Happy New Year from M-Ploy 🎄</p>
          )}
          {!user && (
            <Link to="/auth" className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-primary text-primary-foreground px-5 py-4 font-semibold text-sm leading-snug">
              Sign in to sync your CV, applications &amp; progress <ChevronRight className="h-5 w-5" />
            </Link>
          )}
          <div className="grid grid-cols-3 gap-3 mt-5 text-center" aria-label="Platform at a glance">
            {[
              [ACADEMY_COURSES.length, "Academy courses"],
              [TOTAL_LESSONS, "lessons to certificate"],
              [null, "Kids age range"],
            ].map(([v, l]) => (
              <div key={l as string} className="home-stat rounded-3xl bg-background border border-border py-4 px-2 shadow-sm">
                <p className="font-display text-xl font-bold text-primary">{v === null ? "4–18" : <AnimatedCount value={v as number} />}</p>
                <p className="text-[11px] text-muted-foreground leading-tight mt-1">{l}</p>
              </div>
            ))}
          </div>
        </header>

        <nav aria-label="Quick actions" className="grid grid-cols-4 gap-3">
          {ACTIONS.map((a) => (
            <Link key={a.href} to={a.href} className="flex flex-col items-center gap-2 rounded-3xl bg-background border border-border py-4 px-1.5 shadow-sm active:scale-[0.97] transition-transform">
              <span className={`h-12 w-12 rounded-2xl flex items-center justify-center ${a.tone}`}><a.icon className="h-6 w-6" /></span>
              <span className="text-[11px] font-semibold text-foreground text-center leading-tight">{a.label}</span>
            </Link>
          ))}
          <button type="button" onClick={() => window.dispatchEvent(new Event("mploy:open-coach"))}
            className="flex flex-col items-center gap-2 rounded-3xl bg-background border border-border py-4 px-1.5 shadow-sm active:scale-[0.97] transition-transform">
            <span className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center"><Bot className="h-6 w-6" /></span>
            <span className="text-[11px] font-semibold text-foreground text-center leading-tight">AI Coach</span>
          </button>
        </nav>

        <section className="grid grid-cols-2 gap-3.5" aria-label="Featured">
          <Link to="/kids" className="rounded-3xl bg-gradient-to-br from-sky-500 to-blue-600 text-white p-5 shadow-sm active:scale-[0.98] transition-transform">
            <Baby className="h-8 w-8" />
            <p className="font-display font-bold leading-snug mt-3">Kids Learning Center</p>
            <p className="text-xs leading-relaxed opacity-90 mt-1.5">Safe lessons &amp; quizzes for ages 4–18, parent PIN protected, progress scorecards for parents.</p>
            <span className="inline-flex items-center text-xs font-bold mt-4">Open Kids Hub <ChevronRight className="h-4 w-4" /></span>
          </Link>
          <Link to="/shop" className="rounded-3xl bg-gradient-to-br from-rose-500 to-orange-500 text-white p-5 shadow-sm active:scale-[0.98] transition-transform">
            <ShoppingBag className="h-8 w-8" />
            <p className="font-display font-bold leading-snug mt-3">Marketplace</p>
            <p className="text-xs leading-relaxed opacity-90 mt-1.5">Books &amp; learning materials from Kenyan sellers. Free to sell at launch.</p>
            <span className="inline-flex items-center text-xs font-bold mt-4">Browse shop <ChevronRight className="h-4 w-4" /></span>
          </Link>
        </section>

        <section className="space-y-3.5">
          <SectionHead title="Latest verified jobs" href="/jobs" sub="Reviewed listings — verified employers carry a badge." />
          {jobs.isLoading ? (
            <div className="space-y-2.5">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-[80px] rounded-3xl" />)}</div>
          ) : jobs.isError ? (
            <div className="rounded-3xl bg-background border border-border p-5 text-sm leading-relaxed text-muted-foreground">
              Couldn&apos;t load jobs right now. <button type="button" className="text-primary font-semibold" onClick={() => void jobs.refetch()}>Retry</button>
            </div>
          ) : jobs.data.length === 0 ? (
            <div className="rounded-3xl bg-background border border-border p-5 text-sm leading-relaxed text-muted-foreground">No active jobs at the moment — new reviewed listings land here first.</div>
          ) : (
            <div className="space-y-2.5">
              {jobs.data.map((j) => (
                <Link key={j.id} to="/jobs" className="flex items-center gap-3 rounded-3xl bg-background border border-border px-4 py-[18px] shadow-sm active:scale-[0.99] transition-transform">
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

        <section className="rounded-3xl bg-background border border-border p-5 shadow-sm space-y-3.5" aria-label="Academy progress and certificate">
          <div className="flex items-start gap-3">
            <span className="h-11 w-11 rounded-2xl bg-amber-500/10 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0"><Award className="h-6 w-6" /></span>
            <div>
              <h2 className="font-display font-bold text-foreground">Your Academy certificate journey</h2>
              <p className="text-sm text-muted-foreground leading-relaxed mt-0.5">
                Finish all {TOTAL_LESSONS} lessons on Premium and earn a downloadable, verifiable
                certificate signed by Cavin Apodo, Founder &amp; CEO — a door-opener you can bring to interviews.
              </p>
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold text-foreground">
              <span>{doneCount} of {TOTAL_LESSONS} lessons complete</span><span>{pct}%</span>
            </div>
            <Progress value={pct} className="mt-2 h-2.5" aria-label={`Academy progress ${pct} percent`} />
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
              {pct >= 100 ? "🎉 Every lesson complete — claim your certificate in the Academy."
                : pct >= 75 ? "💪 Ahead of most learners — your certificate is close."
                : pct >= 25 ? "🌱 Great start. Consistency is how certificates are earned."
                : "🎯 Start with one lesson today — the first 3 are free."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Link to={lastLesson ? `/academy/${lastLesson.courseSlug}/${lastLesson.lessonSlug}` : "/academy"}
              className="rounded-2xl bg-primary text-primary-foreground py-3 text-center text-sm font-semibold active:scale-[0.98] transition-transform">
              {lastLesson ? "Continue learning" : "Start Academy"}
            </Link>
            <Link to="/academy" className="rounded-2xl border border-border py-3 text-center text-sm font-semibold text-foreground active:scale-[0.98] transition-transform">
              Certificate goal
            </Link>
          </div>
        </section>

        <section className="rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white p-5 shadow-sm" aria-label="CV builder">
          <FileText className="h-8 w-8" />
          <h2 className="font-display font-bold mt-3">Build an ATS-ready CV</h2>
          <p className="text-sm leading-relaxed opacity-90 mt-1.5">
            Guided templates that applicant-tracking systems can actually read. Drafts autosave in
            the app, so you can close it and pick up exactly where you left off. One-time KES 10 unlocks up to 10 CV builds; AI revamp preview is free, KES 5 to download.
          </p>
          <Link to="/cv-builder" className="inline-flex items-center text-sm font-bold mt-4">Open CV Builder <ChevronRight className="h-4 w-4" /></Link>
        </section>

        <section className="space-y-3.5">
          <SectionHead title="Upcoming events" href="/events" sub="Career clinics, summits and employability sessions." />
          {events.isLoading ? (
            <Skeleton className="h-[80px] rounded-3xl" />
          ) : !events.data || events.data.length === 0 ? (
            <div className="rounded-3xl bg-background border border-border p-5 text-sm leading-relaxed text-muted-foreground flex items-center gap-3">
              <CalendarDays className="h-6 w-6 text-primary shrink-0" />
              No upcoming events published yet — career clinics and summits will appear here. Past: African Employability Summit, 5–6 Nov 2026.
            </div>
          ) : (
            <div className="space-y-2.5">
              {events.data.map((e) => (
                <Link key={e.slug} to={`/events/${e.slug}`} className="flex items-center gap-3 rounded-3xl bg-background border border-border px-4 py-[18px] shadow-sm">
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

        <section className="space-y-3.5" aria-label="Pricing">
          <SectionHead title="Plans that grow with you" sub="Pay with M-Pesa STK Push — one month at a time. Card / international available too." />
          <div className="space-y-2.5">
            {Object.values(SUBSCRIPTION_TIERS).map((t) => (
              <div key={t.name} className={`rounded-3xl border p-5 shadow-sm ${t.name === "Premium" ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border"}`}>
                <div className="flex items-center justify-between">
                  <p className="font-display font-bold flex items-center gap-1.5">{t.name === "Premium" && <Crown className="h-5 w-5" />}{t.name}</p>
                  <p className="font-display font-bold">{t.price}<span className="text-xs font-normal opacity-80">{t.period}</span></p>
                </div>
                <p className={`text-xs mt-1 ${t.name === "Premium" ? "opacity-90" : "text-muted-foreground"}`}>{t.description}</p>
                <ul className="mt-3 space-y-1.5">
                  {t.features.slice(0, 4).map((f) => (
                    <li key={f} className="text-sm flex items-start gap-2 leading-relaxed"><Check className="h-4 w-4 mt-0.5 shrink-0" />{f}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <Link to="/#pricing" className="block text-center text-sm font-semibold text-primary py-1">Compare all plans <ChevronRight className="inline h-4 w-4" /></Link>
        </section>

        <section className="rounded-3xl bg-background border border-border p-5 shadow-sm" aria-label="Featured book">
          <div className="flex items-start gap-3">
            <span className="h-11 w-11 rounded-2xl bg-amber-500/10 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0"><BookOpen className="h-6 w-6" /></span>
            <div>
              <h2 className="font-display font-bold text-foreground">The Agile Jobseeker</h2>
              <p className="text-sm text-muted-foreground leading-relaxed mt-0.5">
                By Cavin O. Apodo, Founder &amp; CEO of M-Ploy — practical guidance for winning
                work in a changing market. <strong className="text-foreground">KSh 1,000</strong>.
              </p>
              <a href="https://wa.me/254717627632?text=Hello%2C%20I%20would%20like%20to%20order%20%22The%20Agile%20Jobseeker%22%20for%20KSh%201%2C000."
                target="_blank" rel="noreferrer"
                className="inline-flex items-center text-sm font-bold text-primary mt-3">
                Order on WhatsApp +254 717 627632 <ChevronRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </section>

        <section className="space-y-3" aria-label="Frequently asked questions">
          <SectionHead title="Quick answers" sub="Tap a question — the AI Coach can walk you through any of these step by step." />
          {FAQS.map((f) => (
            <details key={f.q} className="rounded-3xl bg-background border border-border px-5 py-4 shadow-sm">
              <summary className="font-semibold text-sm text-foreground cursor-pointer flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary shrink-0" />{f.q}
              </summary>
              <p className="text-sm text-muted-foreground leading-relaxed mt-2.5">{f.a}</p>
            </details>
          ))}
        </section>

        <section className="rounded-3xl bg-background border border-border p-5 shadow-sm text-center" aria-label="Share M-Ploy">
          <h2 className="font-display font-bold text-foreground">Know someone job-hunting?</h2>
          <p className="text-sm text-muted-foreground leading-relaxed mt-1.5">
            Share M-Ploy with a friend — verified jobs, free Academy lessons and a CV builder that
            remembers your progress.
          </p>
          <div className="mt-4 text-left"><ShareApp compact /></div>
          <p className="text-[11px] text-muted-foreground mt-4 leading-relaxed">
            M-Ploy · Nairobi, Kenya · Mon–Fri 8:00 AM–5:00 PM EAT<br />
            <Link to="/privacy" className="underline">Privacy</Link> · <Link to="/terms" className="underline">Terms</Link> · <Link to="/about" className="underline">About the team</Link>
          </p>
        </section>
      </div>
    </main>
  );
};

export default AppHome;
