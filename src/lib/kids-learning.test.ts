import { describe, expect, it } from "vitest";
import { canAdvance, getAgeTier, isTimedQuiz, scorePercent } from "./kids-learning";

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