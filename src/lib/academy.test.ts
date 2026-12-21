import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACADEMY_COURSES,
  TOTAL_LESSONS,
  courseJsonLd,
  courseMinutes,
  courseProgress,
  courseUnlockedCount,
  findCourse,
  findLesson,
  lessonKey,
  loadCompleted,
  loadLastLesson,
  resumeTarget,
  saveCompleted,
  saveLastLesson,
  toggleCompleted,
  unlockedLessonKeys,
  type AcademyLesson,
  type KeyValueStorage,
} from "./academy";
import { SUBSCRIPTION_TIERS } from "./subscription";

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

const lessonWords = (lesson: AcademyLesson) =>
  words(
    [
      lesson.summary,
      ...lesson.sections.flatMap((s) => [s.heading, s.body]),
      lesson.example.title,
      lesson.example.body,
      ...lesson.dos,
      ...lesson.donts,
      ...lesson.checklist,
      ...lesson.selfCheck.flatMap((q) => [q.question, q.answer]),
      lesson.nextStep,
      ...lesson.points,
    ].join(" "),
  );

const fakeStorage = (): KeyValueStorage => {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
};

describe("academy catalogue integrity", () => {
  it("keeps the honest counts: 8 courses, 36 lessons", () => {
    expect(ACADEMY_COURSES).toHaveLength(8);
    expect(TOTAL_LESSONS).toBe(36);
  });

  it("has unique course ids, course slugs and lesson slugs", () => {
    expect(new Set(ACADEMY_COURSES.map((c) => c.id)).size).toBe(8);
    expect(new Set(ACADEMY_COURSES.map((c) => c.slug)).size).toBe(8);
    const lessonSlugs = ACADEMY_COURSES.flatMap((c) => c.lessons.map((l) => l.slug));
    expect(new Set(lessonSlugs).size).toBe(36);
    for (const slug of [...ACADEMY_COURSES.map((c) => c.slug), ...lessonSlugs]) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it("every course is fully elaborated", () => {
    for (const course of ACADEMY_COURSES) {
      expect(words(course.overview), course.slug).toBeGreaterThanOrEqual(60);
      expect(course.whoFor.length, course.slug).toBeGreaterThanOrEqual(3);
      expect(course.outcomes.length, course.slug).toBeGreaterThanOrEqual(4);
      expect(course.prerequisites.length, course.slug).toBeGreaterThanOrEqual(1);
      expect(course.effort.length, course.slug).toBeGreaterThan(20);
      expect(course.exercises.length, course.slug).toBeGreaterThanOrEqual(3);
      expect(course.careerRelevance.roles.length, course.slug).toBeGreaterThanOrEqual(3);
      expect(words(course.careerRelevance.note), course.slug).toBeGreaterThanOrEqual(20);
      expect(courseMinutes(course)).toBeGreaterThan(0);
    }
  });

  it("every lesson is a full structured lesson, not a stub", () => {
    for (const course of ACADEMY_COURSES) {
      for (const lesson of course.lessons) {
        const label = `${course.slug}/${lesson.slug}`;
        expect(lesson.sections.length, label).toBeGreaterThanOrEqual(3);
        for (const section of lesson.sections) {
          expect(words(section.body), label).toBeGreaterThanOrEqual(35);
        }
        expect(words(lesson.example.body), label).toBeGreaterThanOrEqual(30);
        expect(lesson.dos.length, label).toBeGreaterThanOrEqual(3);
        expect(lesson.donts.length, label).toBeGreaterThanOrEqual(3);
        expect(lesson.checklist.length, label).toBeGreaterThanOrEqual(3);
        expect(lesson.selfCheck.length, label).toBeGreaterThanOrEqual(2);
        for (const qa of lesson.selfCheck) {
          expect(qa.question.endsWith("?"), label).toBe(true);
          expect(words(qa.answer), label).toBeGreaterThanOrEqual(8);
        }
        expect(words(lesson.nextStep), label).toBeGreaterThanOrEqual(10);
        expect(lesson.points.length, label).toBeGreaterThanOrEqual(3);
        expect(lessonWords(lesson), label).toBeGreaterThanOrEqual(300);
      }
    }
  });

  it("makes no certificate or accreditation claims", () => {
    const text = JSON.stringify(ACADEMY_COURSES).toLowerCase();
    expect(text).not.toMatch(/accredited|certified course|certificate on completion/);
  });

  it("finds courses and lessons by slug", () => {
    const course = findCourse("cv-writing-masterclass");
    expect(course?.title).toBe("CV Writing Masterclass");
    expect(findLesson(course!, "the-star-method")).toBeNull();
    expect(findLesson(findCourse("interview-preparation")!, "the-star-method")?.index).toBe(1);
    expect(findCourse("nope")).toBeNull();
    expect(findCourse(undefined)).toBeNull();
  });
});

describe("plan allowance gating", () => {
  it("unlocks in catalogue order: Free 3, Basic 10, Premium all", () => {
    const free = unlockedLessonKeys(ACADEMY_COURSES, SUBSCRIPTION_TIERS.free.limits.academyLessons);
    const basic = unlockedLessonKeys(ACADEMY_COURSES, SUBSCRIPTION_TIERS.basic.limits.academyLessons);
    const premium = unlockedLessonKeys(ACADEMY_COURSES, SUBSCRIPTION_TIERS.premium.limits.academyLessons);
    expect(free.size).toBe(3);
    expect(basic.size).toBe(10);
    expect(premium.size).toBe(36);
    // Free = first 3 lessons of course 1 only.
    expect(courseUnlockedCount(ACADEMY_COURSES[0], free)).toBe(3);
    expect(courseUnlockedCount(ACADEMY_COURSES[1], free)).toBe(0);
    // Basic = all of courses 1 and 2, nothing beyond.
    expect(courseUnlockedCount(ACADEMY_COURSES[0], basic)).toBe(5);
    expect(courseUnlockedCount(ACADEMY_COURSES[1], basic)).toBe(5);
    expect(courseUnlockedCount(ACADEMY_COURSES[2], basic)).toBe(0);
  });
});

describe("on-device progress", () => {
  it("round-trips completed keys and last lesson, tolerating corruption", () => {
    const storage = fakeStorage();
    saveCompleted(storage, ["1:0", "1:1"]);
    expect(loadCompleted(storage)).toEqual(["1:0", "1:1"]);
    saveLastLesson(storage, { courseSlug: "interview-preparation", lessonSlug: "the-star-method" });
    expect(loadLastLesson(storage)).toEqual({
      courseSlug: "interview-preparation",
      lessonSlug: "the-star-method",
    });
    storage.setItem("mploy-academy-completed", "{broken");
    expect(loadCompleted(storage)).toEqual([]);
    storage.setItem("mploy-academy-last-lesson", JSON.stringify({ courseSlug: 3 }));
    expect(loadLastLesson(storage)).toBeNull();
    expect(loadCompleted(null)).toEqual([]);
  });

  it("toggles completion and computes course progress", () => {
    const course = ACADEMY_COURSES[3]; // 4 lessons
    let completed: string[] = [];
    completed = toggleCompleted(completed, lessonKey(course, 0));
    completed = toggleCompleted(completed, lessonKey(course, 1));
    expect(courseProgress(course, completed)).toEqual({ done: 2, total: 4, percent: 50 });
    completed = toggleCompleted(completed, lessonKey(course, 0));
    expect(courseProgress(course, completed).percent).toBe(25);
  });

  it("resumes at the last opened unfinished lesson, else the next unfinished", () => {
    const unlocked = unlockedLessonKeys(ACADEMY_COURSES, 10);
    const last = { courseSlug: "interview-preparation", lessonSlug: "the-star-method" };
    expect(resumeTarget(ACADEMY_COURSES, [], unlocked, last)).toMatchObject({
      reason: "last",
      index: 1,
    });
    // Last lesson completed -> next unfinished in catalogue order.
    const done = [lessonKey(ACADEMY_COURSES[1], 1)];
    expect(resumeTarget(ACADEMY_COURSES, done, unlocked, last)).toMatchObject({
      reason: "next",
      index: 0,
    });
    // Last lesson locked on this plan -> ignored.
    const lockedLast = { courseSlug: "digital-literacy-essentials", lessonSlug: "staying-safe-online" };
    expect(resumeTarget(ACADEMY_COURSES, [], unlocked, lockedLast)?.reason).toBe("next");
    // Everything unlocked completed -> nothing to resume.
    const allUnlocked = [...unlocked];
    expect(resumeTarget(ACADEMY_COURSES, allUnlocked, unlocked, last)).toBeNull();
  });
});

describe("course JSON-LD and sitemap", () => {
  it("emits honest Course schema with no ratings or offers", () => {
    const ld = courseJsonLd(ACADEMY_COURSES[0]) as Record<string, unknown>;
    expect(ld["@type"]).toBe("Course");
    expect(ld.url).toBe("https://www.go-mploy.com/academy/cv-writing-masterclass");
    expect((ld.provider as { name: string }).name).toBe("M-Ploy");
    expect(ld).not.toHaveProperty("aggregateRating");
    expect(ld).not.toHaveProperty("offers");
  });

  it("every course slug is in the sitemap generator and generated sitemap", () => {
    const script = readFileSync(join(process.cwd(), "scripts/generate-sitemap.mjs"), "utf8");
    const sitemap = readFileSync(join(process.cwd(), "public/sitemap.xml"), "utf8");
    for (const course of ACADEMY_COURSES) {
      expect(script, course.slug).toContain(`"${course.slug}"`);
      expect(sitemap, course.slug).toContain(
        `https://www.go-mploy.com/academy/${course.slug}`,
      );
    }
  });
});
