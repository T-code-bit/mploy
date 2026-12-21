import { Link } from "react-router-dom";
import { ArrowRight, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SUBSCRIPTION_TIERS, type SubscriptionTier } from "@/lib/subscription";
import { TOTAL_LESSONS, type ResumeTarget } from "@/lib/academy";
import { rememberScrollPosition } from "@/lib/scroll-restore";

/**
 * Honest plan-allowance explanation, shared by the academy list and course
 * pages. Lessons unlock in catalogue order up to the plan's allowance —
 * that is how gating actually works today, so that is what we say.
 */
export const PlanAllowance = ({ currentTier }: { currentTier: SubscriptionTier }) => {
  const rows: Array<{ tier: SubscriptionTier; detail: string }> = [
    {
      tier: "free",
      detail: `First ${SUBSCRIPTION_TIERS.free.limits.academyLessons} lessons of the catalogue (the start of CV Writing Masterclass)`,
    },
    {
      tier: "basic",
      detail: `First ${SUBSCRIPTION_TIERS.basic.limits.academyLessons} lessons of the catalogue (all of CV Writing Masterclass and Interview Preparation)`,
    },
    {
      tier: "premium",
      detail: `Every lesson — all ${TOTAL_LESSONS} lessons across all 8 courses`,
    },
  ];
  return (
    <section
      aria-label="What each plan includes in the Academy"
      className="mb-10 rounded-2xl border border-border bg-card p-6 shadow-card"
    >
      <h2 className="font-display text-lg font-semibold text-card-foreground mb-1">
        What each plan includes
      </h2>
      <p className="text-sm text-muted-foreground mb-4">
        Lessons unlock in catalogue order up to your plan's allowance. Course pages and lesson
        summaries are visible to everyone — locked lessons show their summary and takeaways, and
        the full lesson opens when your plan includes it.
      </p>
      <ul className="space-y-3">
        {rows.map(({ tier, detail }) => {
          const plan = SUBSCRIPTION_TIERS[tier];
          const isCurrent = tier === currentTier;
          return (
            <li
              key={tier}
              className={`flex flex-col gap-1 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                isCurrent ? "border-primary/40 bg-primary/5" : "border-border"
              }`}
            >
              <span className="text-sm font-semibold text-foreground">
                {plan.name} · {plan.price}
                {plan.period}
                {isCurrent && (
                  <span className="ml-2 rounded-lg bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                    Your plan
                  </span>
                )}
              </span>
              <span className="text-sm text-muted-foreground">{detail}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-sm text-muted-foreground">
        Want more lessons?{" "}
        <Link to="/#pricing" className="font-semibold text-primary hover:underline">
          Compare plans
        </Link>
        .
      </p>
    </section>
  );
};

/** "Continue where you left off" card; remembers scroll on the source route. */
export const ContinueCard = ({
  target,
  routeKey,
}: {
  target: ResumeTarget;
  routeKey: string;
}) => {
  const scrollId = `continue-${target.course.slug}-${target.lesson.slug}`;
  return (
    <section
      aria-label="Continue where you left off"
      data-scroll-id={scrollId}
      className="mb-10 rounded-2xl border border-primary/30 bg-primary/5 p-6 shadow-card"
    >
      <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
        <PlayCircle className="h-4 w-4" aria-hidden="true" />
        Continue where you left off
      </p>
      <h2 className="font-display text-xl font-bold text-foreground">
        {target.lesson.title}
      </h2>
      <p className="mb-4 text-sm text-muted-foreground">
        {target.course.title} · Lesson {target.index + 1} of {target.course.lessons.length} ·{" "}
        {target.lesson.minutes} min read
        {target.reason === "last" ? " · the lesson you last opened" : " · your next unfinished lesson"}
      </p>
      <Button asChild className="rounded-xl">
        <Link
          to={`/academy/${target.course.slug}/${target.lesson.slug}`}
          onClick={() => rememberScrollPosition(routeKey, scrollId)}
        >
          Continue lesson
          <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
        </Link>
      </Button>
      <p className="mt-3 text-xs text-muted-foreground">
        Progress is saved on this device only — it does not sync to other devices or browsers.
      </p>
    </section>
  );
};

export const CourseProgressBar = ({
  done,
  total,
  percent,
}: {
  done: number;
  total: number;
  percent: number;
}) => (
  <div>
    <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
      <span>
        {done}/{total} lessons completed
      </span>
      <span>{percent}%</span>
    </div>
    <Progress
      value={percent}
      className="h-2"
      aria-label={`${percent}% of this course completed`}
    />
  </div>
);
