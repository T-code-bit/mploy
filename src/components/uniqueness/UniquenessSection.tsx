import { Link } from "react-router-dom";
import {
  ShieldCheck, Users, Trophy, Building2, MessageCircle, Map as MapIcon,
  Mic, ChevronRight,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { TrustScoreCard } from "./TrustScore";

const FEATURES = [
  { href: "/counties", icon: MapIcon, title: "Jobs in all 47 counties", text: "Explore live listings county by county, from Nairobi to Turkana.", tone: "bg-teal-500/10 text-teal-700" },
  { href: "/mock-interview", icon: Mic, title: "AI mock interviews EN / SW", text: "Practise out loud in English or Kiswahili and get scored feedback.", tone: "bg-violet-500/10 text-violet-700" },
  { href: "/family", icon: Users, title: "Family account", text: "Your job search, Academy progress and your children's learning in one household view.", tone: "bg-sky-500/10 text-sky-700" },
  { href: "/success", icon: Trophy, title: "Success Wall", text: "Real certificates, hires and member stories — approved by our team, never invented.", tone: "bg-amber-500/10 text-amber-700" },
  { href: "/employers", icon: Building2, title: "Verified employers", text: "Employers whose listings passed verification carry a badge you can check.", tone: "bg-indigo-500/10 text-indigo-700" },
  { href: "/profile", icon: MessageCircle, title: "WhatsApp job alerts", text: "Opt in by county and category; share any job to WhatsApp in one tap.", tone: "bg-emerald-500/10 text-emerald-700" },
];

/** Home hub for the uniqueness suite (+ own Trust Score when signed in). */
export const UniquenessSection = () => {
  const { user } = useAuth();
  return (
    <section aria-label="Only on M-Ploy" className="bg-muted/40 py-14 sm:py-16">
      <div className="container mx-auto px-4">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary">
          <ShieldCheck className="h-4 w-4" /> Only on M-Ploy
        </p>
        <h2 className="max-w-2xl font-display text-3xl font-bold tracking-tight text-foreground">
          Built for Kenya: trust you can see, family included
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          A Trust Score from your real activity, jobs mapped across all 47 counties,
          mock interviews in English and Kiswahili, and a household view that links
          your career with your children's learning.
        </p>
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {user && (
            <div className="lg:row-span-2">
              <TrustScoreCard userId={user.id} compact />
            </div>
          )}
          <div className={`grid gap-4 sm:grid-cols-2 ${user ? "lg:col-span-2" : "lg:col-span-3 lg:grid-cols-3"}`}>
            {FEATURES.map((f) => (
              <Link key={f.href + f.title} to={f.href}
                className="group rounded-2xl border border-border bg-card p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lg">
                <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${f.tone}`}>
                  <f.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-3 font-display font-bold leading-snug text-foreground">{f.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{f.text}</p>
                <span className="mt-3 inline-flex items-center text-xs font-bold text-primary">
                  Open <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
