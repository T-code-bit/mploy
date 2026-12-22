import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  Play,
  Plus,
  Sparkles,
  Timer,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useKidsMode } from "@/contexts/KidsModeContext";
import {
  fetchKidProfiles,
  fetchLearningModules,
  fetchProgress,
  hasParentPin,
  type KidProfile,
  type KidProgress,
  type LearningModule,
} from "@/lib/kids-api";
import {
  AGE_TIERS,
  badgesFor,
  formatCountdown,
  friendlyKidsError,
  masteredCount,
  resolveModuleStatus,
  selectResume,
  tierFocus,
  tierLabel,
  type AgeTier,
  type ModuleStatus,
} from "@/lib/kids-learning";
import KidsPlayground from "@/components/kids/KidsPlayground";
import { CreateKidForm, KidAvatar, KidsError, KidsLoading, KidsSignInPrompt, ParentPinForm, Stars } from "@/components/kids/KidsBits";

const STATUS_UI: Record<ModuleStatus, { label: string; classes: string }> = {
  locked: { label: "Locked", classes: "bg-slate-100 text-slate-500" },
  unlocked: { label: "Ready to start", classes: "bg-sky-100 text-sky-800" },
  in_progress: { label: "In progress", classes: "bg-amber-100 text-amber-800" },
  mastered: { label: "Mastered", classes: "bg-emerald-100 text-emerald-800" },
};

export const KidsHub = () => {
  const { user, loading: authLoading } = useAuth();
  const { activeKidId, setActiveKidId, requestKidSwitch, requestAddLearner } = useKidsMode();
  const [kids, setKids] = useState<KidProfile[]>([]);
  const [modules, setModules] = useState<LearningModule[]>([]);
  const [progress, setProgress] = useState<KidProgress[]>([]);
  const [pinSet, setPinSet] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [kidRows, moduleRows, pin] = await Promise.all([
        fetchKidProfiles(user.id),
        fetchLearningModules(),
        hasParentPin(),
      ]);
      setKids(kidRows);
      setModules(moduleRows);
      setPinSet(pin);
      setProgress(await fetchProgress(kidRows.map((k) => k.id)));
      if (kidRows.length > 0 && !kidRows.some((k) => k.id === activeKidId)) {
        setActiveKidId(kidRows[0].id);
      }
      if (kidRows.length === 0) setShowCreate(true);
    } catch (err) {
      setError(friendlyKidsError(err, "We could not load the Kids Learning Center. Please try again."));
    } finally {
      setLoading(false);
    }
    // activeKidId intentionally read once per load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setActiveKidId, user]);

  useEffect(() => {
    if (user) void load();
  }, [load, user]);

  const activeKid = kids.find((k) => k.id === activeKidId) ?? kids[0] ?? null;
  const tierModules = useMemo(
    () =>
      activeKid
        ? modules.filter((m) => m.age_tier === activeKid.age_tier).sort((a, b) => a.sort_order - b.sort_order)
        : [],
    [activeKid, modules],
  );
  const kidProgress = useMemo(
    () => (activeKid ? progress.filter((p) => p.kid_id === activeKid.id) : []),
    [activeKid, progress],
  );
  const progressByModule = useMemo(
    () => new Map(kidProgress.map((p) => [p.module_id, p])),
    [kidProgress],
  );
  const resume = useMemo(() => selectResume(tierModules, kidProgress), [kidProgress, tierModules]);
  const mastered = masteredCount(kidProgress);
  const badges = badgesFor(mastered, tierModules.length);

  if (authLoading) return <KidsLoading />;
  if (!user) return <KidsSignInPrompt />;
  if (loading) return <KidsLoading />;
  if (error) return <KidsError message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-8">
      <section className="rounded-[2rem] bg-gradient-to-r from-sky-600 to-emerald-500 p-6 text-white shadow-md sm:p-8">
        <p className="flex items-center gap-2 font-bold uppercase tracking-widest text-sky-100">
          <Sparkles className="h-5 w-5" aria-hidden="true" /> Welcome to the Learning Center
        </p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">
          {activeKid ? `Hello, ${activeKid.display_name}! Ready to learn?` : "Hello, superstar!"}
        </h1>
        <p className="mt-2 max-w-2xl text-sky-50">
          Read a lesson, take its quiz, and score 90% or more to unlock the next adventure.
        </p>
        {activeKid && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-white/20 px-4 py-1.5 font-bold">
              {tierLabel[activeKid.age_tier]}
            </span>
            <span className="flex items-center gap-2 rounded-full bg-white px-4 py-1.5">
              <Stars count={mastered} label={`${mastered} lessons mastered`} />
              <span className="font-bold text-amber-700">lessons mastered</span>
            </span>
          </div>
        )}
        <KidsPlayground />
      </section>

      {pinSet === false && (
        <section
          aria-labelledby="kids-pin-heading"
          className="rounded-[2rem] border-4 border-amber-300 bg-white p-6 shadow-sm sm:p-8"
        >
          <h2 id="kids-pin-heading" className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <KeyRound className="h-7 w-7 text-amber-500" aria-hidden="true" />
            Parent: set your exit PIN first
          </h2>
          <p className="mb-5 mt-2 max-w-2xl text-slate-600">
            The PIN keeps children inside the Kids Learning Center: once a learner is added it is needed to switch profiles, add a learner, exit, and open the parent page. Set it now, before your child starts learning.
          </p>
          <div className="max-w-md">
            <ParentPinForm hasPin={false} onDone={() => setPinSet(true)} />
          </div>
        </section>
      )}

      <section aria-labelledby="kids-switcher-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="kids-switcher-heading" className="text-2xl font-extrabold text-slate-900">
            Who is learning today?
          </h2>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 rounded-full border-2 border-sky-300 font-bold text-sky-800"
            onClick={() => (showCreate ? setShowCreate(false) : requestAddLearner(() => setShowCreate(true)))}
            aria-expanded={showCreate}
          >
            {activeKidId ? <Lock className="mr-2 h-5 w-5" aria-hidden="true" /> : <Plus className="mr-2 h-5 w-5" aria-hidden="true" />}
            Add a learner
          </Button>
        </div>

        {activeKidId && kids.length > 0 && (
          <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-500">
            <Lock className="h-4 w-4" aria-hidden="true" />
            Switching profiles, adding a learner, and exiting need the parent PIN.
          </p>
        )}

        {kids.length === 0 && !showCreate && (
          <p className="mt-4 rounded-3xl bg-white p-6 text-slate-600">
            No learner profiles yet. A parent can add the first one.
          </p>
        )}

        {kids.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-3" aria-label="Learner profiles">
            {kids.map((kid) => {
              const selected = activeKid?.id === kid.id;
              const kidMastered = masteredCount(progress.filter((p) => p.kid_id === kid.id));
              return (
                <li key={kid.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => requestKidSwitch(kid.id, kid.display_name)}
                    className={`flex min-h-16 items-center gap-3 rounded-3xl px-4 py-3 text-left transition motion-reduce:transition-none ${
                      selected
                        ? "bg-sky-600 text-white shadow-md ring-4 ring-sky-300"
                        : "bg-white text-slate-800 ring-2 ring-sky-100 hover:ring-sky-300"
                    }`}
                  >
                    <KidAvatar avatarKey={kid.avatar_key} />
                    <span>
                      <span className="block text-lg font-extrabold leading-tight">{kid.display_name}</span>
                      <span className={`block text-sm font-semibold ${selected ? "text-sky-100" : "text-slate-500"}`}>
                        Age {kid.age} · {tierLabel[kid.age_tier]}
                      </span>
                    </span>
                    <Stars count={kidMastered} label={`${kid.display_name} has mastered ${kidMastered} lessons`} />
                    {!selected && activeKidId && (
                      <Lock className="h-5 w-5 text-slate-400" aria-label="Parent PIN needed to switch" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {showCreate && (
          <div className="mt-4 max-w-xl rounded-[2rem] border-2 border-sky-200 bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-xl font-extrabold text-slate-900">Add a child learner</h3>
            {pinSet === false ? (
              <p className="rounded-2xl bg-amber-50 p-4 font-medium text-amber-900">
                Please set the parent PIN above first, so the exit gate can protect your child.
              </p>
            ) : (
              <CreateKidForm
                onCreated={(kid) => {
                  setKids((current) => [...current, kid]);
                  setActiveKidId(kid.id);
                  setShowCreate(false);
                  void load();
                }}
              />
            )}
          </div>
        )}
      </section>

      {activeKid && resume && (
        <section
          aria-labelledby="kids-resume-heading"
          className="flex flex-wrap items-center gap-4 rounded-[2rem] border-4 border-emerald-300 bg-white p-6 shadow-sm"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Play className="h-7 w-7" aria-hidden="true" />
          </span>
          <div className="min-w-52 flex-1">
            <h2 id="kids-resume-heading" className="text-xl font-extrabold text-slate-900">
              Pick up where you left off
            </h2>
            <p className="text-slate-600">
              {resume.module.title} · {resume.module.subject}
              {resume.progress.best_score > 0 && ` · best score ${resume.progress.best_score}%`}
            </p>
          </div>
          <Button asChild className="min-h-12 rounded-full bg-emerald-600 px-6 text-base font-bold hover:bg-emerald-700">
            <Link to={`/kids/learn/${resume.module.id}`}>Continue lesson</Link>
          </Button>
        </section>
      )}

      {activeKid && (
        <section aria-labelledby="kids-badges-heading">
          <h2 id="kids-badges-heading" className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <Trophy className="h-7 w-7 text-amber-500" aria-hidden="true" /> {activeKid.display_name}'s badges
          </h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {badges.map((badge) => (
              <li
                key={badge.key}
                className={`flex items-center gap-2 rounded-full px-4 py-2 font-bold ${
                  badge.earned ? "bg-amber-200 text-amber-900" : "bg-white text-slate-400 ring-1 ring-slate-200"
                }`}
              >
                <Award className="h-5 w-5" aria-hidden="true" />
                {badge.label}
                {badge.earned ? <span className="sr-only">(earned)</span> : <span className="sr-only">(not earned yet)</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="kids-tiers-heading">
        <h2 id="kids-tiers-heading" className="text-2xl font-extrabold text-slate-900">
          Learning levels
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {AGE_TIERS.map((tier: AgeTier) => {
            const count = modules.filter((m) => m.age_tier === tier).length;
            const isActiveTier = activeKid?.age_tier === tier;
            return (
              <article
                key={tier}
                className={`rounded-[2rem] p-5 ${
                  isActiveTier ? "bg-sky-600 text-white shadow-md" : "bg-white text-slate-700 ring-2 ring-sky-100"
                }`}
                aria-current={isActiveTier ? "true" : undefined}
              >
                <h3 className="text-lg font-extrabold">{tierLabel[tier]}</h3>
                <p className={`mt-1 text-sm ${isActiveTier ? "text-sky-100" : "text-slate-500"}`}>{tierFocus[tier]}</p>
                <p className="mt-3 font-bold">
                  {count} {count === 1 ? "lesson" : "lessons"}
                  {tier === "easy" ? " · untimed quizzes" : " · timed quizzes"}
                </p>
                {isActiveTier && <p className="mt-1 text-sm font-semibold text-sky-100">This is {activeKid?.display_name}'s level</p>}
              </article>
            );
          })}
        </div>
      </section>

      {activeKid && (
        <section aria-labelledby="kids-modules-heading">
          <h2 id="kids-modules-heading" className="text-2xl font-extrabold text-slate-900">
            {activeKid.display_name}'s lessons
          </h2>
          {tierModules.length === 0 ? (
            <p className="mt-4 rounded-3xl bg-white p-6 text-slate-600">
              Lessons for this level are being prepared. Please check back soon!
            </p>
          ) : (
            <ol className="mt-4 grid gap-4 sm:grid-cols-2">
              {tierModules.map((module, index) => {
                const row = progressByModule.get(module.id);
                const status = resolveModuleStatus(module, tierModules, row);
                const ui = STATUS_UI[status];
                const locked = status === "locked";
                return (
                  <li
                    key={module.id}
                    className={`flex flex-col rounded-[2rem] bg-white p-6 shadow-sm ring-2 ${
                      status === "mastered" ? "ring-emerald-300" : locked ? "ring-slate-100" : "ring-sky-100"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 font-extrabold text-sky-800">
                        {index + 1}
                      </span>
                      <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${ui.classes}`}>
                        {status === "locked" && <Lock className="h-4 w-4" aria-hidden="true" />}
                        {status === "mastered" && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                        {ui.label}
                      </span>
                    </div>
                    <h3 className="mt-4 text-xl font-extrabold text-slate-900">{module.title}</h3>
                    <p className="text-sm font-bold uppercase tracking-wide text-sky-700">{module.subject}</p>
                    <p className="mt-2 flex-1 text-slate-600">{module.description}</p>
                    <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-slate-500">
                      <span className="flex items-center gap-1">
                        {module.time_limit_seconds ? (
                          <>
                            <Timer className="h-4 w-4" aria-hidden="true" /> Quiz time {formatCountdown(module.time_limit_seconds)}
                          </>
                        ) : (
                          <>
                            <Clock className="h-4 w-4" aria-hidden="true" /> Untimed quiz
                          </>
                        )}
                      </span>
                      {row && row.best_score > 0 && <span>Best score {row.best_score}%</span>}
                      {row && row.attempts_count > 0 && (
                        <span>
                          {row.attempts_count} {row.attempts_count === 1 ? "try" : "tries"}
                        </span>
                      )}
                    </p>
                    {locked ? (
                      <p className="mt-4 rounded-2xl bg-slate-50 px-4 py-3 text-sm font-medium text-slate-500">
                        Score 90% or more on the lesson before this one to unlock it.
                      </p>
                    ) : (
                      <Button
                        asChild
                        className="mt-4 min-h-12 rounded-full text-base font-bold"
                        variant={status === "mastered" ? "outline" : "default"}
                      >
                        <Link to={`/kids/learn/${module.id}`}>
                          <BookOpen className="mr-2 h-5 w-5" aria-hidden="true" />
                          {status === "mastered" ? "Read again" : status === "in_progress" ? "Continue" : "Start lesson"}
                        </Link>
                      </Button>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      )}
    </div>
  );
};

export default KidsHub;
