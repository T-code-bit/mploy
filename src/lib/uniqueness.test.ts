import { describe, expect, it } from "vitest";
import {
  KENYA_COUNTIES, countyForLocation, countJobsByCounty,
  computeTrustScore, emptyTrustSignals, profileCompleteness,
  jobMatchesAlert, kenyaWhatsAppDigits, whatsAppShareJobUrl, whatsAppSubscribeUrl,
  INTERVIEW_QUESTIONS, scoreInterviewAnswers,
} from "./uniqueness";

describe("counties", () => {
  it("has exactly 47 unique counties", () => {
    expect(KENYA_COUNTIES).toHaveLength(47);
    expect(new Set(KENYA_COUNTIES.map((c) => c.name)).size).toBe(47);
  });
  it("maps towns to counties", () => {
    expect(countyForLocation("Eldoret")).toBe("Uasin Gishu");
    expect(countyForLocation("Westlands, Nairobi")).toBe("Nairobi");
    expect(countyForLocation("Thika, Kiambu")).toBe("Kiambu");
    expect(countyForLocation("Athi River")).toBe("Machakos");
    expect(countyForLocation("Remote")).toBeNull();
    expect(countyForLocation("")).toBeNull();
    expect(countyForLocation(null)).toBeNull();
  });
  it("counts real jobs per county incl. zeros", () => {
    const { counts, remote, unmapped } = countJobsByCounty([
      { location: "Nairobi", is_verified: true },
      { location: "Eldoret" },
      { location: "Remote" },
      { location: "Somewhere unknown" },
    ]);
    expect(counts).toHaveLength(47);
    expect(counts.find((c) => c.county === "Nairobi")).toMatchObject({ jobs: 1, verified: 1 });
    expect(counts.find((c) => c.county === "Uasin Gishu")?.jobs).toBe(1);
    expect(counts.find((c) => c.county === "Lamu")?.jobs).toBe(0);
    expect(remote).toBe(1);
    expect(unmapped).toBe(1);
  });
});

describe("trust score", () => {
  it("is 0 for no signals and 100 for full signals", () => {
    expect(computeTrustScore(emptyTrustSignals()).score).toBe(0);
    const full = computeTrustScore({
      profileCompleteness: 100, emailVerified: true, academyLessons: 36,
      academyCertificate: true, hasCv: true, applications: 5, positiveOutcomes: 2,
      employerVerified: true, verifiedListings: 2, approvedListings: 2,
    });
    expect(full.score).toBe(100);
    expect(full.level).toBe("Highly trusted");
    expect(full.factors.reduce((s, f) => s + f.max, 0)).toBe(100);
  });
  it("caps runaway inputs", () => {
    const s = computeTrustScore({
      ...emptyTrustSignals(), profileCompleteness: 500, academyLessons: 999,
      applications: 999, positiveOutcomes: 999, approvedListings: 999,
    });
    expect(s.score).toBeLessThanOrEqual(100);
  });
  it("profile completeness counts filled fields", () => {
    expect(profileCompleteness(null)).toBe(0);
    expect(profileCompleteness({ full_name: "A", phone: "07", address: "", bio: null })).toBe(33);
  });
});

describe("whatsapp alerts", () => {
  const job = { title: "Driver", company: "Acme", location: "Eldoret", category: "Transport", type: "Full-time", is_verified: true };
  it("matches only opted-in members with matching county/category", () => {
    expect(jobMatchesAlert(job, { optIn: false, counties: [], categories: [] })).toBe(false);
    expect(jobMatchesAlert(job, { optIn: true, counties: [], categories: [] })).toBe(true);
    expect(jobMatchesAlert(job, { optIn: true, counties: ["Uasin Gishu"], categories: [] })).toBe(true);
    expect(jobMatchesAlert(job, { optIn: true, counties: ["Nairobi"], categories: [] })).toBe(false);
    expect(jobMatchesAlert(job, { optIn: true, counties: [], categories: ["Transport"] })).toBe(true);
    expect(jobMatchesAlert(job, { optIn: true, counties: [], categories: ["Health"] })).toBe(false);
    expect(jobMatchesAlert({ ...job, location: "Remote" }, { optIn: true, counties: ["Nairobi"], categories: [] })).toBe(true);
  });
  it("normalises Kenyan numbers", () => {
    expect(kenyaWhatsAppDigits("+254 793 264 418")).toBe("254793264418");
    expect(kenyaWhatsAppDigits("0793264418")).toBe("254793264418");
    expect(kenyaWhatsAppDigits("123")).toBeNull();
  });
  it("builds wa.me share + subscribe links", () => {
    expect(whatsAppShareJobUrl(job)).toContain("https://wa.me/?text=");
    expect(decodeURIComponent(whatsAppShareJobUrl(job))).toContain("Driver at Acme");
    const sub = whatsAppSubscribeUrl({ optIn: true, counties: ["Nakuru"], categories: [] });
    expect(sub).toContain("https://wa.me/254793264418?text=");
    expect(decodeURIComponent(sub)).toContain("Nakuru");
  });
});

describe("mock interview", () => {
  it("has EN and SW question sets", () => {
    expect(INTERVIEW_QUESTIONS.en).toHaveLength(5);
    expect(INTERVIEW_QUESTIONS.sw).toHaveLength(5);
  });
  it("scores fuller, example-based answers higher", () => {
    const weak = scoreInterviewAnswers(["I am good."]);
    const strong = scoreInterviewAnswers([
      "First, I trained as a driver, then I worked for two years delivering goods across Eldoret. For example, when I reorganised our routes, deliveries finished earlier and the result was happier customers and fewer complaints every single week.",
    ]);
    expect(strong.score).toBeGreaterThan(weak.score);
    expect(scoreInterviewAnswers([]).score).toBe(0);
  });
});
