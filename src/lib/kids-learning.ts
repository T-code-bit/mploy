export type AgeTier = "easy" | "medium" | "hard";
export type ModuleStatus = "locked" | "unlocked" | "in_progress" | "mastered";

export const MASTERY_SCORE = 90;

export const getAgeTier = (age: number): AgeTier | null => {
  if (!Number.isInteger(age) || age < 4 || age > 18) return null;
  if (age <= 8) return "easy";
  if (age <= 14) return "medium";
  return "hard";
};

export const isTimedQuiz = (tier: AgeTier) => tier !== "easy";

export const scorePercent = (correct: number, total: number) => {
  if (!Number.isFinite(correct) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.round((Math.min(Math.max(correct, 0), total) / total) * 100);
};

export const canAdvance = (score: number) => score >= MASTERY_SCORE;

export const tierLabel: Record<AgeTier, string> = {
  easy: "Easy · ages 4–8",
  medium: "Medium · ages 9–14",
  hard: "Hard · ages 15–18",
};

export const tierFocus: Record<AgeTier, string> = {
  easy: "Foundations, stories and confident practice",
  medium: "Reading comprehension, numeracy and STEM",
  hard: "Secondary study, KCSE preparation and digital skills",
};
export const AGE_TIERS: AgeTier[] = ["easy", "medium", "hard"];

/* ---------------- Quiz timer (pure, unit-tested) ---------------- */

/** Seconds left on a timed quiz; never negative, null when untimed. */
export const remainingSeconds = (
  timeLimitSeconds: number | null | undefined,
  startedAtMs: number,
  nowMs: number,
): number | null => {
  if (!timeLimitSeconds || timeLimitSeconds <= 0) return null;
  const elapsed = Math.floor((nowMs - startedAtMs) / 1000);
  return Math.max(0, timeLimitSeconds - elapsed);
};

export const isTimeUp = (
  timeLimitSeconds: number | null | undefined,
  startedAtMs: number,
  nowMs: number,
): boolean => remainingSeconds(timeLimitSeconds, startedAtMs, nowMs) === 0;

export const elapsedSeconds = (startedAtMs: number, nowMs: number): number =>
  Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));

/** 65 -> "1:05", 600 -> "10:00" */
export const formatCountdown = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
};

/* ---------------- Module progression (pure) ---------------- */

export interface ModuleLike {
  id: string;
  age_tier: string;
  sort_order: number;
}

export interface ProgressLike {
  module_id: string;
  status: string;
  best_score: number;
  attempts_count: number;
  last_position: number;
  checkpoint: unknown;
  updated_at: string;
}

export const isFirstInTier = (module: ModuleLike, tierModules: ModuleLike[]): boolean => {
  const sameTier = tierModules.filter((m) => m.age_tier === module.age_tier);
  if (sameTier.length === 0) return false;
  const first = [...sameTier].sort((a, b) => a.sort_order - b.sort_order)[0];
  return first.id === module.id;
};

/**
 * Effective status for a module. The first active module in a tier is
 * always unlocked even before a progress row exists (e.g. lessons were
 * seeded after the child profile was created); the server RPCs apply
 * the same rule and materialise the row.
 */
export const resolveModuleStatus = (
  module: ModuleLike,
  tierModules: ModuleLike[],
  progress: ProgressLike | undefined,
): ModuleStatus => {
  if (progress && ["locked", "unlocked", "in_progress", "mastered"].includes(progress.status)) {
    if (progress.status !== "locked") return progress.status as ModuleStatus;
    if (!isFirstInTier(module, tierModules)) return "locked";
    return "unlocked";
  }
  return isFirstInTier(module, tierModules) ? "unlocked" : "locked";
};

export const nextModuleInTier = <T extends ModuleLike>(module: T, tierModules: T[]): T | null => {
  const later = tierModules
    .filter((m) => m.age_tier === module.age_tier && m.sort_order > module.sort_order)
    .sort((a, b) => a.sort_order - b.sort_order);
  return later[0] ?? null;
};

/** Latest in-progress lesson to offer as "Pick up where you left off". */
export const selectResume = <T extends ModuleLike>(
  modules: T[],
  progressRows: ProgressLike[],
): { module: T; progress: ProgressLike } | null => {
  const byId = new Map(modules.map((m) => [m.id, m]));
  const candidates = progressRows
    .filter((p) => p.status === "in_progress" && byId.has(p.module_id))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  if (candidates.length === 0) return null;
  return { module: byId.get(candidates[0].module_id) as T, progress: candidates[0] };
};

export const masteredCount = (progressRows: ProgressLike[]): number =>
  progressRows.filter((p) => p.status === "mastered").length;

export interface KidBadge {
  key: string;
  label: string;
  earned: boolean;
}

export const badgesFor = (mastered: number, tierTotal: number): KidBadge[] => [
  { key: "first-star", label: "First Star", earned: mastered >= 1 },
  { key: "super-star", label: "Super Star · 3 lessons mastered", earned: mastered >= 3 },
  {
    key: "champion",
    label: "Tier Champion · every lesson mastered",
    earned: tierTotal > 0 && mastered >= tierTotal,
  },
];

/* ---------------- Lesson rendering (plain text, no HTML) ---------------- */

export type LessonBlock =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; items: string[] };

/**
 * Parse lesson_content safely: "## Heading" lines become headings,
 * "- item" runs become lists, everything else is a paragraph.
 * Rendered as React text nodes only — never as HTML.
 */
export const parseLesson = (content: string): LessonBlock[] => {
  const blocks: LessonBlock[] = [];
  let list: string[] = [];
  const flushList = () => {
    if (list.length > 0) blocks.push({ kind: "list", items: list });
    list = [];
  };
  for (const rawLine of (content ?? "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }
    if (line.startsWith("## ")) {
      flushList();
      blocks.push({ kind: "heading", text: line.slice(3).trim() });
    } else if (line.startsWith("- ")) {
      list.push(line.slice(2).trim());
    } else {
      flushList();
      blocks.push({ kind: "paragraph", text: line });
    }
  }
  flushList();
  return blocks;
};

/* ---------------- Tutor Tips (deterministic, explanation-based) ---------------- */

export interface QuizReviewItem {
  question_id: string;
  prompt: string;
  selected_option: string | null;
  correct_option: string;
  is_correct: boolean;
  explanation: string;
}

export interface TutorTips {
  headline: string;
  encouragement: string;
  walkthroughs: { prompt: string; yourAnswer: string; correctAnswer: string; explanation: string }[];
  nextStep: string;
}

const ENCOURAGEMENT: Record<AgeTier, { pass: string; retry: string }> = {
  easy: {
    pass: "You did it, superstar! Give yourself a big clap.",
    retry: "Great trying! Every try makes your brain stronger. Let's look at the tricky ones together.",
  },
  medium: {
    pass: "Excellent work — you have mastered this lesson.",
    retry: "Good effort. The questions below show exactly what to practise before your next try.",
  },
  hard: {
    pass: "Strong result. That is mastery-level work.",
    retry: "Not yet at 90%, but the review below pinpoints the gaps. Work through them, then retry.",
  },
};

/**
 * Builds age-appropriate feedback purely from the server-scored review
 * and its stored explanations. This is deterministic guidance, not a
 * live AI model, and the UI labels it "Tutor Tips" accordingly.
 */
export const buildTutorTips = (review: QuizReviewItem[], tier: AgeTier, score: number): TutorTips => {
  const passed = canAdvance(score);
  const wrong = review.filter((r) => !r.is_correct);
  return {
    headline: passed ? "Lesson mastered!" : "Keep going — you are close",
    encouragement: passed ? ENCOURAGEMENT[tier].pass : ENCOURAGEMENT[tier].retry,
    walkthroughs: wrong.map((r) => ({
      prompt: r.prompt,
      yourAnswer: r.selected_option?.trim() ? r.selected_option : "(no answer — time ran out)",
      correctAnswer: r.correct_option,
      explanation: r.explanation,
    })),
    nextStep: passed
      ? "Your next lesson is unlocked. Keep the streak going!"
      : "Re-read the lesson sections for the questions above, then try the quiz again. You need 90% to unlock the next lesson.",
  };
};

/* ---------------- Avatars & error helpers ---------------- */

export const AVATAR_OPTIONS: { key: string; label: string; emoji: string }[] = [
  { key: "owl", label: "Owl", emoji: "🦉" },
  { key: "lion", label: "Lion", emoji: "🦁" },
  { key: "turtle", label: "Turtle", emoji: "🐢" },
  { key: "butterfly", label: "Butterfly", emoji: "🦋" },
  { key: "rocket", label: "Rocket", emoji: "🚀" },
  { key: "star", label: "Star", emoji: "🌟" },
  { key: "elephant", label: "Elephant", emoji: "🐘" },
  { key: "giraffe", label: "Giraffe", emoji: "🦒" },
];

export const avatarEmoji = (key: string | null | undefined): string =>
  AVATAR_OPTIONS.find((a) => a.key === key)?.emoji ?? "🦉";

/** True when the kids tables/RPCs are not in the database yet. */
export const isMissingKidsSchemaError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: string; message?: string };
  if (e.code && ["42P01", "42883", "PGRST202", "PGRST205"].includes(e.code)) return true;
  const message = (e.message ?? "").toLowerCase();
  return (
    message.includes("does not exist") ||
    message.includes("schema cache") ||
    message.includes("could not find the function") ||
    message.includes("could not find the table")
  );
};

export const KIDS_NOT_READY_MESSAGE =
  "The Kids Learning Center is not switched on in the database yet. A grown-up admin needs to run the latest database update, then this page will work.";

export const friendlyKidsError = (error: unknown, fallback: string): string => {
  if (isMissingKidsSchemaError(error)) return KIDS_NOT_READY_MESSAGE;
  const message = (error as { message?: string } | null)?.message;
  return message && message.length < 200 ? message : fallback;
};

export const isValidParentPin = (pin: string): boolean => /^\d{4,6}$/.test(pin);

/* ---------------- Parent PIN gate policy ---------------- */

export type KidsGateAction = "switch-profile" | "add-learner" | "parent" | "exit";

/**
 * Once a learner profile is active, a child must not be able to switch
 * profiles, add/manage learners, open the parent page, or exit without
 * the parent PIN. The only ungated selection is the FIRST one (no
 * learner active yet — the parent choosing who learns) and re-tapping
 * the already-active profile. Verified admins bypass, as before.
 */
export const requiresParentPin = (input: {
  action: KidsGateAction;
  activeKidId: string | null;
  targetKidId?: string | null;
  isAdmin?: boolean;
  signedIn?: boolean;
}): boolean => {
  if (input.isAdmin || input.signedIn === false) return false;
  if (input.action === "switch-profile") {
    if (!input.activeKidId) return false;
    return input.targetKidId !== input.activeKidId;
  }
  if (input.action === "add-learner") return Boolean(input.activeKidId);
  return true; // parent page + exit are always gated
};
