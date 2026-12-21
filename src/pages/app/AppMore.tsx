import { Link } from "react-router-dom";
import { FileText, LayoutDashboard, CalendarDays, ShoppingBag, Baby, User, Settings, Bell, Download, Info, ChevronRight, Bot, Briefcase } from "lucide-react";
import usePageTitle from "@/hooks/usePageTitle";
import { APP_VERSION } from "@/lib/app-download";
import ContactDevelopers from "@/components/app/ContactDevelopers";

const ITEMS = [
  { href: "/dashboard", label: "My Dashboard", sub: "Applications and progress", icon: LayoutDashboard },
  { href: "/cv-builder", label: "CV Builder", sub: "ATS-ready CV in minutes", icon: FileText },
  { href: "/jobs", label: "Verified Jobs", sub: "Reviewed listings across Kenya", icon: Briefcase },
  { href: "/events", label: "Events", sub: "Career clinics and summits", icon: CalendarDays },
  { href: "/seller/dashboard", label: "Seller Dashboard", sub: "Manage your marketplace listings", icon: ShoppingBag },
  { href: "/seller/register", label: "Become a Seller", sub: "Sell books & learning materials", icon: ShoppingBag },
  { href: "/app/notifications", label: "Notifications", sub: "Updates and event alerts", icon: Bell },
  { href: "/profile", label: "My Profile", sub: "Account details", icon: User },
  { href: "/app/settings", label: "Settings", sub: "Notifications, theme, updates", icon: Settings },
  { href: "/download", label: "Get the App", sub: "Install on any device", icon: Download },
  { href: "/about", label: "About M-Ploy", sub: "Our mission and team", icon: Info },
];

const AppMore = () => {
  usePageTitle("More", { path: "/app/more" });
  return (
    <main className="min-h-screen bg-muted/40 pb-24">
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
        <h1 className="font-display text-2xl font-bold text-foreground">More</h1>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("mploy:open-coach"))}
          className="w-full bg-primary text-primary-foreground rounded-2xl p-4 flex items-center gap-3 text-left"
        >
          <Bot className="h-8 w-8" />
          <span className="flex-1">
            <span className="block font-bold">Ask the Career Coach</span>
            <span className="block text-sm opacity-90">CV tips, interview prep and job-search advice</span>
          </span>
          <ChevronRight className="h-5 w-5" />
        </button>
        <section className="grid grid-cols-2 gap-3" aria-label="Featured">
          <Link to="/kids" className="rounded-3xl bg-gradient-to-br from-sky-500 to-blue-600 text-white p-4 shadow-sm active:scale-[0.98] transition-transform">
            <Baby className="h-8 w-8" />
            <p className="font-display font-bold mt-2">Kids Learning Center</p>
            <p className="text-xs opacity-90 mt-0.5">Lessons & quizzes, parent PIN protected.</p>
          </Link>
          <Link to="/shop" className="rounded-3xl bg-gradient-to-br from-rose-500 to-orange-500 text-white p-4 shadow-sm active:scale-[0.98] transition-transform">
            <ShoppingBag className="h-8 w-8" />
            <p className="font-display font-bold mt-2">Marketplace</p>
            <p className="text-xs opacity-90 mt-0.5">Books from Kenyan sellers, Kid-Safe badges.</p>
          </Link>
        </section>
        <section className="bg-background rounded-2xl border border-border divide-y divide-border overflow-hidden">
          {ITEMS.map((item) => (
            <Link key={item.href} to={item.href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-muted/50">
              <span className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><item.icon className="h-5 w-5" /></span>
              <span className="flex-1">
                <span className="block font-medium text-sm text-foreground">{item.label}</span>
                <span className="block text-xs text-muted-foreground">{item.sub}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ))}
        </section>
        <ContactDevelopers />
        <p className="text-center text-xs text-muted-foreground">M-Ploy App v{APP_VERSION}</p>
      </div>
    </main>
  );
};

export default AppMore;
