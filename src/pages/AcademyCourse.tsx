import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  ListChecks,
  Lock,
  Target,
  Users,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import UpgradeBanner from "@/components/UpgradeBanner";
import { ContinueCard, CourseProgressBar, PlanAllowance } from "@/components/academy/AcademyBits";
import usePageTitle from "@/hooks/usePageTitle";
import useJsonLd from "@/hooks/useJsonLd";
import useAcademyProgress from "@/hooks/useAcademyProgress";
import useScrollRestoration from "@/hooks/useScrollRestoration";
import { useAuth } from "@/contexts/AuthContext";
import { SUBSCRIPTION_TIERS } from "@/lib/subscription";
import {
  ACADEMY_COURSES,
  courseJsonLd,
  courseMinutes,
  courseProgress,
  courseUnlockedCount,
  findCourse,
  lessonKey,
  resumeTarget,
  unlockedLessonKeys,
} from "@/lib/academy";
import { rememberScrollPosition, requestScrollRestore } from "@/lib/scroll-restore";

const Section = ({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) => (
  <section className="rounded-2xl border border-border bg-card p-6 shadow-card">
    <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-card-foreground">
      {icon}
      {title}
    </h2>
    {children}
  </section>
);

const BulletList = ({ items }: { items: string[] }) => (
  <ul className="space-y-2">
    {items.map((item) => (
      <li key={item} className="flex items-start gap-2 text-sm text-foreground">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        {item}
      </li>
    ))}
  </ul>
);

const AcademyCourse = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const course = findCourse(courseId);
  const routeKey = `/academy/${courseId ?? ""}`;
  useScrollRestoration(routeKey);

  const { completed, lastLesson } = useAcademyProgress();
  const { subscriptionTier } = useAuth();
  const maxLessons = SUBSCRIPTION_TIERS[subscriptionTier].limits.academyLessons;
  const unlocked = useMemo(
    () => unlockedLessonKeys(ACADEMY_COURSES, maxLessons),
    [maxLessons],
  );

  usePageTitle(course ? course.title : "Academy", {
    description: course
      ? `${course.summary} ${course.lessons.length} lessons, about ${courseMinutes(course)} minutes of reading, in M-Ploy's Ready-to-Work Academy.`
      : "Ready-to-Work Academy courses on M-Ploy.",
    path: routeKey,
  });
  useJsonLd("academy-course-jsonld", course ? courseJsonLd(course) : null);

  if (!course) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto max-w-3xl px-4 pb-16 pt-24">
          <h1 data-route-heading tabIndex={-1} className="mb-3 font-display text-3xl font-bold text-foreground outline-none">
            Course not found
          </h1>
          <p className="mb-6 text-muted-foreground">
            That course link does not match any course in the Academy. Browse the catalogue to find
            the right one.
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

  const progress = courseProgress(course, completed);
  const unlockedHere = courseUnlockedCount(course, unlocked);
  const resume = resumeTarget([course], completed, unlocked, lastLesson);
  const showResume = resume !== null && (progress.done > 0 || lastLesson?.courseSlug === course.slug);

  return (
    <div className="min-h-screen bg-background bg-mesh">
      <Navbar />
      <div className="container mx-auto max-w-5xl px-4 pb-16 pt-24">
        <Button asChild variant="ghost" size="sm" className="mb-6 rounded-xl">
          <Link to="/academy" onClick={() => requestScrollRestore("/academy")}>
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> All courses
          </Link>
        </Button>

        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-muted px-2.5 py-1 text-[10px] font-medium text-muted-foreground">{course.category}</span>
          <span className="rounded-lg bg-accent px-2.5 py-1 text-[10px] font-semibold text-accent-foreground">{course.level}</span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> {course.lessons.length} lessons
          </span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" /> about {courseMinutes(course)} minutes of reading
          </span>
        </div>
        <h1
          data-route-heading
          tabIndex={-1}
          className="mb-3 font-display text-3xl font-bold tracking-tight text-foreground outline-none sm:text-4xl"
        >
          {course.title}
        </h1>
        <p className="mb-4 max-w-3xl text-lg text-muted-foreground">{course.summary}</p>
        <p className="mb-8 max-w-3xl leading-relaxed text-foreground">{course.overview}</p>

        {showResume && resume && <ContinueCard target={resume} routeKey={routeKey} />}

        {progress.done > 0 && (
          <div className="mb-8 max-w-md">
            <CourseProgressBar {...progress} />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Progress is saved on this device only.
            </p>
          </div>
        )}

        {unlockedHere < course.lessons.length && (
          <UpgradeBanner
            requiredTier={maxLessons <= 3 ? "basic" : "premium"}
            feature={`The remaining lessons in ${course.title} (${unlockedHere} of ${course.lessons.length} included on your current plan)`}
          />
        )}

        <div className="mb-10 grid gap-5 md:grid-cols-2">
          <Section icon={<Users className="h-5 w-5 text-primary" aria-hidden="true" />} title="Who this course is for">
            <BulletList items={course.whoFor} />
          </Section>
          <Section icon={<Target className="h-5 w-5 text-primary" aria-hidden="true" />} title="What you will be able to do">
            <BulletList items={course.outcomes} />
          </Section>
          <Section icon={<ListChecks className="h-5 w-5 text-primary" aria-hidden="true" />} title="Before you start">
            <BulletList items={course.prerequisites} />
            <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span><strong className="text-foreground">Effort:</strong> {course.effort}</span>
            </p>
          </Section>
          <Section icon={<Briefcase className="h-5 w-5 text-primary" aria-hidden="true" />} title="Where this helps in Kenya">
            <p className="mb-3 text-sm leading-relaxed text-foreground">{course.careerRelevance.note}</p>
            <div className="flex flex-wrap gap-2">
              {course.careerRelevance.roles.map((role) => (
                <span key={role} className="rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  {role}
                </span>
              ))}
            </div>
          </Section>
        </div>

        <section aria-label="Course curriculum" className="mb-10">
          <h2 className="mb-1 font-display text-2xl font-bold text-foreground">Curriculum</h2>
          <p className="mb-5 text-sm text-muted-foreground">
            {unlockedHere === course.lessons.length
              ? "Every lesson in this course is included in your plan."
              : `${unlockedHere} of ${course.lessons.length} lessons in this course are included in your plan. Locked lessons still show their summary and key takeaways.`}
          </p>
          <ol className="space-y-4">
            {course.lessons.map((lesson, i) => {
              const key = lessonKey(course, i);
              const isUnlocked = unlocked.has(key);
              const isDone = completed.includes(key);
              const scrollId = `lesson-${course.slug}-${lesson.slug}`;
              return (
                <li
                  key={lesson.slug}
                  data-scroll-id={scrollId}
                  className="rounded-2xl border border-border bg-card p-5 shadow-card"
                >
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-semibold uppercase tracking-wider text-primary">
                      Lesson {i + 1}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {lesson.minutes} min read
                    </span>
                    {isDone && (
                      <span className="inline-flex items-center gap-1 font-semibold text-primary">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Completed
                      </span>
                    )}
                    {!isUnlocked && (
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Not on your plan yet
                      </span>
                    )}
                  </div>
                  <h3 className="mb-1 font-display text-lg font-semibold text-card-foreground">
                    {lesson.title}
                  </h3>
                  <p className="mb-3 text-sm leading-relaxed text-muted-foreground">{lesson.summary}</p>
                  <ul className="mb-4 space-y-1.5">
                    {lesson.points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-sm text-foreground">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        {point}
                      </li>
                    ))}
                  </ul>
                  {isUnlocked ? (
                    <Button asChild className="rounded-xl" variant={isDone ? "outline" : "default"}>
                      <Link
                        to={`/academy/${course.slug}/${lesson.slug}`}
                        onClick={() => rememberScrollPosition(routeKey, scrollId)}
                        aria-label={`${isDone ? "Re-read" : "Start"} lesson ${i + 1}: ${lesson.title}`}
                      >
                        {isDone ? "Re-read lesson" : "Start lesson"}
                        <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                  ) : (
                    <Button asChild variant="outline" className="rounded-xl">
                      <Link
                        to={`/academy/${course.slug}/${lesson.slug}`}
                        onClick={() => rememberScrollPosition(routeKey, scrollId)}
                        aria-label={`Preview lesson ${i + 1}: ${lesson.title} (locked on your plan)`}
                      >
                        <Lock className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        Preview &amp; upgrade options
                      </Link>
                    </Button>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <Section icon={<ListChecks className="h-5 w-5 text-primary" aria-hidden="true" />} title="Practical exercises">
          <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground">
            {course.exercises.map((exercise) => (
              <li key={exercise} className="leading-relaxed">{exercise}</li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-muted-foreground">
            Work through these as you read — the exercises are where the course turns into evidence
            you can use in applications and interviews. Premium learners who complete all 36 Academy lessons earn a downloadable, verifiable certificate signed by the Founder & CEO.
          </p>
        </Section>

        <div className="mt-10">
          <PlanAllowance currentTier={subscriptionTier} />
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default AcademyCourse;
