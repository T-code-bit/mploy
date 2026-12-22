import { Link } from "react-router-dom";
import {
  FileText, LayoutDashboard, CalendarDays, ShoppingBag, Baby, User, Settings,
  Bell, Download, Info, ChevronRight, Bot, Briefcase, GraduationCap, Map as MapIcon, Mic, Users, Trophy, Building2,
} from "lucide-react";
import usePageTitle from "@/hooks/usePageTitle";
import { APP_VERSION } from "@/lib/app-download";
import ContactDevelopers from "@/components/app/ContactDevelopers";

/**
 * More = navigation / settings / profile links, plus the Contact the
 * developers card (Brian, 2026-12-22: contact card remains on More).
 * Information sections (jobs, Academy progress, pricing, book, FAQs)
 * live on the detailed app Home screen — not duplicated here.
 */
const GROUPS: { title: string; items: { href: string; label: string; icon: typeof User }[] }[] = [
  {
    title: "Explore",
    items: [
      { href: "/jobs", label: "Verified Jobs", icon: Briefcase },
      { href: "/cv-builder", label: "CV Builder", icon: FileText },
      { href: "/academy", label: "Skills Academy", icon: GraduationCap },
      { href: "/events", label: "Events", icon: CalendarDays },
      { href: "/kids", label: "Kids Learning Center", icon: Baby },
      { href: "/shop", label: "Marketplace", icon: ShoppingBag },
      { href: "/counties", label: "Jobs by County", icon: MapIcon },
      { href: "/mock-interview", label: "AI Mock Interview", icon: Mic },
      { href: "/employers", label: "Verified Employers", icon: Building2 },
      { href: "/success", label: "Success Wall", icon: Trophy },
    ],
  },
  {
    title: "My account",
    items: [
      { href: "/dashboard", label: "My Dashboard", icon: LayoutDashboard },
      { href: "/family", label: "Family Account", icon: Users },
      { href: "/profile", label: "My Profile", icon: User },
      { href: "/employer", label: "Employer Portal", icon: Building2 },
      { href: "/seller/dashboard", label: "Seller Dashboard", icon: ShoppingBag },
      { href: "/seller/register", label: "Become a Seller", icon: ShoppingBag },
      { href: "/app/notifications", label: "Notifications", icon: Bell },
    ],
  },
  {
    title: "App",
    items: [
      { href: "/app/settings", label: "Settings", icon: Settings },
      { href: "/download", label: "Get the App", icon: Download },
      { href: "/about", label: "About M-Ploy", icon: Info },
    ],
  },
];

const AppMore = () => {
  usePageTitle("More", { path: "/app/more" });
  return (
    <main className="min-h-screen bg-muted/40 pb-24">
      <div className="max-w-2xl mx-auto px-5 py-6 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground">More</h1>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("mploy:open-coach"))}
          className="w-full bg-primary text-primary-foreground rounded-3xl px-5 py-4 flex items-center gap-3 text-left active:scale-[0.99] transition-transform"
        >
          <Bot className="h-7 w-7" />
          <span className="flex-1 font-bold">Ask the Career Coach</span>
          <ChevronRight className="h-5 w-5" />
        </button>
        {GROUPS.map((g) => (
          <section key={g.title} aria-label={g.title}>
            <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2 px-1">{g.title}</h2>
            <div className="bg-background rounded-3xl border border-border divide-y divide-border overflow-hidden shadow-sm">
              {g.items.map((item) => (
                <Link key={item.href + item.label} to={item.href} className="flex items-center gap-3 px-4 py-3.5 active:bg-muted/50">
                  <span className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><item.icon className="h-5 w-5" /></span>
                  <span className="flex-1 font-medium text-sm text-foreground">{item.label}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              ))}
            </div>
          </section>
        ))}
        <ContactDevelopers />
        <p className="text-center text-xs text-muted-foreground">M-Ploy App v{APP_VERSION}</p>
      </div>
    </main>
  );
};

export default AppMore;
