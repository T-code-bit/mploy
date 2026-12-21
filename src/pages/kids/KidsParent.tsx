import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, KeyRound, ShieldCheck, Trash2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useKidsMode } from "@/contexts/KidsModeContext";
import {
  deleteKidProfile,
  fetchKidProfiles,
  fetchLearningModules,
  fetchProgress,
  fetchQuizAttempts,
  hasParentPin,
  type KidProfile,
  type KidProgress,
  type LearningModule,
  type QuizAttempt,
} from "@/lib/kids-api";
import {
  formatCountdown,
  friendlyKidsError,
  masteredCount,
  resolveModuleStatus,
  tierLabel,
} from "@/lib/kids-learning";
import {
  CreateKidForm,
  KidAvatar,
  KidsError,
  KidsLoading,
  KidsSignInPrompt,
  ParentPinForm,
  Stars,
} from "@/components/kids/KidsBits";

const STATUS_LABEL: Record<string, string> = {
  locked: "Locked",
  unlocked: "Ready to start",
  in_progress: "In progress",
  mastered: "Mastered",
};

export const KidsParent = () => {
  const { user, loading: authLoading } = useAuth();
  const { activeKidId, setActiveKidId, authorizedParent, requestParentAccess } = useKidsMode();
  const [kids, setKids] = useState<KidProfile[]>([]);
  const [modules, setModules] = useState<LearningModule[]>([]);
  const [progress, setProgress] = useState<KidProgress[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [pinSet, setPinSet] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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
      const kidIds = kidRows.map((k) => k.id);
      const [progressRows, attemptRows] = await Promise.all([
        fetchProgress(kidIds),
        fetchQuizAttempts(kidIds),
      ]);
      setKids(kidRows);
      setModules(moduleRows);
      setPinSet(pin);
      setProgress(progressRows);
      setAttempts(attemptRows);
    } catch (err) {
      setError(friendlyKidsError(err, "We could not load the parent page. Please try again."));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user && authorizedParent) void load();
  }, [authorizedParent, load, user]);

  const moduleById = useMemo(() => new Map(modules.map((m) => [m.id, m])), [modules]);
  const kidById = useMemo(() => new Map(kids.map((k) => [k.id, k])), [kids]);

  const removeKid = async (kid: KidProfile) => {
    setDeletingId(kid.id);
    setError(null);
    try {
      await deleteKidProfile(kid.id);
      if (activeKidId === kid.id) setActiveKidId(null);
      setConfirmDeleteId(null);
      setNotice(`${kid.display_name}'s profile and learning records were deleted.`);
      await load();
    } catch (err) {
      setError(friendlyKidsError(err, "Could not delete that profile. Please try again."));
    } finally {
      setDeletingId(null);
    }
  };

  if (authLoading) return <KidsLoading />;
  if (!user) return <KidsSignInPrompt />;

  if (!authorizedParent) {
    return (
      <div className="mx-auto max-w-lg rounded-[2rem] bg-white p-8 text-center shadow-sm">
        <ShieldCheck className="mx-auto h-12 w-12 text-sky-600" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Parent check needed</h1>
        <p className="mt-2 text-slate-600">
          Enter your parent PIN to see scorecards, quiz history and PIN settings.
        </p>
        <Button
          type="button"
          className="mt-6 min-h-12 rounded-full px-7 text-base font-bold"
          onClick={requestParentAccess}
        >
          <KeyRound className="mr-2 h-5 w-5" aria-hidden="true" /> Enter parent PIN
        </Button>
      </div>
    );
  }

  if (loading) return <KidsLoading message="Loading parent scorecards…" />;
  if (error && kids.length === 0 && modules.length === 0) {
    return <KidsError message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="space-y-8">
      <header>
        <Button asChild variant="ghost" className="min-h-11 rounded-full font-bold text-sky-800">
          <Link to="/kids">
            <ArrowLeft className="mr-2 h-5 w-5" aria-hidden="true" /> Kids Center home
          </Link>
        </Button>
        <h1 className="mt-2 flex items-center gap-3 text-3xl font-extrabold text-slate-900">
          <ShieldCheck className="h-9 w-9 text-sky-600" aria-hidden="true" /> Parent page
        </h1>
        <p className="mt-1 max-w-2xl text-slate-600">
          Scorecards, lesson progress and quiz history for your children. Only your account can see
          this — child records are parent-owned and never shown to other families.
        </p>
        {notice && (
          <p role="status" className="mt-3 rounded-2xl bg-emerald-50 px-4 py-3 font-medium text-emerald-800">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 rounded-2xl bg-rose-50 px-4 py-3 font-medium text-rose-700">
            {error}
          </p>
        )}
      </header>

      <section aria-labelledby="parent-scorecards-heading">
        <h2 id="parent-scorecards-heading" className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
          <Trophy className="h-7 w-7 text-amber-500" aria-hidden="true" /> Scorecards
        </h2>
        {kids.length === 0 ? (
          <p className="mt-4 rounded-3xl bg-white p-6 text-slate-600">
            No learner profiles yet. Add your first child below.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {kids.map((kid) => {
              const rows = progress.filter((p) => p.kid_id === kid.id);
              const tierModules = modules
                .filter((m) => m.age_tier === kid.age_tier)
                .sort((a, b) => a.sort_order - b.sort_order);
              const mastered = masteredCount(rows);
              const totalAttempts = rows.reduce((sum, r) => sum + r.attempts_count, 0);
              const bestScores = rows.filter((r) => r.best_score > 0).map((r) => r.best_score);
              const averageBest = bestScores.length
                ? Math.round(bestScores.reduce((a, b) => a + b, 0) / bestScores.length)
                : null;
              return (
                <article key={kid.id} className="rounded-[2rem] bg-white p-6 shadow-sm ring-2 ring-sky-100">
                  <div className="flex items-center gap-3">
                    <KidAvatar avatarKey={kid.avatar_key} size="lg" />
                    <div className="flex-1">
                      <h3 className="text-xl font-extrabold text-slate-900">{kid.display_name}</h3>
                      <p className="text-sm font-semibold text-slate-500">
                        Age {kid.age} · {tierLabel[kid.age_tier]}
                      </p>
                    </div>
                    <Stars count={mastered} label={`${kid.display_name} has mastered ${mastered} lessons`} />
                  </div>
                  <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-2xl bg-sky-50 p-3">
                      <dt className="text-xs font-bold uppercase tracking-wide text-sky-700">Mastered</dt>
                      <dd className="text-xl font-extrabold text-slate-900">
                        {mastered}/{tierModules.length}
                      </dd>
                    </div>
                    <div className="rounded-2xl bg-amber-50 p-3">
                      <dt className="text-xs font-bold uppercase tracking-wide text-amber-700">Quiz tries</dt>
                      <dd className="text-xl font-extrabold text-slate-900">{totalAttempts}</dd>
                    </div>
                    <div className="rounded-2xl bg-emerald-50 p-3">
                      <dt className="text-xs font-bold uppercase tracking-wide text-emerald-700">Avg best</dt>
                      <dd className="text-xl font-extrabold text-slate-900">
                        {averageBest === null ? "—" : `${averageBest}%`}
                      </dd>
                    </div>
                  </dl>

                  <h4 className="mt-5 font-extrabold text-slate-900">Lesson progress</h4>
                  {tierModules.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">No lessons published for this level yet.</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-slate-100">
                      {tierModules.map((module) => {
                        const row = rows.find((p) => p.module_id === module.id);
                        const status = resolveModuleStatus(module, tierModules, row);
                        return (
                          <li key={module.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                            <span className="min-w-40 flex-1 font-semibold text-slate-800">{module.title}</span>
                            <span className="font-bold text-slate-500">{STATUS_LABEL[status]}</span>
                            <span className="text-slate-500">
                              {row && row.best_score > 0 ? `Best ${row.best_score}%` : "No score yet"}
                              {row && row.attempts_count > 0
                                ? ` · ${row.attempts_count} ${row.attempts_count === 1 ? "try" : "tries"}`
                                : ""}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    {confirmDeleteId === kid.id ? (
                      <div className="rounded-2xl bg-rose-50 p-4">
                        <p className="font-semibold text-rose-900">
                          Delete {kid.display_name}'s profile? Their progress and quiz history will be
                          permanently deleted too.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="destructive"
                            className="min-h-11 rounded-full font-bold"
                            disabled={deletingId === kid.id}
                            onClick={() => void removeKid(kid)}
                          >
                            {deletingId === kid.id ? "Deleting…" : "Yes, delete profile"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-11 rounded-full font-bold"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Keep profile
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-11 rounded-full font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => setConfirmDeleteId(kid.id)}
                      >
                        <Trash2 className="mr-2 h-5 w-5" aria-hidden="true" />
                        Remove {kid.display_name}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="parent-history-heading" className="rounded-[2rem] bg-white p-6 shadow-sm sm:p-8">
        <h2 id="parent-history-heading" className="text-2xl font-extrabold text-slate-900">
          Recent quiz history
        </h2>
        {attempts.length === 0 ? (
          <p className="mt-3 text-slate-600">No quizzes submitted yet. Results will appear here.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {attempts.map((attempt) => (
              <li key={attempt.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="min-w-36 font-bold text-slate-900">
                  {kidById.get(attempt.kid_id)?.display_name ?? "Learner"}
                </span>
                <span className="min-w-48 flex-1 text-slate-700">
                  {moduleById.get(attempt.module_id)?.title ?? "Lesson quiz"}
                </span>
                <span
                  className={`rounded-full px-3 py-1 font-extrabold ${
                    attempt.score_percent >= 90 ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {attempt.score_percent}%
                </span>
                <span className="text-sm text-slate-500">
                  {new Date(attempt.submitted_at).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                  {attempt.duration_seconds > 0 && ` · ${formatCountdown(attempt.duration_seconds)}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="parent-pin-heading" className="rounded-[2rem] bg-white p-6 shadow-sm sm:p-8">
          <h2 id="parent-pin-heading" className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <KeyRound className="h-7 w-7 text-amber-500" aria-hidden="true" />
            {pinSet ? "Change parent PIN" : "Set parent PIN"}
          </h2>
          <p className="mb-5 mt-2 text-slate-600">
            {pinSet
              ? "Changing the PIN needs your current PIN. If you have forgotten it, contact M-Ploy support from your account email — there is no master code."
              : "Set a PIN so children cannot leave the Kids Center or open this page without you."}
          </p>
          <ParentPinForm hasPin={pinSet === true} onDone={() => setPinSet(true)} />
        </section>

        <section aria-labelledby="parent-add-heading" className="rounded-[2rem] bg-white p-6 shadow-sm sm:p-8">
          <h2 id="parent-add-heading" className="text-2xl font-extrabold text-slate-900">
            Add a child learner
          </h2>
          <p className="mb-5 mt-2 text-slate-600">
            We only store a nickname, age, avatar choice and learning progress.
          </p>
          <CreateKidForm
            onCreated={(kid) => {
              setNotice(`${kid.display_name} was added to the Kids Learning Center.`);
              void load();
            }}
          />
        </section>
      </div>
    </div>
  );
};

export default KidsParent;
