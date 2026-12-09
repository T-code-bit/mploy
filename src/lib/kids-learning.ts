export type AgeTier = "easy" | "medium" | "hard";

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

export const canAdvance = (score: number) => score >= 90;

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