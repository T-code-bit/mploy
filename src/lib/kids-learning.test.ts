import { describe, expect, it } from "vitest";
import {
  badgesFor,
  buildTutorTips,
  canAdvance,
  elapsedSeconds,
  formatCountdown,
  getAgeTier,
  isMissingKidsSchemaError,
  isTimedQuiz,
  isTimeUp,
  isValidParentPin,
  nextModuleInTier,
  parseLesson,
  remainingSeconds,
  resolveModuleStatus,
  scorePercent,
  selectResume,
  type ModuleLike,
  type ProgressLike,
} from "./kids-learning";

describe("kids learning age tiers", () => {
  it("maps the agreed age boundaries to the right tier", () => {
    expect(getAgeTier(4)).toBe("easy");
    expect(getAgeTier(8)).toBe("easy");
    expect(getAgeTier(9)).toBe("medium");
    expect(getAgeTier(14)).toBe("medium");
    expect(getAgeTier(15)).toBe("hard");
    expect(getAgeTier(18)).toBe("hard");
  });

  it("rejects ages outside the Kids Center range", () => {
    expect(getAgeTier(3)).toBeNull();
    expect(getAgeTier(19)).toBeNull();
  });
});

describe("quiz rules", () => {
  it("keeps Easy quizzes untimed and times Medium and Hard", () => {
    expect(isTimedQuiz("easy")).toBe(false);
    expect(isTimedQuiz("medium")).toBe(true);
    expect(isTimedQuiz("hard")).toBe(true);
  });

  it("requires 90 percent to advance", () => {
    expect(scorePercent(9, 10)).toBe(90);
    expect(canAdvance(scorePercent(9, 10))).toBe(true);
    expect(canAdvance(scorePercent(8, 10))).toBe(false);
  });
});
describe("quiz timer", () => {
  const start = 1_000_000;
  it("counts down and never goes below zero", () => {
    expect(remainingSeconds(300, start, start)).toBe(300);
    expect(remainingSeconds(300, start, start + 61_000)).toBe(239);
    expect(remainingSeconds(300, start, start + 999_000)).toBe(0);
    expect(isTimeUp(300, start, start + 300_000)).toBe(true);
    expect(isTimeUp(300, start, start + 299_000)).toBe(false);
  });
  it("treats a missing limit as untimed", () => {
    expect(remainingSeconds(null, start, start + 999_000)).toBeNull();
    expect(isTimeUp(null, start, start + 999_000)).toBe(false);
    expect(isTimeUp(undefined, start, start)).toBe(false);
  });
  it("formats countdowns and elapsed time", () => {
    expect(formatCountdown(65)).toBe("1:05");
    expect(formatCountdown(600)).toBe("10:00");
    expect(formatCountdown(-5)).toBe("0:00");
    expect(elapsedSeconds(start, start + 90_500)).toBe(90);
  });
});

const modules: ModuleLike[] = [
  { id: "m1", age_tier: "easy", sort_order: 1 },
  { id: "m2", age_tier: "easy", sort_order: 2 },
  { id: "m3", age_tier: "easy", sort_order: 3 },
  { id: "x1", age_tier: "hard", sort_order: 1 },
];
const progress = (module_id: string, status: string, updated_at = "2026-12-21T00:00:00Z"): ProgressLike => ({
  module_id,
  status,
  best_score: 0,
  attempts_count: 0,
  last_position: 0,
  checkpoint: {},
  updated_at,
});

describe("module unlock order", () => {
  it("unlocks only the first module when there is no progress", () => {
    expect(resolveModuleStatus(modules[0], modules, undefined)).toBe("unlocked");
    expect(resolveModuleStatus(modules[1], modules, undefined)).toBe("locked");
  });
  it("keeps later modules locked until the server unlocks them", () => {
    expect(resolveModuleStatus(modules[1], modules, progress("m2", "locked"))).toBe("locked");
    expect(resolveModuleStatus(modules[1], modules, progress("m2", "unlocked"))).toBe("unlocked");
    expect(resolveModuleStatus(modules[0], modules, progress("m1", "mastered"))).toBe("mastered");
    expect(resolveModuleStatus(modules[0], modules, progress("m1", "locked"))).toBe("unlocked");
  });
  it("finds the next module within the same tier only", () => {
    expect(nextModuleInTier(modules[0], modules)?.id).toBe("m2");
    expect(nextModuleInTier(modules[2], modules)).toBeNull();
  });
});

describe("resume selection", () => {
  it("picks the most recently updated in-progress lesson", () => {
    const rows = [
      progress("m1", "mastered", "2026-12-21T03:00:00Z"),
      progress("m2", "in_progress", "2026-12-21T01:00:00Z"),
      progress("m3", "in_progress", "2026-12-21T02:00:00Z"),
    ];
    expect(selectResume(modules, rows)?.module.id).toBe("m3");
    expect(selectResume(modules, [progress("m1", "mastered")])).toBeNull();
    expect(selectResume(modules, [])).toBeNull();
  });
});

describe("badges", () => {
  it("earns badges at 1, 3 and full-tier mastery", () => {
    expect(badgesFor(0, 4).every((b) => !b.earned)).toBe(true);
    expect(badgesFor(1, 4)[0].earned).toBe(true);
    expect(badgesFor(3, 4)[1].earned).toBe(true);
    expect(badgesFor(4, 4)[2].earned).toBe(true);
    expect(badgesFor(0, 0)[2].earned).toBe(false);
  });
});

describe("lesson parsing", () => {
  it("parses headings, paragraphs and lists as plain text", () => {
    const blocks = parseLesson("## Hello\nFirst line.\n\n- one\n- two\n\nLast line.");
    expect(blocks).toEqual([
      { kind: "heading", text: "Hello" },
      { kind: "paragraph", text: "First line." },
      { kind: "list", items: ["one", "two"] },
      { kind: "paragraph", text: "Last line." },
    ]);
    expect(parseLesson("")).toEqual([]);
  });
});

describe("tutor tips", () => {
  const review = [
    {
      question_id: "q1",
      prompt: "2 + 2?",
      selected_option: "5",
      correct_option: "4",
      is_correct: false,
      explanation: "Two and two more makes four.",
    },
    {
      question_id: "q2",
      prompt: "3 + 3?",
      selected_option: "6",
      correct_option: "6",
      is_correct: true,
      explanation: "Three and three more makes six.",
    },
  ];
  it("walks through only incorrect answers with explanations", () => {
    const tips = buildTutorTips(review, "easy", 50);
    expect(tips.walkthroughs).toHaveLength(1);
    expect(tips.walkthroughs[0].correctAnswer).toBe("4");
    expect(tips.walkthroughs[0].explanation).toContain("four");
    expect(tips.nextStep).toContain("90%");
  });
  it("celebrates mastery at 90 percent and above", () => {
    const tips = buildTutorTips([review[1]], "hard", 100);
    expect(tips.headline).toContain("mastered");
    expect(tips.walkthroughs).toHaveLength(0);
  });
  it("labels unanswered questions clearly", () => {
    const tips = buildTutorTips([{ ...review[0], selected_option: "" }], "medium", 0);
    expect(tips.walkthroughs[0].yourAnswer).toContain("no answer");
  });
});

describe("parent PIN format and schema errors", () => {
  it("accepts only 4-6 digit PINs", () => {
    expect(isValidParentPin("1".repeat(4))).toBe(true);
    expect(isValidParentPin("1".repeat(6))).toBe(true);
    expect(isValidParentPin("1".repeat(3))).toBe(false);
    expect(isValidParentPin("12a4")).toBe(false);
  });
  it("detects a not-yet-migrated database", () => {
    expect(isMissingKidsSchemaError({ code: "42P01", message: "relation does not exist" })).toBe(true);
    expect(isMissingKidsSchemaError({ message: "Could not find the function in the schema cache" })).toBe(true);
    expect(isMissingKidsSchemaError({ message: "This quiz is locked" })).toBe(false);
    expect(isMissingKidsSchemaError(null)).toBe(false);
  });
});

import { requiresParentPin } from "./kids-learning";

describe("kids parent PIN gate policy", () => {
  it("allows the first profile selection ungated", () => {
    expect(requiresParentPin({ action: "switch-profile", activeKidId: null, targetKidId: "a" })).toBe(false);
  });
  it("gates switching away from an active learner", () => {
    expect(requiresParentPin({ action: "switch-profile", activeKidId: "a", targetKidId: "b" })).toBe(true);
    expect(requiresParentPin({ action: "switch-profile", activeKidId: "a", targetKidId: null })).toBe(true);
  });
  it("does not gate re-tapping the active learner", () => {
    expect(requiresParentPin({ action: "switch-profile", activeKidId: "a", targetKidId: "a" })).toBe(false);
  });
  it("gates adding a learner only once one is active", () => {
    expect(requiresParentPin({ action: "add-learner", activeKidId: null })).toBe(false);
    expect(requiresParentPin({ action: "add-learner", activeKidId: "a" })).toBe(true);
  });
  it("always gates parent page and exit, except verified admins", () => {
    expect(requiresParentPin({ action: "parent", activeKidId: null })).toBe(true);
    expect(requiresParentPin({ action: "exit", activeKidId: "a" })).toBe(true);
    expect(requiresParentPin({ action: "exit", activeKidId: "a", isAdmin: true })).toBe(false);
    expect(requiresParentPin({ action: "switch-profile", activeKidId: "a", targetKidId: "b", isAdmin: true })).toBe(false);
  });
});
