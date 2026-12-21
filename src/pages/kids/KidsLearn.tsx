import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, CheckCircle2, ClipboardList, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useKidsMode } from "@/contexts/KidsModeContext";
import {
  fetchKidProfiles,
  fetchLearningModules,
  fetchModuleById,
  fetchProgress,
  saveCheckpoint,
  type KidProfile,
  type LearningModule,
} from "@/lib/kids-api";
import { friendlyKidsError, parseLesson, resolveModuleStatus } from "@/lib/kids-learning";
import { KidsError, KidsLoading, KidsSignInPrompt } from "@/components/kids/KidsBits";

const scrollPercent = (): number => {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  if (max <= 0) return 100;
  return Math.min(100, Math.max(0, Math.round((window.scrollY / max) * 100)));
};

export const KidsLearn = () => {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const { activeKidId } = useKidsMode();
  const [kid, setKid] = useState<KidProfile | null>(null);
  const [module, setModule] = useState<LearningModule | null>(null);
  const [locked, setLocked] = useState(false);
  const [wrongTier, setWrongTier] = useState(false);
  const [savedPercent, setSavedPercent] = useState(0);
  const [readPercent, setReadPercent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const lastSavedRef = useRef(-1);
  const percentRef = useRef(0);

  useEffect(() => {
    if (!user || !id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [kids, moduleRow, allModules] = await Promise.all([
          fetchKidProfiles(user.id),
          fetchModuleById(id),
          fetchLearningModules(),
        ]);
        if (cancelled) return;
        const active = kids.find((k) => k.id === activeKidId) ?? kids[0] ?? null;
        setKid(active);
        setModule(moduleRow);
        if (!moduleRow) {
          setError("We could not find that lesson.");
          return;
        }
        if (!active) return;
        if (moduleRow.age_tier !== active.age_tier) {
          setWrongTier(true);
          return;
        }
        const tierModules = allModules.filter((m) => m.age_tier === active.age_tier);
        const rows = await fetchProgress([active.id]);
        if (cancelled) return;
        const row = rows.find((p) => p.module_id === moduleRow.id);
        setLocked(resolveModuleStatus(moduleRow, tierModules, row) === "locked");
        const checkpoint = (row?.checkpoint ?? {}) as { scrollPercent?: number };
        const percent =
          typeof checkpoint.scrollPercent === "number"
            ? Math.min(100, Math.max(0, checkpoint.scrollPercent))
            : Math.min(100, Math.max(0, row?.last_position ?? 0));
        setSavedPercent(percent);
        lastSavedRef.current = percent;
      } catch (err) {
        if (!cancelled) {
          setError(friendlyKidsError(err, "We could not load this lesson. Please try again."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeKidId, id, user]);

  const persist = useCallback(
    (percent: number) => {
      if (!kid || !module || locked || wrongTier) return;
      if (percent === lastSavedRef.current) return;
      lastSavedRef.current = percent;
      saveCheckpoint(kid.id, module.id, percent, {
        scrollPercent: percent,
        savedAt: new Date().toISOString(),
      }).catch(() => {
        // Checkpointing is best-effort; reading must never be blocked.
        lastSavedRef.current = -1;
      });
    },
    [kid, locked, module, wrongTier],
  );

  // Heartbeat + visibility + unmount checkpoint saves.
  useEffect(() => {
    if (!kid || !module || locked || wrongTier) return;
    const onScroll = () => {
      const percent = scrollPercent();
      percentRef.current = percent;
      setReadPercent(percent);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const heartbeat = window.setInterval(() => persist(percentRef.current), 15_000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") persist(scrollPercent());
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      persist(percentRef.current);
      window.removeEventListener("scroll", onScroll);
      window.clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [kid, locked, module, persist, wrongTier]);

  const blocks = useMemo(() => parseLesson(module?.lesson_content ?? ""), [module]);

  const resumeReading = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: (savedPercent / 100) * max, behavior: reduceMotion ? "auto" : "smooth" });
  };

  if (authLoading) return <KidsLoading />;
  if (!user) return <KidsSignInPrompt />;
  if (loading) return <KidsLoading message="Opening your lesson…" />;
  if (error) return <KidsError message={error} />;

  if (!kid) {
    return (
      <KidsError message="Choose a learner on the Kids Center home page first, then open a lesson." />
    );
  }
  if (!module) return <KidsError message="We could not find that lesson." />;

  if (wrongTier || locked) {
    return (
      <div className="mx-auto max-w-lg rounded-[2rem] bg-white p-8 text-center shadow-sm">
        <Lock className="mx-auto h-12 w-12 text-slate-400" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">This lesson is locked</h1>
        <p className="mt-2 text-slate-600">
          {wrongTier
            ? `This lesson is for a different age level. ${kid.display_name}'s lessons are on the home page.`
            : "Score 90% or more on the lesson before this one to unlock it. You can do it!"}
        </p>
        <Button asChild className="mt-6 min-h-12 rounded-full px-6 text-base font-bold">
          <Link to="/kids">Back to my lessons</Link>
        </Button>
      </div>
    );
  }

  const easy = kid.age_tier === "easy";

  return (
    <article className="mx-auto max-w-3xl">
      <div className="sticky top-[76px] z-30 -mx-1 rounded-full bg-white/95 px-4 py-2 shadow-sm ring-1 ring-sky-100">
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-sky-800" aria-hidden="true">
            Reading {readPercent}%
          </span>
          <div
            className="h-3 flex-1 overflow-hidden rounded-full bg-sky-100"
            role="progressbar"
            aria-label="Lesson reading progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={readPercent}
          >
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width] motion-reduce:transition-none"
              style={{ width: `${readPercent}%` }}
            />
          </div>
          <Button asChild size="sm" className="min-h-11 rounded-full font-bold">
            <Link to={`/kids/quiz/${module.id}`}>
              <ClipboardList className="mr-1.5 h-4 w-4" aria-hidden="true" /> Quiz
            </Link>
          </Button>
        </div>
      </div>

      <Button asChild variant="ghost" className="mt-4 min-h-11 rounded-full font-bold text-sky-800">
        <Link to="/kids">
          <ArrowLeft className="mr-2 h-5 w-5" aria-hidden="true" /> My lessons
        </Link>
      </Button>

      <header className="mt-2 rounded-[2rem] bg-white p-6 shadow-sm sm:p-8">
        <p className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-widest text-sky-700">
          <BookOpen className="h-5 w-5" aria-hidden="true" /> {module.subject}
        </p>
        <h1 className={`mt-2 font-extrabold text-slate-900 ${easy ? "text-4xl" : "text-3xl"}`}>{module.title}</h1>
        <p className={`mt-2 text-slate-600 ${easy ? "text-xl" : "text-lg"}`}>{module.description}</p>
        {savedPercent > 5 && savedPercent < 95 && (
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-emerald-50 p-4">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
            <p className="flex-1 font-semibold text-emerald-900">
              Welcome back, {kid.display_name}! You stopped at about {savedPercent}% of this lesson.
            </p>
            <Button type="button" className="min-h-11 rounded-full bg-emerald-600 font-bold hover:bg-emerald-700" onClick={resumeReading}>
              Continue reading
            </Button>
          </div>
        )}
      </header>

      <div className={`mt-6 space-y-5 rounded-[2rem] bg-white p-6 shadow-sm sm:p-8 ${easy ? "text-xl leading-relaxed" : "text-lg leading-relaxed"}`}>
        {blocks.length === 0 && <p className="text-slate-600">This lesson is being prepared. Please check back soon!</p>}
        {blocks.map((block, index) => {
          if (block.kind === "heading") {
            return (
              <h2 key={index} className={`pt-2 font-extrabold text-sky-800 ${easy ? "text-3xl" : "text-2xl"}`}>
                {block.text}
              </h2>
            );
          }
          if (block.kind === "list") {
            return (
              <ul key={index} className="list-disc space-y-2 pl-7 marker:text-amber-500">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>{item}</li>
                ))}
              </ul>
            );
          }
          return <p key={index}>{block.text}</p>;
        })}
      </div>

      <section className="mt-6 rounded-[2rem] bg-gradient-to-r from-amber-400 to-orange-400 p-6 text-center shadow-sm sm:p-8">
        <h2 className="text-2xl font-extrabold text-amber-950">Finished reading?</h2>
        <p className="mx-auto mt-2 max-w-md font-medium text-amber-900">
          Take the quiz and score 90% or more to master this lesson and unlock the next one.
          {module.time_limit_seconds
            ? " This quiz is timed, so find a quiet spot first."
            : " Take your time — this quiz has no timer."}
        </p>
        <Button asChild className="mt-5 min-h-14 rounded-full bg-sky-700 px-8 text-lg font-extrabold text-white hover:bg-sky-800">
          <Link to={`/kids/quiz/${module.id}`}>
            <ClipboardList className="mr-2 h-6 w-6" aria-hidden="true" /> Take the quiz
          </Link>
        </Button>
      </section>
    </article>
  );
};

export default KidsLearn;
