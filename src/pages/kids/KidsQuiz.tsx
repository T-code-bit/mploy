import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Lightbulb,
  PartyPopper,
  RotateCcw,
  Timer,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useKidsMode } from "@/contexts/KidsModeContext";
import {
  fetchKidProfiles,
  fetchLearningModules,
  fetchQuiz,
  submitQuiz,
  type KidProfile,
  type QuizPayload,
  type QuizResult,
} from "@/lib/kids-api";
import {
  buildTutorTips,
  elapsedSeconds,
  formatCountdown,
  friendlyKidsError,
  isTimedQuiz,
  nextModuleInTier,
  remainingSeconds,
} from "@/lib/kids-learning";
import { KidsError, KidsLoading, KidsSignInPrompt } from "@/components/kids/KidsBits";

export const KidsQuiz = () => {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const { activeKidId } = useKidsMode();
  const [kid, setKid] = useState<KidProfile | null>(null);
  const [quiz, setQuiz] = useState<QuizPayload | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [nextModule, setNextModule] = useState<{ id: string; title: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const startedAtRef = useRef<number>(Date.now());
  const submittedRef = useRef(false);

  const load = useCallback(async () => {
    if (!user || !id) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setNextModule(null);
    setAnswers({});
    setTimedOut(false);
    submittedRef.current = false;
    try {
      const kids = await fetchKidProfiles(user.id);
      const active = kids.find((k) => k.id === activeKidId) ?? kids[0] ?? null;
      setKid(active);
      if (!active) {
        setError("Choose a learner on the Kids Center home page first, then open a quiz.");
        return;
      }
      const payload = await fetchQuiz(active.id, id);
      setQuiz(payload);
      startedAtRef.current = Date.now();
      setSecondsLeft(
        isTimedQuiz(payload.module.age_tier) ? payload.module.time_limit_seconds : null,
      );
    } catch (err) {
      setError(
        friendlyKidsError(
          err,
          "This quiz is locked or not available yet. Finish the lesson before it and score 90% to unlock it.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [activeKidId, id, user]);

  useEffect(() => {
    if (user) void load();
  }, [load, user]);

  const doSubmit = useCallback(
    async (auto: boolean) => {
      if (!kid || !quiz || submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setError(null);
      try {
        const payload = quiz.questions.map((q) => ({
          question_id: q.id,
          selected_option: answers[q.id] ?? "",
        }));
        const outcome = await submitQuiz(
          kid.id,
          quiz.module.id,
          payload,
          elapsedSeconds(startedAtRef.current, Date.now()),
        );
        setResult(outcome);
        if (auto) setTimedOut(true);
        if (outcome.passed) {
          if (outcome.next_module_id) {
            setNextModule({ id: outcome.next_module_id, title: outcome.next_module_title ?? "Next lesson" });
          } else {
            // Older RPC without next_module_id: derive from the module list.
            const modules = await fetchLearningModules().catch(() => []);
            const current = modules.find((m) => m.id === quiz.module.id);
            const next = current ? nextModuleInTier(current, modules) : null;
            setNextModule(next ? { id: next.id, title: next.title } : null);
          }
        }
        window.scrollTo({ top: 0 });
      } catch (err) {
        submittedRef.current = false;
        setError(friendlyKidsError(err, "We could not submit your quiz. Please try again."));
      } finally {
        setSubmitting(false);
      }
    },
    [answers, kid, quiz],
  );

  // Countdown for Medium/Hard; auto-submits when time runs out.
  const timeLimit = quiz && isTimedQuiz(quiz.module.age_tier) ? quiz.module.time_limit_seconds : null;
  useEffect(() => {
    if (!quiz || result || !timeLimit) return;
    const tick = () => {
      const left = remainingSeconds(timeLimit, startedAtRef.current, Date.now());
      setSecondsLeft(left);
      if (left === 0) void doSubmit(true);
    };
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [doSubmit, quiz, result, timeLimit]);

  const answeredCount = useMemo(
    () => (quiz ? quiz.questions.filter((q) => answers[q.id]).length : 0),
    [answers, quiz],
  );
  const tips = useMemo(
    () => (result && kid ? buildTutorTips(result.review, kid.age_tier, result.score_percent) : null),
    [kid, result],
  );

  if (authLoading) return <KidsLoading />;
  if (!user) return <KidsSignInPrompt />;
  if (loading) return <KidsLoading message="Getting your quiz ready…" />;
  if (error && !quiz) {
    return (
      <div className="space-y-4">
        <KidsError message={error} onRetry={() => void load()} />
        <p className="text-center">
          <Button asChild variant="ghost" className="min-h-11 rounded-full font-bold text-sky-800">
            <Link to="/kids">
              <ArrowLeft className="mr-2 h-5 w-5" aria-hidden="true" /> Back to my lessons
            </Link>
          </Button>
        </p>
      </div>
    );
  }
  if (!kid || !quiz) return <KidsError message="This quiz is not available right now." />;

  const easy = kid.age_tier === "easy";
  const allAnswered = answeredCount === quiz.questions.length && quiz.questions.length > 0;

  if (result && tips) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <section
          className={`rounded-[2rem] p-8 text-center shadow-sm ${
            result.passed ? "bg-gradient-to-r from-emerald-500 to-sky-600 text-white" : "bg-white"
          }`}
          aria-live="polite"
        >
          {result.passed ? (
            <PartyPopper className="mx-auto h-14 w-14" aria-hidden="true" />
          ) : (
            <ClipboardList className="mx-auto h-14 w-14 text-amber-500" aria-hidden="true" />
          )}
          <h1 className="mt-3 text-3xl font-extrabold">{tips.headline}</h1>
          <p className={`mt-2 text-lg font-semibold ${result.passed ? "text-emerald-50" : "text-slate-600"}`}>
            {kid.display_name}, you scored {result.score_percent}% ({result.correct_count} of {result.total_count} correct)
            {timedOut ? " — time ran out, so unanswered questions were marked as blank." : "."}
          </p>
          <p className={`mt-1 ${result.passed ? "text-emerald-50" : "text-slate-600"}`}>{tips.encouragement}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {result.passed && nextModule ? (
              <Button asChild className="min-h-14 rounded-full bg-amber-400 px-7 text-lg font-extrabold text-amber-950 hover:bg-amber-300">
                <Link to={`/kids/learn/${nextModule.id}`}>
                  Next lesson: {nextModule.title}
                  <ArrowRight className="ml-2 h-6 w-6" aria-hidden="true" />
                </Link>
              </Button>
            ) : result.passed ? (
              <Button asChild className="min-h-14 rounded-full bg-amber-400 px-7 text-lg font-extrabold text-amber-950 hover:bg-amber-300">
                <Link to="/kids">Back to my lessons</Link>
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  className="min-h-14 rounded-full px-7 text-lg font-extrabold"
                  onClick={() => void load()}
                >
                  <RotateCcw className="mr-2 h-6 w-6" aria-hidden="true" /> Try the quiz again
                </Button>
                <Button asChild variant="outline" className="min-h-14 rounded-full border-2 px-7 text-lg font-bold">
                  <Link to={`/kids/learn/${quiz.module.id}`}>Re-read the lesson</Link>
                </Button>
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="kids-tutor-heading" className="rounded-[2rem] border-4 border-violet-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 id="kids-tutor-heading" className="flex items-center gap-2 text-2xl font-extrabold text-violet-900">
            <Lightbulb className="h-7 w-7 text-violet-500" aria-hidden="true" /> Tutor Tips
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Friendly guidance based on your answers and the lesson explanations.
          </p>
          {tips.walkthroughs.length === 0 ? (
            <p className="mt-4 font-semibold text-emerald-700">
              Every answer was correct — there is nothing to fix. Amazing!
            </p>
          ) : (
            <ol className="mt-4 space-y-4">
              {tips.walkthroughs.map((item, index) => (
                <li key={index} className="rounded-2xl bg-violet-50 p-4">
                  <p className="font-bold text-slate-900">{item.prompt}</p>
                  <p className="mt-1 text-rose-700">
                    Your answer: <strong>{item.yourAnswer}</strong>
                  </p>
                  <p className="text-emerald-700">
                    Correct answer: <strong>{item.correctAnswer}</strong>
                  </p>
                  <p className="mt-2 text-slate-700">{item.explanation}</p>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-4 rounded-2xl bg-amber-50 p-4 font-semibold text-amber-900">{tips.nextStep}</p>
        </section>

        <section aria-labelledby="kids-review-heading" className="rounded-[2rem] bg-white p-6 shadow-sm sm:p-8">
          <h2 id="kids-review-heading" className="text-2xl font-extrabold text-slate-900">
            Your answers
          </h2>
          <ol className="mt-4 space-y-4">
            {result.review.map((item, index) => (
              <li key={item.question_id} className="rounded-2xl bg-slate-50 p-4">
                <p className="flex items-start gap-2 font-bold text-slate-900">
                  {item.is_correct ? (
                    <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-500" aria-hidden="true" />
                  )}
                  <span>
                    {index + 1}. {item.prompt}
                    <span className="sr-only">{item.is_correct ? " (correct)" : " (not correct)"}</span>
                  </span>
                </p>
                <p className="mt-2 pl-8 text-slate-700">
                  You chose: <strong>{item.selected_option?.trim() ? item.selected_option : "(no answer)"}</strong>
                  {!item.is_correct && (
                    <>
                      {" · "}Correct: <strong>{item.correct_option}</strong>
                    </>
                  )}
                </p>
                <p className="mt-1 pl-8 text-slate-600">{item.explanation}</p>
              </li>
            ))}
          </ol>
          <Button asChild variant="ghost" className="mt-6 min-h-11 rounded-full font-bold text-sky-800">
            <Link to="/kids">
              <ArrowLeft className="mr-2 h-5 w-5" aria-hidden="true" /> Back to my lessons
            </Link>
          </Button>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Button asChild variant="ghost" className="min-h-11 rounded-full font-bold text-sky-800">
        <Link to={`/kids/learn/${quiz.module.id}`}>
          <ArrowLeft className="mr-2 h-5 w-5" aria-hidden="true" /> Back to the lesson
        </Link>
      </Button>

      <header className="mt-2 rounded-[2rem] bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-extrabold uppercase tracking-widest text-sky-700">{quiz.module.subject} quiz</p>
        <h1 className="mt-1 text-3xl font-extrabold text-slate-900">{quiz.module.title}</h1>
        <p className="mt-2 text-slate-600">
          {kid.display_name}, answer all {quiz.questions.length} questions. Score 90% or more to unlock
          the next lesson.
        </p>
        {timeLimit ? (
          <p
            className={`mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-lg font-extrabold ${
              secondsLeft !== null && secondsLeft <= 30 ? "bg-rose-100 text-rose-700" : "bg-sky-100 text-sky-800"
            }`}
            role="timer"
            aria-label={`Time left ${secondsLeft !== null ? formatCountdown(secondsLeft) : ""}`}
          >
            <Timer className="h-6 w-6" aria-hidden="true" />
            {secondsLeft !== null ? formatCountdown(secondsLeft) : formatCountdown(timeLimit)}
          </p>
        ) : (
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-2 font-bold text-emerald-800">
            No timer — take your time!
          </p>
        )}
        <p className="mt-3 font-semibold text-slate-500" aria-live="polite">
          {answeredCount} of {quiz.questions.length} answered
        </p>
      </header>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 font-medium text-rose-700">
          {error}
        </p>
      )}

      {quiz.questions.length === 0 ? (
        <p className="mt-6 rounded-[2rem] bg-white p-6 text-slate-600">
          This quiz is being prepared. Please check back soon!
        </p>
      ) : (
        <form
          className="mt-6 space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (allAnswered) void doSubmit(false);
          }}
        >
          {quiz.questions.map((question, index) => (
            <fieldset key={question.id} className="rounded-[2rem] bg-white p-6 shadow-sm">
              <legend className={`float-left mb-4 w-full font-extrabold text-slate-900 ${easy ? "text-2xl" : "text-xl"}`}>
                {index + 1}. {question.prompt}
              </legend>
              <div className="clear-both grid gap-3">
                {question.options.map((option) => {
                  const selected = answers[question.id] === option;
                  return (
                    <label
                      key={option}
                      className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-4 px-4 py-3 font-semibold transition motion-reduce:transition-none ${
                        easy ? "text-xl" : "text-lg"
                      } ${
                        selected
                          ? "border-sky-500 bg-sky-50 text-sky-900"
                          : "border-slate-100 bg-slate-50 text-slate-700 hover:border-sky-200"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`question-${question.id}`}
                        value={option}
                        checked={selected}
                        onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))}
                        className="h-6 w-6 shrink-0 accent-sky-600"
                      />
                      {option}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}

          <Button
            type="submit"
            disabled={!allAnswered || submitting}
            className="min-h-14 w-full rounded-full text-lg font-extrabold"
          >
            {submitting
              ? "Marking your quiz…"
              : allAnswered
                ? "Finish and see my score"
                : `Answer ${quiz.questions.length - answeredCount} more question${quiz.questions.length - answeredCount === 1 ? "" : "s"}`}
          </Button>
        </form>
      )}
    </div>
  );
};

export default KidsQuiz;
