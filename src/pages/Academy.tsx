import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  Search,
  Users,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import SponsoredSlots from "@/components/SponsoredSlots";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import UpgradeBanner from "@/components/UpgradeBanner";
import { ContinueCard, CourseProgressBar, PlanAllowance } from "@/components/academy/AcademyBits";
import CertificateCard from "@/components/academy/CertificateCard";
import academyImg from "@/assets/academy-learning.jpg";
import usePageTitle from "@/hooks/usePageTitle";
import useAcademyProgress from "@/hooks/useAcademyProgress";
import useScrollRestoration from "@/hooks/useScrollRestoration";
import { useAuth } from "@/contexts/AuthContext";
import { SUBSCRIPTION_TIERS } from "@/lib/subscription";
import {
  ACADEMY_CATEGORIES,
  ACADEMY_COURSES,
  TOTAL_LESSONS,
  courseMinutes,
  courseProgress,
  courseUnlockedCount,
  resumeTarget,
  unlockedLessonKeys,
} from "@/lib/academy";
import { rememberScrollPosition } from "@/lib/scroll-restore";

// Re-exported for anything that imported the catalogue from this page.
export { ACADEMY_COURSES };

const ROUTE_KEY = "/academy";

const Academy = () => {
  usePageTitle("Academy", {
    description: `Ready-to-Work Academy: ${ACADEMY_COURSES.length} self-paced employability courses with ${TOTAL_LESSONS} lessons on CV writing, interviews, communication and digital skills.`,
    path: "/academy",
  });
  // Returning from a course/lesson lands back on the exact card tapped.
  useScrollRestoration(ROUTE_KEY);

  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const { completed, lastLesson } = useAcademyProgress();
  const { subscriptionTier } = useAuth();
  const maxLessons = SUBSCRIPTION_TIERS[subscriptionTier].limits.academyLessons;

  const unlocked = useMemo(
    () => unlockedLessonKeys(ACADEMY_COURSES, maxLessons),
    [maxLessons],
  );
  const resume = useMemo(
    () => resumeTarget(ACADEMY_COURSES, completed, unlocked, lastLesson),
    [completed, unlocked, lastLesson],
  );
  const overallDone = ACADEMY_COURSES.reduce(
    (sum, c) => sum + courseProgress(c, completed).done,
    0,
  );

  const filtered = ACADEMY_COURSES.filter((c) => {
    const matchesCategory = activeCategory === "All" || c.category === activeCategory;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.summary.toLowerCase().includes(q) ||
      c.lessons.some((l) => l.title.toLowerCase().includes(q));
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-background bg-mesh">
      <Navbar />
      <div className="pt-8 pb-16">
        <div className="container mx-auto px-4">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 mb-4">
              <Award className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">Ready-to-Work Academy</span>
            </div>
            <h1
              data-route-heading
              tabIndex={-1}
              className="font-display text-3xl sm:text-4xl font-bold text-foreground tracking-tight mb-2 outline-none"
            >
              Ready-to-Work Academy
            </h1>
            <p className="text-muted-foreground text-lg mb-6 max-w-3xl">
              {ACADEMY_COURSES.length} self-paced courses · {TOTAL_LESSONS} lessons, written for
              Kenyan job seekers and early-career professionals. Every course page shows the full
              curriculum, who it is for, what you will be able to do afterwards, and practical
              exercises — before you commit to a lesson.{" "}
              {maxLessons === Infinity
                ? "Your plan includes every lesson."
                : `Your plan includes the first ${maxLessons} lessons in the catalogue — the rest unlock on a higher plan.`}
            </p>
            <div className="rounded-2xl overflow-hidden shadow-lg border border-border">
              <img src={academyImg} alt="Students learning in a modern digital classroom" className="w-full h-[200px] sm:h-[280px] object-cover" loading="lazy" />
            </div>
          </motion.div>

          {resume && (overallDone > 0 || lastLesson) && (
            <ContinueCard target={resume} routeKey={ROUTE_KEY} />
          )}

          {maxLessons !== Infinity && (
            <UpgradeBanner
              requiredTier={maxLessons <= 3 ? "basic" : "premium"}
              feature={`More academy lessons (${maxLessons} included on your current plan)`}
            />
          )}

          <PlanAllowance currentTier={subscriptionTier} />
          <div className="mt-6"><SponsoredSlots placement="academy" /></div>
          <div className="mt-6"><CertificateCard completedCount={completed.length} /></div>

          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <label htmlFor="academy-search" className="sr-only">Search courses</label>
              <Input
                id="academy-search"
                type="search"
                placeholder="Search courses or lessons..."
                className="pl-11 h-11 rounded-xl bg-card border-border shadow-xs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-8" role="group" aria-label="Course categories">
            {ACADEMY_CATEGORIES.map((c) => (
              <button
                key={c}
                aria-pressed={activeCategory === c}
                onClick={() => setActiveCategory(c)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                  activeCategory === c
                    ? "bg-gradient-primary text-primary-foreground shadow-glow"
                    : "bg-card border border-border text-muted-foreground hover:text-foreground hover:border-foreground/20"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            {filtered.map((course) => {
              const progress = courseProgress(course, completed);
              const unlockedHere = courseUnlockedCount(course, unlocked);
              const scrollId = `course-${course.slug}`;
              return (
                <article
                  key={course.id}
                  data-scroll-id={scrollId}
                  className="flex flex-col bg-card rounded-2xl border border-border p-6 shadow-card"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="px-2.5 py-1 rounded-lg bg-muted text-[10px] font-medium text-muted-foreground">{course.category}</span>
                    <span className="px-2.5 py-1 rounded-lg bg-accent text-[10px] font-semibold text-accent-foreground">{course.level}</span>
                    {progress.percent === 100 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 text-[10px] font-semibold text-primary">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Completed
                      </span>
                    )}
                  </div>
                  <h2 className="font-display font-semibold text-card-foreground text-lg mb-1">
                    <Link
                      to={`/academy/${course.slug}`}
                      onClick={() => rememberScrollPosition(ROUTE_KEY, scrollId)}
                      className="hover:text-primary hover:underline"
                    >
                      {course.title}
                    </Link>
                  </h2>
                  <p className="text-sm text-muted-foreground mb-3">{course.summary}</p>
                  <p className="flex items-start gap-1.5 text-xs text-muted-foreground mb-3">
                    <Users className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>For: {course.whoFor[0].toLowerCase()}</span>
                  </p>
                  <ul className="mb-4 space-y-1.5">
                    {course.outcomes.slice(0, 2).map((outcome) => (
                      <li key={outcome} className="flex items-start gap-2 text-sm text-foreground">
                        <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                        {outcome}
                      </li>
                    ))}
                  </ul>
                  <p className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mb-4">
                    <span className="flex items-center gap-1"><BookOpen className="h-3 w-3" aria-hidden="true" />{course.lessons.length} lessons</span>
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />about {courseMinutes(course)} minutes of reading</span>
                    {unlockedHere < course.lessons.length ? (
                      <span className="flex items-center gap-1">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        {unlockedHere} of {course.lessons.length} lessons on your plan
                      </span>
                    ) : (
                      <span>All lessons on your plan</span>
                    )}
                  </p>
                  {progress.done > 0 && (
                    <div className="mb-4">
                      <CourseProgressBar {...progress} />
                    </div>
                  )}
                  <div className="mt-auto">
                    <Button asChild variant="outline" className="rounded-xl">
                      <Link
                        to={`/academy/${course.slug}`}
                        onClick={() => rememberScrollPosition(ROUTE_KEY, scrollId)}
                        aria-label={`View ${course.title} course details and curriculum`}
                      >
                        View course &amp; curriculum
                        <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <p className="py-16 text-center text-muted-foreground">No courses match your search.</p>
          )}

          <p className="mt-10 text-xs text-muted-foreground">
            Lesson progress and your place in a course are saved on this device only. The Academy
            awards a verifiable certificate to Premium learners who complete all 36 lessons — and builds practical employability skills you can evidence
            in applications and interviews.
          </p>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Academy;
