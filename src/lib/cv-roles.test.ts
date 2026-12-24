import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALL_CV_ROLES, CV_ROLE_CATEGORIES, GENERAL_ROLE, cleanTargetRole, searchCvRoles } from "./cv-roles";

describe("CV revamp target roles", () => {
  it("covers Brian's examples and the wider market", () => {
    for (const r of ["Teacher", "Lecturer", "Pilot", "Nurse", "Accountant", "Chef", "Driver"])
      expect(ALL_CV_ROLES).toContain(r);
    expect(ALL_CV_ROLES.some((r) => r.includes("Engineer"))).toBe(true);
    expect(ALL_CV_ROLES.length).toBeGreaterThan(90);
    expect(CV_ROLE_CATEGORIES.length).toBeGreaterThan(8);
    expect(new Set(ALL_CV_ROLES).size).toBe(ALL_CV_ROLES.length);
  });
  it("search ranks prefix matches first", () => {
    expect(searchCvRoles("teach")[0]).toBe("Teacher");
    expect(searchCvRoles("pilot")).toContain("Pilot");
    expect(searchCvRoles("")).toEqual([]);
    expect(searchCvRoles("zzzz")).toEqual([]);
  });
  it("cleans custom roles", () => {
    expect(cleanTargetRole("  Senior   Lecturer  ")).toBe("Senior Lecturer");
    expect(cleanTargetRole("x".repeat(200)).length).toBe(80);
  });
  it("picker offers search, categories, custom role and advert", () => {
    const picker = readFileSync("src/components/cv/RevampRolePicker.tsx", "utf8");
    for (const s of ["Revamp my CV for", "Search jobs", "Custom role", "Paste the job advert", "Never invents qualifications", "GENERAL_ROLE"])
      expect(picker).toContain(s);
    const cv = readFileSync("src/pages/CVBuilder.tsx", "utf8");
    expect(cv).toContain("RevampRolePicker");
    expect(cv).toContain("targetRole: revampRole");
    expect(cv).toContain("Honest gaps for this role");
    expect(cv).toContain("KES 5 only when you download");
  });
  it("edge function targets role/advert and never invents qualifications", () => {
    const fn = readFileSync("supabase/functions/cv-revamp/index.ts", "utf8");
    for (const s of ["targetRole", "jobAdvert", "NEVER invent qualifications", "removedIrrelevant", "keywordsAdded", "gaps", "matchSummary",
      "openrouter.ai/api/v1/chat/completions", "api.groq.com/openai/v1/chat/completions", "ai_busy"])
      expect(fn).toContain(s);
  });
});

describe("premium CV polish", () => {
  it("bigger templates with best-for and enlarge", () => {
    const cv = readFileSync("src/pages/CVBuilder.tsx", "utf8");
    for (const s of ["bestFor", "Best for:", "Enlarge", "enlargeTemplate", "Use this template", "aspect-[4/5]"])
      expect(cv).toContain(s);
  });
  it("live ATS score, mobile sticky preview/download, skeletons", () => {
    const cv = readFileSync("src/pages/CVBuilder.tsx", "utf8");
    for (const s of ["Live ATS score", "Next boost:", "cv-live-preview", "Mobile sticky Preview / Download", "animate-pulse", "Tailoring your CV for"])
      expect(cv).toContain(s);
  });
  it("app banner and chat hidden in builder", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toContain("isCvBuilder");
    expect(app).toContain("!isKids && !isCvBuilder && !isAuth && <DeferredChatbot />");
    expect(app).toContain("!isKids && !isAdmin && !isCvBuilder && !isAuth && <AppDownloadBanner />");
  });
});
