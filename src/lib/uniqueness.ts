/**
 * M-Ploy uniqueness suite — pure logic (no I/O).
 * Trust Score, Kenya counties, WhatsApp job alerts, AI mock interviews.
 * Everything here is computed from real platform signals only; no
 * invented stats, testimonials or employer logos anywhere downstream.
 */

/* ------------------------------------------------------------------ */
/* Kenya's 47 counties                                                 */
/* ------------------------------------------------------------------ */

export interface County {
  name: string;
  region: string;
  /** Towns / spellings that should match this county in job locations. */
  aliases: string[];
}

export const KENYA_COUNTIES: County[] = [
  { name: "Mombasa", region: "Coast", aliases: ["mombasa"] },
  { name: "Kwale", region: "Coast", aliases: ["kwale", "diani", "ukunda"] },
  { name: "Kilifi", region: "Coast", aliases: ["kilifi", "malindi", "watamu", "mtwapa"] },
  { name: "Tana River", region: "Coast", aliases: ["tana river", "hola", "garsen"] },
  { name: "Lamu", region: "Coast", aliases: ["lamu"] },
  { name: "Taita Taveta", region: "Coast", aliases: ["taita taveta", "taita-taveta", "voi", "wundanyi", "taveta"] },
  { name: "Garissa", region: "North Eastern", aliases: ["garissa"] },
  { name: "Wajir", region: "North Eastern", aliases: ["wajir"] },
  { name: "Mandera", region: "North Eastern", aliases: ["mandera"] },
  { name: "Marsabit", region: "Eastern", aliases: ["marsabit", "moyale"] },
  { name: "Isiolo", region: "Eastern", aliases: ["isiolo"] },
  { name: "Meru", region: "Eastern", aliases: ["meru", "maua", "timau"] },
  { name: "Tharaka Nithi", region: "Eastern", aliases: ["tharaka nithi", "tharaka-nithi", "chuka"] },
  { name: "Embu", region: "Eastern", aliases: ["embu", "runyenjes"] },
  { name: "Kitui", region: "Eastern", aliases: ["kitui", "mwingi"] },
  { name: "Machakos", region: "Eastern", aliases: ["machakos", "athi river", "mlolongo", "kangundo"] },
  { name: "Makueni", region: "Eastern", aliases: ["makueni", "wote", "emali", "kibwezi"] },
  { name: "Nyandarua", region: "Central", aliases: ["nyandarua", "ol kalou", "engineer"] },
  { name: "Nyeri", region: "Central", aliases: ["nyeri", "othaya", "karatina"] },
  { name: "Kirinyaga", region: "Central", aliases: ["kirinyaga", "kerugoya", "kutus", "sagana"] },
  { name: "Murang'a", region: "Central", aliases: ["murang'a", "muranga", "murang’a"] },
  { name: "Kiambu", region: "Central", aliases: ["kiambu", "thika", "ruiru", "juja", "kikuyu", "limuru", "githurai", "kahawa", "ruaka", "banana"] },
  { name: "Turkana", region: "Rift Valley", aliases: ["turkana", "lodwar", "kakuma"] },
  { name: "West Pokot", region: "Rift Valley", aliases: ["west pokot", "kapenguria"] },
  { name: "Samburu", region: "Rift Valley", aliases: ["samburu", "maralal"] },
  { name: "Trans Nzoia", region: "Rift Valley", aliases: ["trans nzoia", "trans-nzoia", "kitale"] },
  { name: "Uasin Gishu", region: "Rift Valley", aliases: ["uasin gishu", "eldoret", "moi's bridge"] },
  { name: "Elgeyo Marakwet", region: "Rift Valley", aliases: ["elgeyo marakwet", "elgeyo-marakwet", "iten", "kapsowar"] },
  { name: "Nandi", region: "Rift Valley", aliases: ["nandi", "kapsabet"] },
  { name: "Baringo", region: "Rift Valley", aliases: ["baringo", "kabarnet", "eldama ravine"] },
  { name: "Laikipia", region: "Rift Valley", aliases: ["laikipia", "nanyuki", "nyahururu", "rumuruti"] },
  { name: "Nakuru", region: "Rift Valley", aliases: ["nakuru", "naivasha", "gilgil", "molo", "rongai"] },
  { name: "Narok", region: "Rift Valley", aliases: ["narok", "kilgoris", "maasai mara"] },
  { name: "Kajiado", region: "Rift Valley", aliases: ["kajiado", "ngong", "kitengela", "ongata rongai", "kiserian", "namanga"] },
  { name: "Kericho", region: "Rift Valley", aliases: ["kericho", "litein"] },
  { name: "Bomet", region: "Rift Valley", aliases: ["bomet", "sotik"] },
  { name: "Kakamega", region: "Western", aliases: ["kakamega", "mumias", "butere"] },
  { name: "Vihiga", region: "Western", aliases: ["vihiga", "mbale", "luanda"] },
  { name: "Bungoma", region: "Western", aliases: ["bungoma", "webuye", "kimilili"] },
  { name: "Busia", region: "Western", aliases: ["busia", "malaba"] },
  { name: "Siaya", region: "Nyanza", aliases: ["siaya", "bondo", "ugenya"] },
  { name: "Kisumu", region: "Nyanza", aliases: ["kisumu", "ahero", "maseno"] },
  { name: "Homa Bay", region: "Nyanza", aliases: ["homa bay", "homabay", "mbita", "oyugis"] },
  { name: "Migori", region: "Nyanza", aliases: ["migori", "rongo", "awendo", "isebania"] },
  { name: "Kisii", region: "Nyanza", aliases: ["kisii", "ogembo"] },
  { name: "Nyamira", region: "Nyanza", aliases: ["nyamira", "keroka"] },
  { name: "Nairobi", region: "Nairobi", aliases: ["nairobi", "westlands", "cbd", "upper hill", "upperhill", "industrial area", "kasarani", "embakasi", "karen", "ruaka"] },
];

export const COUNTY_NAMES = KENYA_COUNTIES.map((c) => c.name);

const norm = (s: string) => s.toLowerCase().replace(/[’]/g, "'").trim();

/** Best-effort county for a free-text job location; null when unknown/remote. */
export function countyForLocation(location: string | null | undefined): string | null {
  if (!location) return null;
  const text = norm(location);
  if (!text || text.includes("remote") || text.includes("anywhere")) return null;
  // Longest alias first so "athi river" beats a shorter accidental match.
  const matches = KENYA_COUNTIES.flatMap((c) =>
    c.aliases.filter((a) => text.includes(norm(a))).map((a) => ({ county: c.name, len: a.length })),
  ).sort((a, b) => b.len - a.len);
  return matches[0]?.county ?? null;
}

export interface CountyJobCount { county: string; region: string; jobs: number; verified: number }

/** Real counts per county from live job rows (all 47, zeros included). */
export function countJobsByCounty(
  jobs: { location?: string | null; is_verified?: boolean | null }[],
): { counts: CountyJobCount[]; unmapped: number; remote: number } {
  const byName = new Map(KENYA_COUNTIES.map((c) => [c.name, { county: c.name, region: c.region, jobs: 0, verified: 0 }]));
  let unmapped = 0;
  let remote = 0;
  for (const job of jobs) {
    const loc = norm(job.location ?? "");
    if (loc.includes("remote")) { remote += 1; continue; }
    const county = countyForLocation(job.location);
    if (!county) { unmapped += 1; continue; }
    const row = byName.get(county)!;
    row.jobs += 1;
    if (job.is_verified) row.verified += 1;
  }
  return { counts: [...byName.values()], unmapped, remote };
}

/* ------------------------------------------------------------------ */
/* Trust Score — computed from real signals only                       */
/* ------------------------------------------------------------------ */

export interface TrustSignals {
  /** 0–100 profile completeness (name, phone, address, bio, about, avatar). */
  profileCompleteness: number;
  emailVerified: boolean;
  /** Academy lessons completed, 0–36. */
  academyLessons: number;
  academyCertificate: boolean;
  /** Has a CV on file (application CV / CV entitlement). */
  hasCv: boolean;
  applications: number;
  /** Applications shortlisted / hired / accepted. */
  positiveOutcomes: number;
  /** Admin-verified employer badge (employers) or verified listings posted. */
  employerVerified: boolean;
  verifiedListings: number;
  /** Marketplace listings approved by admin review. */
  approvedListings: number;
}

export const emptyTrustSignals = (): TrustSignals => ({
  profileCompleteness: 0, emailVerified: false, academyLessons: 0,
  academyCertificate: false, hasCv: false, applications: 0,
  positiveOutcomes: 0, employerVerified: false, verifiedListings: 0,
  approvedListings: 0,
});

export interface TrustFactor { key: string; label: string; earned: number; max: number; hint: string }
export interface TrustScore { score: number; level: string; factors: TrustFactor[] }

export const ACADEMY_TOTAL_LESSONS = 36;

export function computeTrustScore(s: TrustSignals): TrustScore {
  const clamp = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(n)));
  const factors: TrustFactor[] = [
    {
      key: "profile", label: "Complete profile", max: 25,
      earned: clamp((Math.max(0, Math.min(100, s.profileCompleteness)) / 100) * 25, 25),
      hint: "Add your name, phone, location, bio and photo in Profile Settings.",
    },
    {
      key: "email", label: "Verified email", max: 10,
      earned: s.emailVerified ? 10 : 0,
      hint: "Confirm your email address from the sign-in link we sent you.",
    },
    {
      key: "academy", label: "Skills Academy progress", max: 20,
      earned: s.academyCertificate
        ? 20
        : clamp((Math.min(s.academyLessons, ACADEMY_TOTAL_LESSONS) / ACADEMY_TOTAL_LESSONS) * 15, 15),
      hint: "Complete Academy lessons — all 36 earns the verifiable certificate.",
    },
    {
      key: "cv", label: "CV on file", max: 15,
      earned: s.hasCv ? 15 : 0,
      hint: "Build or upload a CV in the CV Builder.",
    },
    {
      key: "applications", label: "Active job search", max: 10,
      earned: clamp(Math.min(s.applications, 5) * 1 + Math.min(s.positiveOutcomes, 2) * 2.5, 10),
      hint: "Apply to jobs that fit you; shortlists and hires count extra.",
    },
    {
      key: "employer", label: "Verified employer / listings", max: 10,
      earned: s.employerVerified ? 10 : clamp(Math.min(s.verifiedListings, 2) * 5, 10),
      hint: "Employers: listings that pass M-Ploy verification carry the badge.",
    },
    {
      key: "marketplace", label: "Approved marketplace listings", max: 10,
      earned: clamp(Math.min(s.approvedListings, 2) * 5, 10),
      hint: "Sellers: listings approved after admin review build trust.",
    },
  ];
  const score = factors.reduce((sum, f) => sum + f.earned, 0);
  const level =
    score >= 85 ? "Highly trusted" :
    score >= 65 ? "Trusted" :
    score >= 40 ? "Building trust" :
    score >= 15 ? "Getting started" : "New member";
  return { score, level, factors };
}

/** Profile completeness from the real profile fields we store. */
export function profileCompleteness(p: {
  full_name?: string | null; phone?: string | null; address?: string | null;
  bio?: string | null; about?: string | null; avatar_url?: string | null;
} | null | undefined): number {
  if (!p) return 0;
  const fields = [p.full_name, p.phone, p.address, p.bio, p.about, p.avatar_url];
  const filled = fields.filter((f) => (f ?? "").trim().length > 0).length;
  return Math.round((filled / fields.length) * 100);
}

/* ------------------------------------------------------------------ */
/* WhatsApp job alerts                                                 */
/* ------------------------------------------------------------------ */

export interface WhatsAppAlertPrefs {
  optIn: boolean;
  counties: string[];
  categories: string[];
}

export interface AlertJob {
  title: string; company: string; location?: string | null;
  category?: string | null; type?: string | null; is_verified?: boolean | null;
}

/**
 * Matching logic for WhatsApp alerts. Used today to show the member
 * exactly which live jobs their preferences match; the same predicate
 * is what an automated WhatsApp Business API sender would run once
 * credentials exist (no automated sends happen before then).
 */
export function jobMatchesAlert(job: AlertJob, prefs: WhatsAppAlertPrefs): boolean {
  if (!prefs.optIn) return false;
  const countyOk =
    prefs.counties.length === 0 ||
    prefs.counties.some((c) => countyForLocation(job.location) === c) ||
    norm(job.location ?? "").includes("remote");
  const categoryOk =
    prefs.categories.length === 0 ||
    prefs.categories.some((c) => norm(c) === norm(job.category ?? "") || norm(c) === norm(job.type ?? ""));
  return countyOk && categoryOk;
}

/** Normalise a Kenyan phone number to wa.me digits, or null. */
export function kenyaWhatsAppDigits(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`;
  return null;
}

export const SITE_ORIGIN = "https://www.go-mploy.com";

export function whatsAppShareJobUrl(job: AlertJob & { id?: string }): string {
  const text =
    `Job on M-Ploy: ${job.title} at ${job.company}` +
    (job.location ? ` (${job.location})` : "") +
    (job.is_verified ? " — Verified listing ✓" : "") +
    `\nApply here: ${SITE_ORIGIN}/jobs?q=${encodeURIComponent(job.title)}` +
    `\nNever pay anyone to apply.`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Subscribe deep link: opens WhatsApp to the M-Ploy contact number with
 * the member's alert preferences prefilled, so opting in works today
 * without a WhatsApp Business API account.
 */
export function whatsAppSubscribeUrl(prefs: WhatsAppAlertPrefs, contactDigits = "254793264418"): string {
  const parts = ["Hello M-Ploy, please send me WhatsApp job alerts."];
  if (prefs.counties.length) parts.push(`Counties: ${prefs.counties.join(", ")}.`);
  if (prefs.categories.length) parts.push(`Categories: ${prefs.categories.join(", ")}.`);
  return `https://wa.me/${contactDigits}?text=${encodeURIComponent(parts.join(" "))}`;
}

/* ------------------------------------------------------------------ */
/* AI mock interviews (English / Kiswahili)                            */
/* ------------------------------------------------------------------ */

export type InterviewLang = "en" | "sw";

export const INTERVIEW_QUESTIONS: Record<InterviewLang, string[]> = {
  en: [
    "Tell me about yourself and the kind of work you are looking for.",
    "What is your strongest skill, and can you give an example of using it?",
    "Tell me about a challenge you faced at work or school and how you handled it.",
    "Why should an employer hire you over other candidates?",
    "Where do you see yourself in two years, and how does this job fit that plan?",
  ],
  sw: [
    "Niambie kuhusu wewe mwenyewe na aina ya kazi unayotafuta.",
    "Ujuzi wako mkubwa zaidi ni upi, na unaweza kutoa mfano wa kuutumia?",
    "Niambie kuhusu changamoto uliyokutana nayo kazini au shuleni na jinsi ulivyoishughulikia.",
    "Kwa nini mwajiri akuchague wewe badala ya wagombea wengine?",
    "Unajiona wapi baada ya miaka miwili, na kazi hii inafaa vipi mpango huo?",
  ],
};

export const INTERVIEW_COPY = {
  en: {
    title: "AI Mock Interview",
    intro: "Practise a real interview in English or Kiswahili. Answer by typing or speaking; the AI interviewer follows up and scores your answers at the end.",
    start: "Start interview", send: "Send answer", finish: "Finish & get my score",
    speak: "Speak", listen: "Listen", yourAnswer: "Type your answer…",
    scoreTitle: "Your interview score",
  },
  sw: {
    title: "Mahojiano ya Majaribio ya AI",
    intro: "Fanya mazoezi ya mahojiano halisi kwa Kiingereza au Kiswahili. Jibu kwa kuandika au kuongea; mhojaji wa AI atauliza zaidi na kukupa alama mwishoni.",
    start: "Anza mahojiano", send: "Tuma jibu", finish: "Maliza & nipate alama",
    speak: "Ongea", listen: "Sikiliza", yourAnswer: "Andika jibu lako…",
    scoreTitle: "Alama zako za mahojiano",
  },
} as const;

const EXAMPLE_MARKERS = ["for example", "for instance", "when i", "kwa mfano", "wakati", "nilipo", "because", "kwa sababu"];
const STRUCTURE_MARKERS = ["first", "then", "finally", "result", "kwanza", "kisha", "mwishowe", "matokeo"];

/**
 * Transparent local scoring of interview answers (length, concrete
 * examples, structure). The AI interviewer adds qualitative feedback;
 * this score never depends on invented benchmarks.
 */
export function scoreInterviewAnswers(answers: string[]): {
  score: number; answered: number; avgWords: number; tips: string[];
} {
  const clean = answers.map((a) => a.trim()).filter(Boolean);
  if (clean.length === 0) return { score: 0, answered: 0, avgWords: 0, tips: ["Answer at least one question to get a score."] };
  const words = clean.map((a) => a.split(/\s+/).filter(Boolean).length);
  const avgWords = Math.round(words.reduce((a, b) => a + b, 0) / words.length);
  const lengthScore = Math.min(40, Math.round((avgWords / 60) * 40));
  const exampleHits = clean.filter((a) => EXAMPLE_MARKERS.some((m) => norm(a).includes(m))).length;
  const exampleScore = Math.round((exampleHits / clean.length) * 30);
  const structureHits = clean.filter((a) => STRUCTURE_MARKERS.some((m) => norm(a).includes(m))).length;
  const structureScore = Math.round((structureHits / clean.length) * 30);
  const tips: string[] = [];
  if (avgWords < 40) tips.push("Give fuller answers — aim for 40–80 words with a real example.");
  if (exampleHits < clean.length) tips.push("Add a concrete example (“For example, when I…”) to every answer.");
  if (structureHits === 0) tips.push("Structure answers: situation → what you did → result.");
  if (tips.length === 0) tips.push("Strong answers — keep practising out loud to build confidence.");
  return { score: lengthScore + exampleScore + structureScore, answered: clean.length, avgWords, tips };
}
