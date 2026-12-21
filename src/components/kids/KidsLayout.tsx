import { useEffect, useState, type ReactNode } from "react";
import { Link, Outlet } from "react-router-dom";
import { GraduationCap, Home, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useKidsMode } from "@/contexts/KidsModeContext";
import { fetchKidProfiles, type KidProfile } from "@/lib/kids-api";
import { KidAvatar } from "@/components/kids/KidsBits";
import { FestiveFooterGreeting, FestiveLights } from "@/components/FestiveSeason";
import { isAppMode } from "@/lib/app-shell";

/**
 * Walled-garden shell for /kids/**. Renders NO adult navigation,
 * footer, chat widget, promos or external links — the coordinator
 * hides those in App.tsx by route, and this layout never adds them.
 * Leaving (Exit) and the parent page both go through the PIN gate in
 * KidsModeContext.
 */
export const KidsLayout = ({ children }: { children?: ReactNode }) => {
  const { user } = useAuth();
  const { activeKidId, requestExit, requestParentAccess } = useKidsMode();
  const [activeKid, setActiveKid] = useState<KidProfile | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!user || !activeKidId) {
      setActiveKid(null);
      return;
    }
    fetchKidProfiles(user.id)
      .then((kids) => {
        if (!cancelled) setActiveKid(kids.find((k) => k.id === activeKidId) ?? null);
      })
      .catch(() => {
        if (!cancelled) setActiveKid(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeKidId, user]);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-sky-100 via-amber-50 to-emerald-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b-4 border-amber-300 bg-white/95 backdrop-blur">
        <FestiveLights />
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Link
            to="/kids"
            className="flex min-h-11 items-center gap-2 rounded-full pr-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300"
            aria-label="Kids Learning Center home"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-600 text-white">
              <GraduationCap className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-lg font-extrabold tracking-tight text-sky-800">
                M-Ploy Kids
              </span>
              <span className="block text-xs font-bold uppercase tracking-widest text-amber-600">
                Learning Center
              </span>
            </span>
          </Link>

          <nav aria-label="Kids Center" className="ml-1 hidden sm:block">
            <Button asChild variant="ghost" className="min-h-11 rounded-full text-base font-bold text-sky-800">
              <Link to="/kids">
                <Home className="mr-2 h-5 w-5" aria-hidden="true" />
                My Lessons
              </Link>
            </Button>
          </nav>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {activeKid && (
              <span className="flex items-center gap-2 rounded-full bg-amber-100 py-1 pl-1 pr-4 font-bold text-amber-900">
                <KidAvatar avatarKey={activeKid.avatar_key} size="sm" />
                {activeKid.display_name}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-full border-2 border-sky-300 font-bold text-sky-800"
              onClick={requestParentAccess}
            >
              <Lock className="mr-2 h-5 w-5" aria-hidden="true" />
              Parent
            </Button>
            <Button
              type="button"
              className="min-h-11 rounded-full bg-rose-500 font-bold text-white hover:bg-rose-600"
              onClick={() => requestExit(isAppMode() ? "/app/more" : "/")}
            >
              <Lock className="mr-2 h-5 w-5" aria-hidden="true" />
              Exit
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">{children ?? <Outlet />}</main>

      <footer className="border-t-2 border-sky-100 bg-white/80 py-4">
        <p className="px-4 text-center text-sm font-medium text-slate-500">
          A safe place to learn and grow. No ads, no chats, no outside links — just lessons.
        </p>
        <FestiveFooterGreeting className="mt-1 px-4" />
      </footer>
    </div>
  );
};

export default KidsLayout;
