import { useEffect, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Lightbulb,
  ListChecks,
  Lock,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { CourseProgressBar } from "@/components/academy/AcademyBits";
import usePageTitle from "@/hooks/usePageTitle";
import useAcademyProgress from "@/hooks/useAcademyProgress";
import useScrollRestoration from "@/hooks/useScrollRestoration";
import { useAuth } from "@/contexts/AuthContext";
import { SUBSCRIPTION_TIERS } from "@/lib/subscription";
import {
  ACADEMY_COURSES,
  courseProgress,
  findCourse,
  findLesson,
  lessonKey,
  unlockedLessonKeys,
} from "@/lib/academy";
import { rememberScrollPosition, requestScrollRestore } from "@/lib/scroll-restore";

const AcademyLesson = () => {
  const { courseId, lessonId } = useParams<{ courseId: string; lessonId: string }>();
  const course = findCourse(courseId);
  const found = course ? findLesson(course, lessonId) : null;
  const routeKey = `/academy/${courseId ?? ""}/${lessonId ?? ""}`;
  // Forward navigation focuses the lesson heading; ScrollToTop starts at top.
  useScrollRestoration(routeKey);

  const { completed, toggle, recordVisit } = useAcademyProgress();
  const { subscriptionTier } = useAuth();
  const maxLessons = SUBSCRIPTION_TIERS[subscriptionTier].limits.academyLessons;
  const unlocked = useMemo(
    () => unlockedLessonKeys(ACADEMY_COURSES, maxLessons),
    [maxLessons],
  );
  const isUnlocked = course && found ? unlocked.has(lessonKey(course, found.index)) : false;

  usePageTitle(found ? found.lesson.title : "Academy", {
    description: found
      ? `${found.lesson.summary} From ${course?.title} in M-Ploy's Ready-to-Work Academy.`
      : "Ready-to-Work Academy lessons on M-Ploy.",
    path: routeKey,
  });

  // Remember where the reader is so "Continue where you left off" can resume.
  useEffect(() => {
    if (course && found && isUnlocked) {
      recordVisit({ courseSlug: course.slug, lessonSlug: found.lesson.slug });
    }
    // recordVisit is stable; re-run only when the lesson changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course?.slug, found?.lesson.slug, isUnlocked]);

  if (!course || !found) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto max-w-3xl px-4 pb-16 pt-24">
          <h1 data-route-heading tabIndex={-1} className="mb-3 font-display text-3xl font-bold text-foreground outline-none">
            Lesson not found
          </h1>
          <p className="mb-6 text-muted-foreground">
            That lesson link does not match any lesson in the Academy.
          </p>
          <Button asChild className="rounded-xl">
            <Link to="/academy" onClick={() => requestScrollRestore("/academy")}>
              <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> All courses
            </Link>
          </Button>
        </div>
        <Footer />
      </div>
    );
  }

  const { lesson, index } = found;
  const key = lessonKey(course, index);
  const isDone = completed.includes(key);
  const progress = courseProgress(course, completed);
  const courseRoute = `/academy/${course.slug}`;
  const prev = index > 0 ? course.lessons[index - 1] : null;
  const next = index < course.lessons.length - 1 ? course.lessons[index + 1] : null;
  const nextUnlocked = next ? unlocked.has(lessonKey(course, index + 1)) : false;

  const backToCourse = (
    <Button asChild variant="ghost" size="sm" className="rounded-xl">
      <Link to={courseRoute} onClick={() => requestScrollRestore(courseRoute)}>
        <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Back to {course.title}
      </Link>
    </Button>
  );

  return (
    <div className="min-h-screen bg-background bg-mesh">
      <Navbar />
      <div className="container mx-auto max-w-3xl px-4 pb-16 pt-24">
        <div className="mb-6">{backToCourse}</div>

        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-primary">
          {course.title} · Lesson {index + 1} of {course.lessons.length}
        </p>
        <h1
          data-route-heading
          tabIndex={-1}
          className="mb-3 font-display text-3xl font-bold tracking-tight text-foreground outline-none sm:text-4xl"
        >
          {lesson.title}
        </h1>
        <p className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Clock className="h-4 w-4" aria-hidden="true" /> {lesson.minutes} min read
          {isDone && (
            <span className="ml-2 inline-flex items-center gap-1 font-semibold text-primary">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Completed
            </span>
          )}
        </p>
        <p className="mb-8 text-lg leading-relaxed text-muted-foreground">{lesson.summary}</p>

        {!isUnlocked ? (
          <section
            aria-label="Lesson locked on your plan"
            className="rounded-2xl border border-dashed border-border bg-card p-6 shadow-card"
          >
            <h2 className="mb-2 flex items-center gap-2 font-display text-xl font-semibold text-card-foreground">
              <Lock className="h-5 w-5 text-primary" aria-hidden="true" />
              This lesson is not included in your plan yet
            </h2>
            <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
              Lessons unlock in catalogue order. Your {SUBSCRIPTION_TIERS[subscriptionTier].name}{" "}
              plan ({SUBSCRIPTION_TIERS[subscriptionTier].price}
              {SUBSCRIPTION_TIERS[subscriptionTier].period}) includes{" "}
              {maxLessons === Infinity ? "every lesson" : `the first ${maxLessons} lessons`}. Basic
              (KES 999/month) includes the first 10 lessons; Premium (KES 1,999/month) includes
              all lessons in all 8 courses.
            </p>
            <h3 className="mb-2 text-sm font-semibold text-foreground">Key takeaways from this lesson</h3>
            <ul className="mb-6 space-y-2">
              {lesson.points.map((point) => (
                <li key={point} className="flex items-start gap-2 text-sm text-foreground">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              <Button asChild className="rounded-xl">
                <Link to="/#pricing">Compare plans</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link to={courseRoute} onClick={() => requestScrollRestore(courseRoute)}>
                  Back to curriculum
                </Link>
              </Button>
            </div>
          </section>
        ) : (
          <>
            <div className="space-y-8">
              {lesson.sections.map((section) => (
                <section key={section.heading}>
                  <h2 className="mb-2 font-display text-xl font-semibold text-foreground">
                    {section.heading}
                  </h2>
                  <p className="leading-relaxed text-foreground">{section.body}</p>
                </section>
              ))}

              <section
                aria-label="Worked example"
                className="rounded-2xl border border-primary/25 bg-primary/5 p-6"
              >
                <h2 className="mb-2 flex items-center gap-2 font-display text-lg font-semibold text-foreground">
                  <Lightbulb className="h-5 w-5 text-primary" aria-hidden="true" />
                  {lesson.example.title}
                </h2>
                <p className="leading-relaxed text-foreground">{lesson.example.body}</p>
              </section>

              <div className="grid gap-5 sm:grid-cols-2">
                <section className="rounded-2xl border border-border bg-card p-5 shadow-card" aria-label="Do">
                  <h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-card-foreground">
                    <ThumbsUp className="h-4 w-4 text-primary" aria-hidden="true" /> Do
                  </h2>
                  <ul className="space-y-2">
                    {lesson.dos.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm text-foreground">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="rounded-2xl border border-border bg-card p-5 shadow-card" aria-label="Don't">
                  <h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-card-foreground">
                    <ThumbsDown className="h-4 w-4 text-destructive" aria-hidden="true" /> Don&apos;t
                  </h2>
                  <ul className="space-y-2">
                    {lesson.donts.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm text-foreground">
                        <span aria-hidden="true" className="mt-0.5 shrink-0 font-bold text-destructive">✕</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              <section className="rounded-2xl border border-border bg-card p-6 shadow-card" aria-label="Checklist">
                <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-card-foreground">
                  <ListChecks className="h-5 w-5 text-primary" aria-hidden="true" />
                  Checklist
                </h2>
                <ul className="space-y-2">
                  {lesson.checklist.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-foreground">
                      <span aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 rounded border border-border" />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-label="Quick self-check">
                <h2 className="mb-3 font-display text-xl font-semibold text-foreground">
                  Quick self-check
                </h2>
                <div className="space-y-3">
                  {lesson.selfCheck.map((qa) => (
                    <details
                      key={qa.question}
                      className="group rounded-2xl border border-border bg-card p-5 shadow-card"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground">
                        {qa.question}
                        <ChevronDown
                          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{qa.answer}</p>
                    </details>
                  ))}
                </div>
              </section>

              <section
                aria-label="Key takeaways"
                className="rounded-2xl border border-border bg-card p-6 shadow-card"
              >
                <h2 className="mb-3 font-display text-lg font-semibold text-card-foreground">
                  Key takeaways
                </h2>
                <ul className="space-y-2">
                  {lesson.points.map((point) => (
                    <li key={point} className="flex items-start gap-2 text-sm text-foreground">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      {point}
                    </li>
                  ))}
                </ul>
              </section>

              <section
                aria-label="Your next step"
                className="rounded-2xl border border-primary/25 bg-primary/5 p-6"
              >
                <h2 className="mb-2 font-display text-lg font-semibold text-foreground">
                  Your next step
                </h2>
                <p className="leading-relaxed text-foreground">{lesson.nextStep}</p>
              </section>
            </div>

            <div className="mt-10 rounded-2xl border border-border bg-card p-6 shadow-card">
              <div className="mb-4 max-w-sm">
                <CourseProgressBar {...progress} />
              </div>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant={isDone ? "outline" : "default"}
                  className="rounded-xl"
                  onClick={() => toggle(key)}
                  aria-pressed={isDone}
                >
                  {isDone ? "Completed ✓ — tap to undo" : "Mark lesson complete"}
                </Button>
                {next && (
                  <Button asChild variant="outline" className="rounded-xl">
                    <Link
                      to={`/academy/${course.slug}/${next.slug}`}
                      onClick={() =>
                        rememberScrollPosition(
                          courseRoute,
                          `lesson-${course.slug}-${next.slug}`,
                        )
                      }
                    >
                      {nextUnlocked ? "Next lesson" : "Preview next lesson"}
                      <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                )}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Progress is saved on this device only — it does not sync to other devices or
                browsers.
              </p>
            </div>
          </>
        )}

        <nav aria-label="Lesson navigation" className="mt-10 flex flex-wrap items-center justify-between gap-3">
          {prev ? (
            <Button asChild variant="ghost" size="sm" className="rounded-xl">
              <Link
                to={`/academy/${course.slug}/${prev.slug}`}
                onClick={() =>
                  rememberScrollPosition(courseRoute, `lesson-${course.slug}-${prev.slug}`)
                }
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Previous: {prev.title}
              </Link>
            </Button>
          ) : (
            <span />
          )}
          {backToCourse}
        </nav>
      </div>
      <Footer />
    </div>
  );
};

export default AcademyLesson;
