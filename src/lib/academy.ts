/**
 * Ready-to-Work Academy catalogue — the actual courses and lessons
 * available on M-Ploy today (8 courses, 36 lessons). Counts shown in the
 * UI are computed from this data, not marketing numbers. Content is
 * original, written for Kenyan job seekers and early-career professionals;
 * a verifiable certificate is awarded only to Premium learners completing all 36 lessons; no accreditations or outcome statistics are claimed.
 *
 * Plan gating: lessons unlock in catalogue order up to the plan's lesson
 * allowance (see SUBSCRIPTION_TIERS in ./subscription — Free 3, Basic 10,
 * Premium all). Progress is stored on the reader's device only
 * (localStorage); there is no academy enrollment/progress table.
 */

export interface LessonSection {
  heading: string;
  body: string;
}

export interface SelfCheckQuestion {
  question: string;
  answer: string;
}

export interface AcademyLesson {
  slug: string;
  title: string;
  /** Estimated reading time in minutes. */
  minutes: number;
  /** One-paragraph summary shown in the course curriculum. */
  summary: string;
  sections: LessonSection[];
  /** A worked Kenyan workplace example. */
  example: { title: string; body: string };
  dos: string[];
  donts: string[];
  checklist: string[];
  selfCheck: SelfCheckQuestion[];
  /** The single next action to take after reading. */
  nextStep: string;
  /** Key takeaways, also shown in the curriculum list. */
  points: string[];
}

export interface AcademyCourse {
  /** Stable numeric id — part of the on-device progress key. Do not renumber. */
  id: number;
  slug: string;
  title: string;
  category: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  summary: string;
  overview: string;
  whoFor: string[];
  outcomes: string[];
  prerequisites: string[];
  /** Human effort estimate beyond raw reading minutes. */
  effort: string;
  /** Practical exercises/assignments for the course as a whole. */
  exercises: string[];
  careerRelevance: { roles: string[]; note: string };
  lessons: AcademyLesson[];
}

export const PROGRESS_KEY = "mploy-academy-completed";
export const LAST_LESSON_KEY = "mploy-academy-last-lesson";

/** Progress key kept compatible with the original in-page reader: "courseId:index". */
export const lessonKey = (course: AcademyCourse, index: number): string =>
  `${course.id}:${index}`;

export const courseMinutes = (course: AcademyCourse): number =>
  course.lessons.reduce((sum, l) => sum + l.minutes, 0);

export const findCourse = (slug: string | undefined): AcademyCourse | null =>
  ACADEMY_COURSES.find((c) => c.slug === slug) ?? null;

export const findLesson = (
  course: AcademyCourse,
  lessonSlug: string | undefined,
): { lesson: AcademyLesson; index: number } | null => {
  const index = course.lessons.findIndex((l) => l.slug === lessonSlug);
  return index === -1 ? null : { lesson: course.lessons[index], index };
};

/**
 * Lessons unlock in catalogue order up to the plan's allowance: Free gets
 * the first 3 lessons of course 1, Basic the first 10 across courses 1–2,
 * Premium everything.
 */
export const unlockedLessonKeys = (
  courses: AcademyCourse[],
  maxLessons: number,
): Set<string> => {
  const unlocked = new Set<string>();
  let count = 0;
  for (const course of courses) {
    course.lessons.forEach((_, i) => {
      if (count < maxLessons) unlocked.add(lessonKey(course, i));
      count += 1;
    });
  }
  return unlocked;
};

export const courseUnlockedCount = (
  course: AcademyCourse,
  unlocked: Set<string>,
): number => course.lessons.filter((_, i) => unlocked.has(lessonKey(course, i))).length;

/* ------------------------------------------------------------------ */
/* On-device progress (localStorage only — saved on this device)       */
/* ------------------------------------------------------------------ */

export interface KeyValueStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export const loadCompleted = (storage: KeyValueStorage | null): string[] => {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(PROGRESS_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((k): k is string => typeof k === "string")
      : [];
  } catch {
    return [];
  }
};

export const saveCompleted = (storage: KeyValueStorage | null, completed: string[]): void => {
  try {
    storage?.setItem(PROGRESS_KEY, JSON.stringify(completed));
  } catch {
    /* ignore — progress simply won't persist */
  }
};

export const toggleCompleted = (completed: string[], key: string): string[] =>
  completed.includes(key) ? completed.filter((k) => k !== key) : [...completed, key];

export interface LastLesson {
  courseSlug: string;
  lessonSlug: string;
}

export const loadLastLesson = (storage: KeyValueStorage | null): LastLesson | null => {
  if (!storage) return null;
  try {
    const parsed: unknown = JSON.parse(storage.getItem(LAST_LESSON_KEY) ?? "null");
    if (typeof parsed !== "object" || parsed === null) return null;
    const { courseSlug, lessonSlug } = parsed as Record<string, unknown>;
    return typeof courseSlug === "string" && typeof lessonSlug === "string"
      ? { courseSlug, lessonSlug }
      : null;
  } catch {
    return null;
  }
};

export const saveLastLesson = (storage: KeyValueStorage | null, last: LastLesson): void => {
  try {
    storage?.setItem(LAST_LESSON_KEY, JSON.stringify(last));
  } catch {
    /* ignore */
  }
};

export interface CourseProgress {
  done: number;
  total: number;
  percent: number;
}

export const courseProgress = (
  course: AcademyCourse,
  completed: string[],
): CourseProgress => {
  const done = course.lessons.filter((_, i) => completed.includes(lessonKey(course, i))).length;
  const total = course.lessons.length;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
};

export interface ResumeTarget {
  course: AcademyCourse;
  lesson: AcademyLesson;
  index: number;
  /** "last" = pick up the lesson last opened; "next" = next unfinished unlocked lesson. */
  reason: "last" | "next";
}

/**
 * Where "Continue where you left off" should point: the last lesson opened
 * if it is unfinished and still unlocked, otherwise the first unfinished
 * unlocked lesson in catalogue order. Null when everything unlocked is done.
 */
export const resumeTarget = (
  courses: AcademyCourse[],
  completed: string[],
  unlocked: Set<string>,
  last: LastLesson | null,
): ResumeTarget | null => {
  if (last) {
    const course = courses.find((c) => c.slug === last.courseSlug);
    const found = course ? findLesson(course, last.lessonSlug) : null;
    if (
      course &&
      found &&
      unlocked.has(lessonKey(course, found.index)) &&
      !completed.includes(lessonKey(course, found.index))
    ) {
      return { course, lesson: found.lesson, index: found.index, reason: "last" };
    }
  }
  for (const course of courses) {
    for (let i = 0; i < course.lessons.length; i += 1) {
      const key = lessonKey(course, i);
      if (unlocked.has(key) && !completed.includes(key)) {
        return { course, lesson: course.lessons[i], index: i, reason: "next" };
      }
    }
  }
  return null;
};

/** Honest schema.org Course data: provider M-Ploy, no ratings or prices. */
export const courseJsonLd = (course: AcademyCourse) => ({
  "@context": "https://schema.org",
  "@type": "Course",
  name: course.title,
  description: course.overview,
  url: `https://www.go-mploy.com/academy/${course.slug}`,
  provider: {
    "@type": "Organization",
    name: "M-Ploy",
    url: "https://www.go-mploy.com",
  },
  educationalLevel: course.level,
  teaches: course.outcomes,
  hasCourseInstance: {
    "@type": "CourseInstance",
    courseMode: "online",
    courseWorkload: `PT${courseMinutes(course)}M`,
  },
});

/* ------------------------------------------------------------------ */
/* Catalogue                                                           */
/* ------------------------------------------------------------------ */

export const ACADEMY_COURSES: AcademyCourse[] = [
  {
    id: 1, slug: "cv-writing-masterclass", title: "CV Writing Masterclass",
    category: "CV & Resume", level: "Beginner",
    summary: "Write a clear, ATS-friendly CV that shows evidence of what you can do.",
    overview:
      "Most CVs fail for boring reasons: the recruiter cannot see the fit in the first scan, the bullets describe duties instead of results, or the file confuses the software that reads it first. This course fixes all three. You will rebuild your CV section by section — headline, experience bullets, skills, format — then learn a ten-minute routine for tailoring it to each advert without rewriting it from scratch. By the end you will have a master CV you trust and a checklist that catches the small errors (wrong phone digit, stale dates) that silently end applications.",
    whoFor: [
      "First-time job seekers writing a CV from scratch",
      "Anyone whose applications get no replies and who cannot tell why",
      "Career changers who need transferable experience to read as relevant",
      "People applying through online portals that screen CVs with ATS software",
    ],
    outcomes: [
      "Structure page one so a recruiter sees role fit in under a minute",
      "Turn duty-style bullets into achievement bullets with honest numbers",
      "Format a CV that applicant tracking systems can parse correctly",
      "Tailor a master CV to a specific advert in about ten minutes",
      "Proofread systematically so contact details and dates are never wrong",
    ],
    prerequisites: [
      "A list of your jobs, attachments, volunteering or projects with rough dates",
      "One real job advert you would like to apply for, to practise against",
      "No design software needed — a word processor or the M-Ploy CV builder is enough",
    ],
    effort:
      "About 1 hour of reading across 5 lessons, plus 1–2 hours rebuilding your own CV as you go. Most learners finish over two sittings.",
    exercises: [
      "Rewrite your top five experience bullets using the action + task + result pattern, then read them to a friend and ask what they think you achieved.",
      "Take one live advert, highlight its required skills, and mark where each skill is evidenced (or missing) in your CV.",
      "Run the final-checks list on your finished CV, then send it to a trusted person and ask them to call the phone number on it.",
    ],
    careerRelevance: {
      roles: ["Customer service representative", "Sales assistant", "Administrative assistant", "Graduate trainee", "Data entry clerk"],
      note: "Almost every formal employer in Kenya — banks, telcos, NGOs, county governments, retail chains — screens by CV first, often with software. A clear, evidence-led CV is the entry ticket to interviews for all of them.",
    },
    lessons: [
      {
        slug: "what-recruiters-actually-scan-for", title: "What recruiters actually scan for", minutes: 12,
        summary: "Recruiters and ATS software scan for role keywords, recent relevant experience and measurable results. Your job in the top third of page one is to make those three things impossible to miss.",
        sections: [
          { heading: "The first scan decides", body: "A recruiter with two hundred applications does not read CVs — they scan them. In the first pass they look for three things: does this person match the job title and core skills in the advert, is their recent experience relevant, and is there evidence they achieved anything? If those answers are not visible in the top third of page one, the CV is set aside, however good page two is. Everything in this lesson is about winning that first scan honestly." },
          { heading: "Mirror the advert's language", body: "Use the exact job title from the advert in your headline if you can truthfully claim it — 'Customer Service Representative' rather than 'Hardworking Professional'. Then name your two or three strongest matching skills using the advert's own words. Recruiters search CV databases by keyword, and ATS software scores keyword matches, so the employer's vocabulary is worth more than your synonyms. Only mirror what you can evidence in an interview." },
          { heading: "Lead with proof, not biography", body: "A profile summary should be two or three lines of proof, not a life story: years of relevant experience, one measurable result, and the kind of role you want next. 'Retail sales assistant with 3 years in high-volume Nairobi supermarkets; consistently among top sellers in the branch; seeking a senior sales role' tells a recruiter more than 'I am a dynamic, self-motivated team player' ever will." },
        ],
        example: { title: "Two openings for the same person", body: "Wanjiku applies for a bank teller role. Version A opens: 'Objective: To secure a challenging position in a reputable organisation where I can utilise my skills.' Version B opens: 'Bank Operations Assistant — 2 years handling cash and M-Pesa agent float reconciliation; processed 150+ transactions daily with zero end-of-day variances in 2025.' Version B answers the scanner's three questions before the first job entry. That is the whole lesson in one swap." },
        dos: ["Put the target job title and strongest result in the top third of page one", "Use the advert's exact words for skills you genuinely have", "Keep the summary to proof: experience, result, direction"],
        donts: ["Don't open with a generic objective about 'a challenging position'", "Don't list adjectives ('dynamic', 'passionate') without evidence", "Don't bury your most relevant job below unrelated older work"],
        checklist: ["Headline names the role I am applying for", "Summary has at least one number or concrete result", "Most relevant experience is visible without scrolling", "Every keyword I mirrored is something I can discuss in an interview"],
        selfCheck: [
          { question: "What three things does the first scan look for?", answer: "Match to the job title and core skills, recent relevant experience, and measurable evidence of achievement." },
          { question: "Why mirror the advert's exact wording?", answer: "Recruiters search by keyword and ATS software scores keyword matches — the employer's vocabulary is what gets found, as long as it is truthful." },
        ],
        nextStep: "Open your current CV and rewrite only the headline and summary using the proof pattern above. Time yourself: it should take fifteen minutes.",
        points: ["Mirror the exact job title from the advert", "Put your strongest relevant result first", "Keep the CV to 1–2 pages"],
      },
      {
        slug: "writing-achievement-bullets", title: "Writing achievement bullets", minutes: 14,
        summary: "Replace duties with achievements using the pattern: action verb + what you did + measurable result. 'Served customers' becomes 'Served 80+ customers a day and kept queue times under five minutes.'",
        sections: [
          { heading: "Duties describe the job; achievements describe you", body: "'Responsible for serving customers' could be copied from the job description — it says nothing about how well you did it. An achievement bullet answers three questions: what did you do (strong verb), at what scale (numbers, frequency, size), and with what result (faster, cheaper, fewer errors, happier customers). Every employer already knows the duties of the role they advertised; what they are hiring is your track record inside those duties." },
          { heading: "Finding honest numbers", body: "You do not need a finance department to quantify your work. Count what passed through your hands: customers served per day, deliveries per week, students in your class, records entered, stock lines counted, shillings reconciled. Use ranges or 'about' where memory is fuzzy, and never invent precision you cannot defend. 'Trained 6 new cashiers' and 'reduced stock-count time from 2 days to 1' are the kind of specific, believable numbers interviewers love to ask about — so be ready to explain each one." },
          { heading: "Choosing verbs and cutting filler", body: "Start each bullet with a verb that carries ownership: led, built, reduced, trained, reconciled, resolved, introduced. Avoid 'assisted with', 'helped in' and 'was responsible for' unless you genuinely played a supporting role — and even then, name your part. Keep one achievement per bullet and three to five bullets per job; a wall of twelve bullets reads as padding and hides your best results." },
        ],
        example: { title: "From duties to evidence", body: "Otis, a store clerk in Kisumu, rewrote 'Responsible for stock taking and receiving goods' as: 'Counted and reconciled 400+ stock lines monthly; flagged slow-moving items that cut expired-goods losses; received and verified supplier deliveries worth about KES 2M per month.' Same job, but now a warehouse supervisor reading it can picture the scale of his work and trusts him with bigger stock." },
        dos: ["Start with a strong ownership verb", "Add scale: how many, how often, how much", "End with the result where you can"],
        donts: ["Don't copy duties straight from a job description", "Don't invent numbers you cannot explain in an interview", "Don't write twelve bullets when four strong ones will do"],
        checklist: ["Every bullet starts with a verb", "At least half my bullets contain a number", "No bullet begins with 'responsible for'", "I can explain every figure if asked"],
        selfCheck: [
          { question: "What is the achievement-bullet pattern?", answer: "Action verb + what you did (with scale) + measurable result." },
          { question: "What if you don't know exact figures?", answer: "Use honest approximations — counts, ranges, frequencies — and be ready to explain how you estimated them. Never fabricate precision." },
        ],
        nextStep: "Pick your most recent job and rewrite its bullets with the pattern. Aim for four bullets, each with a verb and at least two with numbers.",
        points: ["Start with a strong verb", "Add a number wherever you honestly can", "One achievement per bullet"],
      },
      {
        slug: "beating-the-ats-honestly", title: "Beating the ATS honestly", minutes: 12,
        summary: "Applicant tracking systems parse headings, dates and keywords. Use standard section headings, a single column, and keywords taken truthfully from the job description — never hide white text or stuff keywords you cannot evidence.",
        sections: [
          { heading: "What the software does", body: "An applicant tracking system (ATS) reads your CV file, extracts text, and files it into fields: name, contact, job titles, employers, dates, skills. Recruiters then search and filter those fields. If your CV uses tables, text boxes, columns or images for key content, the parser may scramble or drop it — your experience can literally become invisible even though the PDF looks beautiful to a human. Large Kenyan employers and recruitment agencies use these systems, so format is not decoration; it is data entry." },
          { heading: "A format that parses cleanly", body: "Use a single column, standard headings (Work Experience, Education, Skills), a common font, and dates written consistently, such as 'Jan 2023 – Mar 2025'. Put contact details in the body of the document, not only in a header or footer, which some parsers skip. Save as PDF unless the advert asks for Word, and name the file clearly. You can test parseability yourself: copy all the text out of your PDF and paste it into a plain document — if it reads in the right order, most parsers will manage it too." },
          { heading: "Keywords without cheating", body: "Include the skills and tools named in the advert where you genuinely have them: 'Excel pivot tables', 'point of sale (POS)', 'KYC documentation'. Spell out an acronym once with its short form so either search finds you. Never hide white-on-white keyword lists or claim tools you have never opened — recruiters spot stuffing instantly, and an interview will expose it within minutes. Honest keywords plus clean format is the whole trick; there is no secret hack worth your credibility." },
        ],
        example: { title: "The invisible CV", body: "Achieng sent a designed two-column CV with her skills inside a sidebar graphic to a Nairobi insurer's portal. The parser read the main column only, so her application showed no skills at all and was filtered out before a human saw it. The same content in a single column with a plain 'Skills' heading passed the filter on her next application. Nothing about her experience changed — only whether the software could read it." },
        dos: ["Use standard headings and a single column", "Write dates consistently, e.g. Jan 2023 – Mar 2025", "Test by copy-pasting your PDF into plain text"],
        donts: ["Don't put key content in tables, text boxes or images", "Don't hide keywords in white text", "Don't claim tools or skills you cannot demonstrate"],
        checklist: ["Headings are standard words an ATS expects", "Contact details are in the document body", "Copy-paste test reads in the correct order", "File saved as PDF and named YourName-CV.pdf"],
        selfCheck: [
          { question: "Why can a beautiful CV fail an ATS?", answer: "Parsers extract text into fields; tables, columns and graphics can scramble or drop content, so experience and skills never reach the recruiter's search." },
          { question: "What is the quick self-test for parseability?", answer: "Copy all text from the PDF into a plain document and check it reads in the right order with nothing missing." },
        ],
        nextStep: "Run the copy-paste test on your CV today. Fix any scrambled sections before your next portal application.",
        points: ["Use standard headings: Experience, Education, Skills", "Avoid tables and text boxes for key content", "Save and send as PDF unless told otherwise"],
      },
      {
        slug: "tailoring-for-each-application", title: "Tailoring for each application", minutes: 11,
        summary: "Keep one master CV, then spend ten minutes per application reordering bullets and swapping in the employer's language for skills you genuinely have.",
        sections: [
          { heading: "One master, many tailored copies", body: "Your master CV is the long, complete record: every job, project, course and achievement bullet you might ever use. You never send the master. For each application you copy it and cut, reorder and reword so the copy speaks directly to that advert. This is faster and far more effective than writing a new CV each time or sending the same generic file everywhere. Keep the master updated whenever you finish a project or learn a tool, while the details and numbers are fresh." },
          { heading: "The ten-minute tailoring routine", body: "Read the advert and underline the five requirements that matter most. Then: adjust the headline to the exact job title; reorder bullets in each job so the most relevant achievement is first; swap your wording for the employer's wording where it means the same thing ('stock control' to 'inventory management'); delete bullets and older jobs that add nothing for this role; and check the skills section lists what the advert asks for, in roughly their order. Ten focused minutes beats an hour of anxious rewriting." },
          { heading: "Tailoring is emphasis, not invention", body: "Reordering and rewording is honest; inventing a job title, stretching dates or claiming a qualification is not, and background checks plus reference calls catch it. If you meet most but not all requirements, apply anyway and let your cover note address the gap with adjacent evidence — for example, strong Excel experience where the advert mentions a reporting tool you can learn. Employers hire people who can grow into the last 20 percent; they reject people who misrepresent the first 80." },
        ],
        example: { title: "Same person, two emphases", body: "Kamau has worked as a shop attendant and later as a delivery rider. Applying for a dispatch clerk role, he leads with route planning, delivery records and cash-on-delivery reconciliation, and trims the shop-floor bullets. Applying for a retail supervisor role a week later, the same master CV produces a copy led by customer service, till accuracy and training new attendants. Both are true; each is aimed." },
        dos: ["Keep one master CV and tailor copies", "Reorder so the most relevant bullet is first", "Match the employer's wording for the same skills"],
        donts: ["Don't send the identical generic CV everywhere", "Don't invent titles, dates or qualifications", "Don't delete your master when you trim a copy"],
        checklist: ["Headline matches this advert's job title", "Top bullet in each job is the most relevant one", "Skills section mirrors the advert's priorities", "Nothing in the copy is untrue or indefensible"],
        selfCheck: [
          { question: "What is a master CV for?", answer: "It is your complete record that you copy and trim per application — you never send the master itself." },
          { question: "Where is the honesty line in tailoring?", answer: "Emphasis, ordering and wording may change; facts — titles, dates, qualifications, numbers — may not." },
        ],
        nextStep: "Create your master CV file today by adding back anything you previously cut, then tailor one copy for a real advert using the routine.",
        points: ["Reorder bullets so the most relevant is first", "Match skill names to the advert", "Remove anything irrelevant to this role"],
      },
      {
        slug: "proofreading-and-final-checks", title: "Proofreading and final checks", minutes: 10,
        summary: "Read the CV aloud, check every date and phone digit, and ask someone else to read it. A wrong phone number silently ends more applications than weak experience does.",
        sections: [
          { heading: "Small errors, large consequences", body: "A transposed digit in your phone number means the interview invitation goes to a stranger. A wrong year makes your timeline look dishonest. A misspelled company name suggests carelessness in exactly the document meant to prove your care. Recruiters are not being petty when they reject for errors — for roles involving money, records or customers, accuracy on your own CV is the first work sample they see. The good news: these are the easiest problems in the whole job search to eliminate." },
          { heading: "A proofreading method that works", body: "Read the CV aloud slowly; your ear catches what your eye skips, especially missing words and clumsy sentences. Then check numbers separately, digit by digit: phone, email spelling, dates, and every figure in your bullets. Read once more from the bottom up, section by section, so familiarity does not let your brain auto-complete. Finally, give it to another person — a friend, former teacher, anyone careful — and ask them only two questions: 'What job is this person applying for?' and 'What is their strongest evidence?' If they cannot answer, the CV needs restructuring, not just spell-checking." },
          { heading: "File hygiene before you send", body: "Name the file YourName-CV.pdf, not 'CV final final2.pdf'. Open the actual attachment before sending to confirm it is the right version and renders properly. Send from an email address that contains your name, keep the message short and professional, and record where and when you applied so you can follow up and prepare. If the advert gives specific instructions — subject line format, documents to attach, deadline — follow them exactly; ignoring instructions is itself a screening test you just failed." },
        ],
        example: { title: "The digit that cost an interview", body: "Mutiso applied for a warehouse role he was well suited to and heard nothing. Weeks later a friend pointed out his CV phone number ended in 84 while his real number ended in 48. The company had tried to call him twice. He fixed the digit, re-applied when the role reopened, and was interviewed within a week. Two minutes of digit-checking would have saved two months." },
        dos: ["Read aloud, then check numbers digit by digit", "Ask someone else the two test questions", "Open the attachment before you press send"],
        donts: ["Don't rely only on spell-check — it misses wrong-but-real words", "Don't send 'CV(3).pdf' or an unprofessional email address", "Don't ignore the advert's submission instructions"],
        checklist: ["Phone and email verified digit by digit", "Dates consistent and in reverse order", "Read aloud start to finish", "File named YourName-CV.pdf and opened to check"],
        selfCheck: [
          { question: "Why read the CV aloud?", answer: "Your ear catches missing words and awkward phrasing that your eye auto-completes when reading silently." },
          { question: "What two questions should a reviewer answer?", answer: "What job is this person applying for, and what is their strongest evidence? If they can't, restructure." },
        ],
        nextStep: "Run the full check on your CV now — aloud, digits, second reader — and fix the file name before your next application.",
        points: ["Check phone, email and dates digit by digit", "Read aloud for errors", "Name the file YourName-CV.pdf"],
      },
    ],
  },
  {
    id: 2, slug: "interview-preparation", title: "Interview Preparation",
    category: "Interviews", level: "Beginner",
    summary: "Prepare stories, research employers and answer common questions with confidence.",
    overview:
      "Interviews reward preparation more than personality. This course gives you a repeatable system: research the employer in thirty minutes, build a bank of STAR stories you can adapt to almost any behavioural question, prepare tight answers to the questions every panel asks, handle salary without underselling yourself, and manage the day itself — route, documents, follow-up — so logistics never undermine you. You will practise out loud, because answers that only exist in your head fall apart when spoken. Whether your interview is in a Nairobi office, a county headquarters or over a video call, the preparation is the same.",
    whoFor: [
      "Job seekers with an interview coming up in the next few weeks",
      "People who freeze on 'tell me about yourself' or behavioural questions",
      "Anyone who has interviewed before but never received feedback or an offer",
      "Career changers who must explain a non-obvious path convincingly",
    ],
    outcomes: [
      "Research an employer and turn findings into tailored answers and questions",
      "Tell two-minute STAR stories that land on a measurable result",
      "Answer the common questions — yourself, weakness, why us — with structure",
      "Discuss salary as a researched range and close the interview professionally",
      "Plan the day: route, documents, arrival, and same-day follow-up",
    ],
    prerequisites: [
      "Your CV and the job advert for the role you are targeting",
      "A phone or friend to practise answers out loud with",
      "No prior interview experience assumed",
    ],
    effort:
      "About 1 hour of reading across 5 lessons, plus 2–3 hours of practice spread over a few days. Short daily practice beats one long cram session.",
    exercises: [
      "Write four STAR stories (teamwork, pressure, problem-solving, a mistake) and time each one out loud to under two minutes.",
      "Do the thirty-minute employer research routine on a real company and write two questions you would ask their panel.",
      "Record yourself answering 'tell me about yourself' on your phone; watch it once and note one thing to tighten.",
    ],
    careerRelevance: {
      roles: ["Any role with a panel interview", "Banking and SACCO roles", "NGO programme roles", "County government positions", "Retail and hospitality supervisory roles"],
      note: "Kenyan employers from banks to NGOs to county governments interview in panels and ask behavioural questions. A prepared story bank and employer research separate candidates who look 'ready' from those who merely look qualified on paper.",
    },
    lessons: [
      {
        slug: "researching-the-employer", title: "Researching the employer", minutes: 12,
        summary: "Spend 30 minutes on the employer's website, recent news and the job advert. Note their customers, products and current priorities so your answers connect to their real problems.",
        sections: [
          { heading: "What to look for in thirty minutes", body: "Start with the employer's own website: what they sell, who their customers are, where they operate, and how they describe themselves. Then look for recent news — a new branch, a product launch, a partnership, an award — anything that shows current priorities. Finally re-read the job advert slowly and mark the three responsibilities mentioned most; those are what the panel will probe. Thirty focused minutes is enough; you are building talking points, not writing a thesis." },
          { heading: "Turning research into answers", body: "Research only helps if it appears in your answers. When asked 'why do you want to work here?', connect something specific — their expansion into new counties, their focus on smallholder farmers, their reputation for training — to your own goals and experience. When describing your skills, choose examples that match their world: a candidate for a microfinance role who talks about group lending and field visits sounds ready in a way generic banking talk never does. Specificity is the signal that you chose them, rather than applying everywhere." },
          { heading: "Questions that impress the panel", body: "Prepare two or three questions that show you are picturing yourself in the role: 'What does success look like in the first ninety days?', 'How is the team structured?', 'What is the biggest challenge facing this department right now?' Avoid asking about salary, leave or hours in a first interview unless they raise it — those belong to the offer stage. And never ask something the website answers in one click; it undoes all your research in a sentence." },
        ],
        example: { title: "Research that changed the answer", body: "Before interviewing at a Nairobi logistics firm, Baraka read that they had just opened a Mombasa depot and were hiring to support coastal routes. Asked why he wanted the job, he mentioned the expansion and his two years coordinating deliveries along the Mombasa road. The panel later told him he was the only candidate who seemed to know what the company was actually doing that year." },
        dos: ["Learn what they sell, to whom, and what is new", "Connect one specific fact to your own experience", "Prepare two questions about the role and team"],
        donts: ["Don't recite their 'About us' page back at them", "Don't ask about salary or leave first", "Don't skip re-reading the advert the night before"],
        checklist: ["I can say what the organisation does in one sentence", "I have one recent development to mention", "I have two questions prepared", "I know the three responsibilities the advert emphasises"],
        selfCheck: [
          { question: "What are the three research sources in the routine?", answer: "The employer's website, recent news about them, and a slow re-read of the job advert." },
          { question: "What makes a good closing question?", answer: "It shows you picturing yourself in the role — success in 90 days, team structure, current challenges — and is not answered on their website." },
        ],
        nextStep: "Pick the next employer you will apply to and run the thirty-minute routine. Write down one fact, one connection to your experience, and two questions.",
        points: ["Know what they sell and to whom", "Prepare two questions about the role", "Re-read the advert the night before"],
      },
      {
        slug: "the-star-method", title: "The STAR method", minutes: 14,
        summary: "Answer behavioural questions with Situation, Task, Action, Result. Keep each story under two minutes and end with what you learned or the measurable outcome.",
        sections: [
          { heading: "Why panels ask for stories", body: "'Tell me about a time you handled a difficult customer' is not small talk — it is a prediction test. Panels believe past behaviour predicts future behaviour, so they ask for real examples instead of opinions. Candidates who answer in generalities ('I am good with difficult customers') give the panel nothing to score. Candidates who tell a specific story give evidence. STAR is simply the structure that makes your evidence easy to follow and easy to mark." },
          { heading: "The four parts, weighted correctly", body: "Situation: one or two sentences of context — where, when, what was at stake. Task: what you personally were responsible for. Action: the bulk of the story — the steps you took, in order, using 'I' rather than 'we' so your contribution is clear. Result: how it ended, with a number if possible, plus what you learned. Most people spend too long on Situation and rush the Result; reverse that. A two-minute story might be twenty seconds of situation, fifteen of task, sixty of action and twenty-five of result." },
          { heading: "Building your story bank", body: "Prepare four or five stories that between them cover teamwork, pressure or deadlines, problem-solving, dealing with a difficult person, and a mistake you learned from. The same story can serve several questions with a different emphasis, so five good stories cover most panels. Draw from work, attachment, volunteering, school projects or family business — what matters is that the behaviour is real and the result is clear. Practise each aloud until the structure is automatic; then you can relax and sound natural instead of memorised." },
        ],
        example: { title: "A STAR answer in ninety seconds", body: "Asked about pressure, Nyambura said: 'During the December rush at our Thika supermarket (Situation), I was the only cashier on the express till with queues building (Task). I opened a second till by calling the supervisor, moved basket-only shoppers to my lane, and kept greeting each customer so the wait felt managed (Action). Queue times dropped back under five minutes and we had no complaints that evening; I learned to escalate early instead of struggling silently (Result).'" },
        dos: ["Spend most of the story on your Action", "Use 'I' so your contribution is visible", "End with a result and a lesson"],
        donts: ["Don't spend a minute setting the scene", "Don't hide inside 'we' for the whole story", "Don't end without saying how it turned out"],
        checklist: ["I have 4–5 stories covering the common themes", "Each story runs under two minutes aloud", "Each ends with a result, ideally a number", "I can adapt each story to a different question"],
        selfCheck: [
          { question: "Which STAR part deserves the most time?", answer: "Action — what you personally did, step by step." },
          { question: "Where can stories come from if you have little work experience?", answer: "Attachment, volunteering, school projects, sports, church or community roles, family business — anywhere the behaviour and result are real." },
        ],
        nextStep: "Write your first STAR story now — the pressure one — and say it aloud twice, timing the second attempt.",
        points: ["Prepare 4–5 stories covering teamwork, pressure and problem-solving", "Spend most time on your Action", "Always land on a Result"],
      },
      {
        slug: "common-questions-strong-answers", title: "Common questions, strong answers", minutes: 14,
        summary: "'Tell me about yourself' means a 90-second summary: present role, relevant proof, why this job. 'Weakness' means a real, managed weakness with the system you use to handle it.",
        sections: [
          { heading: "'Tell me about yourself' is a trailer, not a biography", body: "Use present, proof, direction. Present: what you do now or most recently. Proof: one or two achievements relevant to this role. Direction: why this job is the logical next step. Ninety seconds, then stop and let them ask follow-ups. Do not walk through your whole CV chronologically — they have it in front of them — and do not share personal details that have no bearing on the role. The question is really 'give us the headline version of why you fit', so answer that." },
          { heading: "Weakness, mistakes and gaps — honestly, with a system", body: "Name a real but manageable weakness and the system you use to handle it: 'I used to leave report-writing to the last day; now I draft the outline the day data comes in, and my last three reports were early.' Avoid fake weaknesses ('I am a perfectionist') — panels hear them daily and score them as evasion. The same honesty applies to employment gaps or a short job: explain briefly, show what you did with the time, and move the conversation back to your readiness for this role. Never criticise a former employer; it makes the panel imagine you criticising them." },
          { heading: "'Why should we hire you?' and 'Why this organisation?'", body: "These are invitations to match yourself to their needs. Pick the advert's top three requirements and answer each with one line of evidence: 'You need someone who can reconcile daily collections — I did that for two years at a SACCO; you need field visits across the county — I know these wards from my attachment; you need reports in Excel — I build the weekly summary my current team uses.' Structure beats enthusiasm. Enthusiasm is welcome, but as seasoning on evidence, not instead of it." },
        ],
        example: { title: "Ninety seconds that work", body: "'I am currently a customer care assistant at a Nairobi call centre, where I handle about sixty calls a day and was named agent of the month twice last year for first-call resolution. Before that I worked at a retail help desk, so I have handled customers face to face as well. I am applying for this team-leader role because I already train new agents informally, and I want to do that work properly, with responsibility for a team's quality.' Present, proof, direction — done." },
        dos: ["Structure answers: present, proof, direction", "Pair every weakness with your management system", "Match their top requirements to your evidence"],
        donts: ["Don't recite your whole life or CV", "Don't offer fake weaknesses", "Don't criticise former employers or colleagues"],
        checklist: ["My 'about yourself' runs about 90 seconds aloud", "My weakness answer includes a working system", "I can match their top 3 requirements to evidence", "I have a brief, calm explanation for any gap"],
        selfCheck: [
          { question: "What structure answers 'tell me about yourself'?", answer: "Present role, relevant proof, why this job — in about ninety seconds." },
          { question: "Why do fake weaknesses fail?", answer: "Panels hear them constantly and read them as evasion; a real weakness plus a management system shows self-awareness." },
        ],
        nextStep: "Record your 'tell me about yourself' on your phone, listen once, and cut anything that is not present, proof or direction.",
        points: ["Present → proof → why this role", "Be specific, not generic", "Never criticise a former employer"],
      },
      {
        slug: "salary-and-closing-questions", title: "Salary and closing questions", minutes: 11,
        summary: "Research the market range for the role in Kenya, give a range rather than a single figure, and close by asking about next steps and timelines.",
        sections: [
          { heading: "Research before you name a number", body: "A salary answer should come from evidence, not hope or fear. Look at similar adverts that publish ranges, ask people in comparable roles what the band looks like, and factor in location — Nairobi roles often pay differently from upcountry ones — plus benefits like medical cover, transport allowance and pension, which are real money. Know your walk-away minimum privately, but never lead with it. If you truly cannot find data, it is acceptable to ask what range the organisation has budgeted for the role before answering." },
          { heading: "Give a range, anchored to the role", body: "When pressed, offer a range whose bottom is a figure you would genuinely accept: 'Based on similar roles in Nairobi and my two years of experience, I am looking at KES 55,000 to 65,000 gross, and I am flexible depending on the full package.' A range signals flexibility and invites negotiation; a single figure either prices you out or leaves money on the table. Avoid naming your current salary as the anchor if you can — the question is what this role is worth, not what the last one paid. If the range you hear is far below yours, stay gracious; you can decide later with the full offer in hand." },
          { heading: "Closing the interview well", body: "The last minutes shape the panel's memory of you. Ask what success looks like in the first ninety days if you have not already, confirm the next steps and timeline ('When should I expect to hear from you?'), and thank each panellist by name if you caught their names. A short, confident closing line helps: 'This role matches my experience in X and Y, and I would be glad to join the team.' Then stop talking. Candidates often talk themselves out of offers in the corridor after the interview is effectively over." },
        ],
        example: { title: "A calm salary answer", body: "Asked her expectation for an accounts assistant role in Westlands, Chebet said: 'From similar adverts and my experience with reconciliations and statutory filings, I am looking at KES 50,000 to 60,000 gross. I am also interested in the full package, including medical cover, so I am flexible within that range.' The panel noted the figure without flinching — because it was researched, ranged and tied to evidence." },
        dos: ["Research the market range before the interview", "Give a range you would truly accept at the bottom", "Ask about next steps and timelines before leaving"],
        donts: ["Don't name a single take-it-or-leave-it figure", "Don't anchor only on your current salary", "Don't negotiate hard before an offer exists"],
        checklist: ["I know the typical range for this role and location", "My range bottom is genuinely acceptable to me", "I have a closing line and next-steps question ready"],
        selfCheck: [
          { question: "Why give a range instead of one figure?", answer: "It signals flexibility, invites negotiation, and avoids pricing yourself out or underselling in one number." },
          { question: "What belongs in the salary calculation besides gross pay?", answer: "Benefits with real value: medical cover, transport or housing allowance, pension contributions, and allowances tied to the role." },
        ],
        nextStep: "Find three comparable adverts or contacts and write down a researched range for your target role before your next interview.",
        points: ["Give a researched range", "Ask what success looks like in 90 days", "Thank the panel and confirm next steps"],
      },
      {
        slug: "the-day-itself", title: "The day itself", minutes: 10,
        summary: "Arrive 15 minutes early, bring printed CVs and ID, silence your phone, and send a short thank-you message the same day referencing something specific from the conversation.",
        sections: [
          { heading: "Logistics are part of the assessment", body: "Panels quietly score reliability from the moment you arrive. Plan the route the day before, including traffic and a backup option if your usual matatu route or bus fails; in Nairobi, leaving 'on time' often means arriving late. Aim to be at the venue fifteen minutes early — enough to compose yourself, use the washroom and review your notes, not so early that you become the receptionist's problem. If a genuine emergency delays you, call ahead with a new arrival time; silence is what damages you, not the delay itself." },
          { heading: "What to carry and how to present", body: "Bring printed copies of your CV (one per panellist if you know the number, plus spares), your national ID, and originals plus copies of certificates if requested. Dress one step smarter than the workplace norm you researched. Silence your phone completely — not vibrate — before you enter the building. Greet everyone you meet, including security and reception, with the same courtesy; panels do ask the front desk how candidates behaved while waiting." },
          { heading: "The follow-up that keeps you remembered", body: "Within twenty-four hours, send a short thank-you email to the person who invited you: thank them for their time, mention one specific thing from the conversation that increased your interest, restate in one line why you fit, and stop. Three or four sentences. This is rare enough in Kenya's job market to be memorable, and it gives the panel a written reminder of you at decision time. If the promised timeline passes, one polite follow-up is appropriate; repeated chasing is not." },
        ],
        example: { title: "Fifteen minutes that mattered", body: "Interviewing in Upper Hill, Maina left home with an hour to spare and still hit a traffic snarl on Ngong Road. Because he had buffer time and a boda-boda backup plan, he arrived ten minutes early, calm, with printed CVs. Another candidate arrived twenty minutes late and flustered. The panel later admitted the contrast coloured their reading of both interviews — unfair, perhaps, but real." },
        dos: ["Plan the route plus a backup, arrive 15 minutes early", "Carry printed CVs, ID and requested certificates", "Send a specific thank-you within 24 hours"],
        donts: ["Don't rely on a single transport option", "Don't leave your phone on vibrate in the room", "Don't chase repeatedly after the interview"],
        checklist: ["Route and backup planned", "Documents printed and in a folder", "Phone will be fully silenced", "Thank-you email drafted in my head"],
        selfCheck: [
          { question: "Why arrive fifteen minutes early rather than thirty?", answer: "Enough buffer to compose yourself and handle delays, without burdening reception or looking anxious." },
          { question: "What makes a thank-you message effective?", answer: "Speed (within a day), brevity, and one specific reference to the conversation plus a one-line restatement of fit." },
        ],
        nextStep: "For your next interview, write the route, backup plan and document list the evening before — then lay everything out where you will see it in the morning.",
        points: ["Plan the route and a backup", "Bring CV copies and certificates", "Follow up within 24 hours"],
      },
    ],
  },
  {
    id: 3, slug: "workplace-communication", title: "Workplace Communication",
    category: "Soft Skills", level: "Intermediate",
    summary: "Write clear emails, run better meetings and handle difficult conversations.",
    overview:
      "Technical skill gets you hired; communication decides how far you go. This course covers the five situations that shape a professional reputation: the email a busy manager actually acts on, listening that prevents expensive misunderstandings, meetings that end with owners and deadlines instead of vague agreement, difficult conversations handled without damaging relationships, and presentations structured around a decision. Each lesson is practical — templates you can reuse, phrases that work, and habits that take minutes. The examples come from Kenyan offices, SACCOs, NGOs and county departments, where a clear email or a well-run meeting is noticed precisely because it is not yet the norm everywhere.",
    whoFor: [
      "Early-career professionals whose emails get ignored or misunderstood",
      "Team members starting to lead meetings or present to managers",
      "Anyone who avoids difficult conversations until problems explode",
      "Customer-facing staff who write to clients and partners",
    ],
    outcomes: [
      "Write one-purpose emails with the request and deadline unmissable",
      "Listen and clarify so decisions survive after the conversation ends",
      "Run meetings with an agenda, owners and deadlines",
      "Raise problems using behaviour, impact and request — without blame",
      "Present as problem, evidence, recommendation, ending in a decision",
    ],
    prerequisites: [
      "A current job, attachment or team role to practise in (helpful, not required)",
      "Basic email access; no other tools needed",
    ],
    effort:
      "About 1 hour 10 minutes of reading across 5 lessons, with practice woven into your normal work week — one technique per day is a good pace.",
    exercises: [
      "Rewrite your last three sent emails using the subject = action + topic rule; notice what changes.",
      "Run one meeting with a written agenda and close by naming owners and dates out loud; send notes within the hour.",
      "Prepare a behaviour–impact–request script for a real conversation you have been postponing, and rehearse it with a friend.",
    ],
    careerRelevance: {
      roles: ["Administrative officer", "Programme assistant", "Customer relations officer", "Team leader", "Project coordinator"],
      note: "Employers across Kenya consistently rank communication among the hardest skills to hire for. The person whose emails get acted on and whose meetings end in decisions becomes the person managers route important work through.",
    },
    lessons: [
      {
        slug: "clear-professional-email", title: "Clear professional email", minutes: 12,
        summary: "One email, one purpose. Put the request in the subject line, the key point in the first sentence, and the deadline where a busy reader cannot miss it.",
        sections: [
          { heading: "Write for a reader who is skimming", body: "Your reader is scanning between meetings, possibly on a phone, deciding in seconds whether your email needs action now, later or never. Structure for that reality: subject line states the action and topic ('Approval needed: Q3 training budget'), first sentence states the point or request, then the supporting detail, then exactly what you need and by when. If the reader stops after two lines, they should still know what you want. Background and history belong after the request, not before it — burying the ask under three paragraphs of context is the most common reason emails die unanswered." },
          { heading: "One email, one purpose", body: "An email asking for budget approval, reporting a staffing problem and proposing a venue change will get a reply about whichever item the reader noticed — usually the easiest. Split separate purposes into separate emails with separate subjects, even if you send them minutes apart. Within one email, use short paragraphs and a simple list for multiple items, and put dates in full ('by Friday 12 December') rather than 'by end of week', which means different things to different people. Attach files before writing the body, so 'attached please find' is never followed by a second, apologetic email." },
          { heading: "Tone: warm, brief, professional", body: "Greet by name, be courteous in a line, then get to the point. Avoid both extremes: the stiff, over-formal style that sounds like a legal notice, and the chatty style with slang and exclamation marks that undermines a serious request. Never send an email written in anger — draft it, wait an hour, and reread as the recipient. And remember email is permanent and forwardable: write nothing you would not want read aloud in a meeting with your manager present." },
        ],
        example: { title: "The email that got answered", body: "Instead of subject 'Report' and four paragraphs of background, Faith wrote: Subject: 'Decision needed by Thu: venue for staff training'. First line: 'Please approve one of the two venues below by Thursday so we can book before prices rise.' Then a three-line comparison table. Her manager replied within the hour. The previous month, the same request buried in a long update email had waited nine days." },
        dos: ["Subject = action + topic", "First line = the request or point", "State the deadline with a full date"],
        donts: ["Don't bundle three unrelated requests in one email", "Don't bury the ask under background", "Don't send while angry — draft, wait, reread"],
        checklist: ["Subject tells the reader what to do", "Request visible in the first two lines", "Deadline written as a full date", "Attachment actually attached"],
        selfCheck: [
          { question: "Where does the key point belong, and why?", answer: "In the subject and first sentence, because busy readers decide in seconds whether an email needs action." },
          { question: "Why split purposes into separate emails?", answer: "Readers reply to the item they noticed; separate subjects make each request trackable and answerable." },
        ],
        nextStep: "Take the next email you send and apply the structure: action subject, request first, full-date deadline. Notice the response time.",
        points: ["Subject = action + topic", "First line = the point", "End with a clear next step and date"],
      },
      {
        slug: "listening-and-asking-good-questions", title: "Listening and asking good questions", minutes: 12,
        summary: "Most workplace conflict starts with assumed understanding. Paraphrase what you heard, ask one clarifying question, and confirm decisions in writing afterwards.",
        sections: [
          { heading: "Assumed understanding is expensive", body: "A manager says 'handle the client issue', meaning call them today; you hear 'sort it out this week'. A colleague agrees to 'send the figures' meaning last quarter's; you needed this month's. Most workplace friction is not disagreement — it is two people leaving the same conversation with different pictures and discovering it at the deadline. Listening well is therefore not a soft extra; it is quality control on every instruction and agreement that passes through you." },
          { heading: "Paraphrase, then clarify", body: "The core technique is simple: repeat back what you understood in your own words and let the speaker correct you. 'So you need the reconciled figures by Thursday for the board pack — is that right?' takes ten seconds and prevents days of wrong work. Follow with one clarifying question that surfaces the hidden details: 'What does done look like?', 'Who else needs to see this?', 'What should I do if the data is late?' Asking is not weakness; experienced professionals clarify precisely because they have been burned by assumptions before." },
          { heading: "Confirm in writing", body: "After any conversation that produces a decision, task or deadline, send a two-line confirmation: 'Confirming: I will send the draft contract by Wednesday; you will review and return comments by Friday.' This creates a shared record, catches misunderstandings while they are cheap, and protects you if memories diverge later. It also quietly builds your reputation as the person whose agreements stick. Keep the tone light — you are confirming, not lawyering — and invite correction: 'Let me know if I have anything wrong.'" },
        ],
        example: { title: "Ten seconds that saved a week", body: "Told to 'prepare the county report', David paraphrased: 'The full quarterly report with ward-level tables, for Friday's meeting?' His supervisor paused: 'No — just a two-page summary; the full report is next month.' Without the paraphrase, David would have spent three days producing a document nobody needed that week, and missed the summary that was actually due." },
        dos: ["Paraphrase instructions before acting on them", "Ask 'what does done look like?'", "Confirm decisions and deadlines in writing"],
        donts: ["Don't nod along when you are unsure", "Don't treat clarifying questions as weakness", "Don't rely on memory for agreements"],
        checklist: ["I paraphrased the last instruction I received", "I asked at least one clarifying question", "Decisions from my last meeting are confirmed in writing"],
        selfCheck: [
          { question: "What does paraphrasing achieve?", answer: "It surfaces misunderstandings immediately, while they cost seconds instead of days." },
          { question: "Why confirm agreements by email?", answer: "It creates a shared record, invites correction, and prevents divergent memories at deadline time." },
        ],
        nextStep: "In your next work conversation, paraphrase one instruction and follow up with a two-line confirmation email. Make it a habit this week.",
        points: ["Paraphrase before responding", "Ask 'what does done look like?'", "Confirm agreements by email"],
      },
      {
        slug: "meetings-that-end-with-decisions", title: "Meetings that end with decisions", minutes: 13,
        summary: "Circulate a short agenda beforehand, keep updates in writing, and close every meeting by naming owners and deadlines out loud.",
        sections: [
          { heading: "No agenda, no meeting", body: "A meeting without an agenda is a conversation with chairs. Before inviting people, write the purpose in one sentence and list the items as questions to decide, not topics to discuss: 'Decide: training venue' beats 'Training'. Attach anything people must read beforehand and say so in the invite. If the purpose is only to share updates, cancel the meeting and send a written update instead — your colleagues will silently bless you, and the meetings you do call will be taken seriously." },
          { heading: "Run the room kindly and firmly", body: "Start on time even if people are missing; waiting trains lateness. Work the agenda in order, keep updates brief, and park off-topic items visibly on a list to revisit later — people accept parking when they see their point written down. Watch for the quiet person with relevant knowledge and invite them in by name. When discussion circles, summarise the options and force the decision: 'We have two options; who decides, and by when?' A meeting that ends in 'let us think about it' without an owner has simply scheduled the same meeting again." },
          { heading: "Close with owners and dates", body: "Reserve the last five minutes to read back every decision and action: what, who, by when. Say names and dates out loud — 'Wafula, draft budget, Wednesday' — and check each owner accepts. Send brief notes within a few hours while memory is fresh: decisions, actions, owners, deadlines, nothing more. Those notes are the meeting's real product. Teams that do this consistently find their meetings get shorter, because unfinished business stops recycling." },
        ],
        example: { title: "From two hours to forty minutes", body: "A Nakuru NGO's weekly programme meeting routinely ran two hours and decided little. The coordinator introduced three changes: agenda as decisions, updates in writing beforehand, and a closing read-back of owners and dates. Within a month the meeting ran forty minutes, and actions stopped being 'carried forward' week after week — because each one now had a name and a date attached." },
        dos: ["Circulate a decision-focused agenda beforehand", "Park off-topic items visibly", "Close by naming owners and deadlines aloud"],
        donts: ["Don't hold meetings for pure status updates", "Don't start late waiting for stragglers", "Don't end with unowned 'we should…' items"],
        checklist: ["Purpose written in one sentence", "Agenda items phrased as decisions", "Notes sent within hours with owners and dates"],
        selfCheck: [
          { question: "What replaces a status-update meeting?", answer: "A written update — save meetings for decisions and discussion that needs people together." },
          { question: "What is a meeting's real product?", answer: "Decisions and actions with named owners and deadlines, circulated in brief notes." },
        ],
        nextStep: "For the next meeting you organise, send a decision-style agenda and reserve the last five minutes for the owner-and-date read-back.",
        points: ["Agenda before, notes after", "Decisions need an owner and a date", "Park off-topic items visibly"],
      },
      {
        slug: "difficult-conversations", title: "Difficult conversations", minutes: 14,
        summary: "Describe the observable behaviour, its impact, and what you need instead — without labelling the person. Stay specific, stay calm, and agree the next step together.",
        sections: [
          { heading: "Behaviour, impact, request", body: "The structure that keeps hard conversations productive has three parts. Behaviour: the observable fact, without interpretation — 'The last two reports arrived after the deadline', not 'you are careless'. Impact: what it caused — 'so finance could not close the month on time'. Request: what you need instead — 'Can we agree the report reaches me by the 5th, or you warn me by the 3rd if it will slip?' Facts are hard to argue with; labels invite defence. This structure works upward with managers, sideways with colleagues, and downward with people you supervise." },
          { heading: "Prepare, choose the setting, stay curious", body: "Decide your goal before you start: a changed behaviour, a repaired relationship, a clear boundary — not winning. Choose a private setting and a calm moment, never a corridor ambush or a group meeting. Open with your observation, then genuinely listen: there may be context you do not know, like a broken system or a family emergency. Use 'I' statements ('I was stuck when…') rather than 'you always…' accusations. If emotions rise, it is professional, not weak, to pause and resume later." },
          { heading: "Agree the next step and follow up", body: "End with a concrete agreement and a date to review it: who will do what differently, and when you will check in together. Then actually follow up — acknowledging improvement matters as much as raising the problem, and it makes the next conversation easier. If the behaviour continues despite clear agreements, document dates and impacts factually and involve your manager or HR through proper channels. Avoiding the conversation entirely is also a decision: problems left alone rarely shrink, and resentment leaks out in worse ways." },
        ],
        example: { title: "Raising it without a fight", body: "Instead of 'You never respect my time', Sharon told a colleague: 'In our last three project meetings you arrived about twenty minutes late (behaviour). We had to restart updates, and we overran into my next meeting (impact). Could we start at the agreed time, or move the meeting to a slot that works for you? (request)'. He admitted the slot clashed with his school run; they moved it thirty minutes later and the problem disappeared." },
        dos: ["Describe behaviour, impact, then request", "Choose privacy and a calm moment", "Agree a next step and review date"],
        donts: ["Don't label the person ('lazy', 'rude', 'careless')", "Don't ambush in public or in anger", "Don't avoid it until you explode"],
        checklist: ["I can state the behaviour as a plain fact", "I know the impact and my request", "Setting is private; goal is clear", "Follow-up date agreed"],
        selfCheck: [
          { question: "What are the three parts of the structure?", answer: "Observable behaviour, its impact, and the specific request for what you need instead." },
          { question: "Why avoid labels like 'careless'?", answer: "Labels attack identity and trigger defence; facts about behaviour can be discussed and changed." },
        ],
        nextStep: "Write a behaviour–impact–request script for one conversation you have been postponing. Rehearse it aloud once before you have it.",
        points: ["Behaviour, impact, request", "Use 'I' statements", "Agree a follow-up date"],
      },
      {
        slug: "presenting-to-a-room", title: "Presenting to a room", minutes: 13,
        summary: "Structure talks as problem, evidence, recommendation. Practise the first 60 seconds until they are automatic; confidence follows preparation.",
        sections: [
          { heading: "Structure: problem, evidence, recommendation", body: "Audiences remember structure, not slides. Open with the problem or question in one sentence, present the evidence that matters — a few strong numbers or examples, not every data point you found — then give your recommendation and the decision you need. This order respects how managers think: why are we here, what do we know, what do you propose? If you present evidence before the problem, listeners spend your talk wondering why it matters; if you skip the recommendation, they leave informed but undecided, and your work changes nothing." },
          { heading: "Slides that support, not substitute", body: "One message per slide, stated as a headline sentence: 'Sales grew in two counties and fell in one' beats 'Sales update'. Put the chart or photo that proves the headline, keep text minimal, and never read your slides aloud — the audience can read faster than you can speak, and will stop listening. Your detailed tables belong in a handout or appendix for questions. If the projector fails, you should still be able to give the talk; the slides are illustrations, you are the presentation." },
          { heading: "Delivery: rehearse the opening, manage the room", body: "Practise the first sixty seconds until they are automatic; a confident start settles your nerves and earns the room's attention for everything after. Speak slower than feels natural, pause between sections, and look at people rather than the screen. Prepare for the two or three hardest questions you might get, and answer honestly where you do not know: 'I don't have that figure; I will confirm by tomorrow' builds more trust than bluffing. Finish by restating the decision you need and the date you need it by." },
        ],
        example: { title: "A pitch that landed", body: "Presenting a proposal for a second delivery rider, Kevin opened: 'We turned away 40 orders last month because one rider cannot cover both estates (problem). Weekend orders grew 30 percent since June, and most refusals happen on Saturdays (evidence). I recommend hiring a weekend rider for a three-month trial (recommendation).' The owner approved the trial in the meeting. The same data as a fifteen-slide dump would have ended with 'let us think about it'." },
        dos: ["Open with the problem in one sentence", "One message per slide, as a headline", "Rehearse the first 60 seconds aloud"],
        donts: ["Don't read your slides to the room", "Don't present every data point you found", "Don't bluff answers you don't know"],
        checklist: ["Problem, evidence, recommendation in order", "Each slide has a headline message", "Opening rehearsed; hard questions anticipated", "Closing asks for a decision and date"],
        selfCheck: [
          { question: "What is the three-part presentation structure?", answer: "Problem, evidence, recommendation — ending with the decision you need." },
          { question: "Why rehearse only the opening so heavily?", answer: "A confident first minute settles nerves and earns attention; the rest flows from preparation." },
        ],
        nextStep: "Take your next presentation and rewrite each slide title as a headline sentence. Then rehearse the opening minute three times aloud.",
        points: ["One message per slide", "Rehearse the opening", "End with the decision you need"],
      },
    ],
  },
  {
    id: 4, slug: "professional-etiquette", title: "Professional Etiquette",
    category: "Soft Skills", level: "Beginner",
    summary: "The everyday behaviours that make colleagues and managers trust you.",
    overview:
      "Etiquette is not about forks and formalities; it is the daily evidence that you are reliable, considerate and safe to trust with clients and money. This course covers the behaviours Kenyan managers quietly score: punctuality and keeping promises, phone and WhatsApp manners in a country that runs on mobile messaging, dressing appropriately without spending money you do not have, and receiving feedback without defensiveness. None of it requires talent or budget — only consistency. Master these and you become the person supervisors describe as 'professional' when promotions and references are discussed.",
    whoFor: [
      "New employees and interns in their first formal workplace",
      "Anyone moving from informal work into an office, bank, hospital or NGO setting",
      "Job seekers who want to make the right impression from day one",
    ],
    outcomes: [
      "Build a reputation for punctuality and follow-through",
      "Use phone and WhatsApp professionally, including boundaries on timing",
      "Match dress to the workplace without overspending",
      "Receive feedback calmly and turn it into visible improvement",
    ],
    prerequisites: ["None — this course assumes no prior office experience"],
    effort:
      "About 45 minutes of reading across 4 lessons. The real work is habit-building over your first weeks in a role.",
    exercises: [
      "For one week, log every commitment you make at work and tick it off when done; review what slipped and why.",
      "Audit your last ten work WhatsApp messages against the etiquette rules in lesson two.",
      "Ask a supervisor or colleague for one piece of feedback this week and practise the listen–clarify–thank response.",
    ],
    careerRelevance: {
      roles: ["Receptionist", "Office assistant", "Bank teller", "Hospital front-desk officer", "Intern and attachment placements"],
      note: "In customer-facing Kenyan workplaces — banks, hospitals, hotels, county offices — etiquette is part of the product. Supervisors promote and recommend people whose daily conduct they never have to worry about.",
    },
    lessons: [
      {
        slug: "punctuality-and-reliability", title: "Punctuality and reliability", minutes: 10,
        summary: "Being on time and doing what you said you would do is the fastest reputation builder in any workplace. If you will miss a deadline, say so early with a new date.",
        sections: [
          { heading: "Time is a promise", body: "Arriving on time tells colleagues their time matters; arriving late repeatedly tells them the opposite, whatever your intentions. In Kenya, traffic and transport are genuinely unpredictable — which is exactly why professionals build buffer time into journeys that matter and treat 'on time' as 'a few minutes early'. The same applies to deadlines: a date you agree is a promise. Reliability is simply the pattern of those promises kept, and it compounds: people start routing important work to the person whose word holds." },
          { heading: "When you will miss, say so early", body: "Everyone hits delays. What separates professionals is warning early with a revised plan: 'The supplier data is late; I will send the report by Thursday instead of Tuesday — does that still work for the meeting?' Early warning lets others adjust; a surprise at the deadline forces them to scramble and remember who caused it. Never silently hope the problem resolves, and never agree to a deadline you already know is impossible just to end the conversation — negotiate honestly at the start instead." },
          { heading: "Under-promise, over-deliver", body: "When estimating, add honest buffer for the interruptions you know will come, then deliver inside your estimate. Finishing a day early builds more trust than promising tomorrow and delivering next week, even if the work is identical. Keep a simple list of commitments — notebook, phone notes, anything you will actually check each morning — because reliability fails more often from forgetting than from inability. Review the list daily; close loops visibly by confirming completion to whoever asked." },
        ],
        example: { title: "The intern who got kept on", body: "Two interns joined a Mombasa clearing firm. One was brilliant but erratic: late twice a week, tasks finished when chased. The other, Grace, arrived early, kept a commitments notebook, and warned her supervisor a day ahead whenever a document would slip. When one contract opened, Grace got it. Her supervisor's reason: 'I never have to wonder where Grace's work is.'" },
        dos: ["Build buffer time into important journeys", "Warn early with a revised date when delayed", "Keep and review a commitments list daily"],
        donts: ["Don't agree to deadlines you know are impossible", "Don't let people discover delays at the deadline", "Don't rely on memory for promises"],
        checklist: ["I arrive a few minutes early as a habit", "Delays are flagged before they bite", "Commitments list reviewed each morning"],
        selfCheck: [
          { question: "What should you do the moment a deadline looks shaky?", answer: "Warn the person early, explain briefly, and propose a revised date they can plan around." },
          { question: "Why under-promise?", answer: "Delivering inside an honest estimate builds trust; over-promising and slipping destroys it, even for identical work." },
        ],
        nextStep: "Start a commitments list today and put tomorrow's promises on it. Check it before you start work in the morning.",
        points: ["Arrive early, start on time", "Flag delays before they happen", "Under-promise, over-deliver"],
      },
      {
        slug: "phone-and-messaging-etiquette", title: "Phone and messaging etiquette", minutes: 11,
        summary: "Keep work chats professional: greet, state the point, avoid late-night messages unless urgent, and never forward private conversations.",
        sections: [
          { heading: "WhatsApp is a workplace now", body: "Much of Kenyan work coordination happens on WhatsApp, which makes messaging manners a professional skill. Treat a work message like a short email: greet the person by name, give full context in one message rather than five fragments, and state what you need. 'Hi Mary, the delivery note for order 214 is missing the stamp — could you resend it today?' gets action. 'Hi' followed by silence until they reply wastes their attention and delays your own answer. Voice notes have their place, but for anything with figures, dates or instructions, text is searchable and forwardable — use text." },
          { heading: "Timing and boundaries", body: "Respect working hours: a non-urgent message at 10 p.m. pressures the recipient even if you write 'reply tomorrow'. Schedule it for the morning instead. The exception is a genuine emergency, in which case call rather than message. Similarly, do not expect instant replies outside hours, and be thoughtful about read receipts and 'last seen' — they are not evidence in a workplace dispute. In group chats, keep to the group's purpose; the work group is not the place for memes, forwards or side arguments." },
          { heading: "Privacy and permanence", body: "Never forward private conversations or screenshots without permission, and never gossip about colleagues in writing — messages travel further than you think and screenshots outlive apologies. Assume anything you type could be shown to your manager, because one day something will be. The same caution applies to status updates and profile photos on a number clients can see: keep them neutral and professional. Your phone manner on calls matters too: answer with your name and organisation, take messages accurately, and return missed work calls the same day." },
        ],
        example: { title: "One message, full context", body: "Instead of messaging her supervisor 'Good morning' and waiting, then 'About the invoice', then a photo with no explanation, Wafula's colleague sent one message: 'Good morning Mr. Otieno, invoice 118 from the stationery supplier is KES 4,000 higher than the quotation. Should I query it with them or process as billed?' She had her answer in four minutes. Complete messages respect the reader and speed up your own work." },
        dos: ["Greet, give context, state the need — in one message", "Keep non-urgent messages inside working hours", "Answer work calls with your name and organisation"],
        donts: ["Don't send 'Hi' and wait before explaining", "Don't forward private chats or gossip in writing", "Don't use the work group for forwards and memes"],
        checklist: ["My work messages carry full context", "Nothing non-urgent sent late at night", "Profile and status are client-safe"],
        selfCheck: [
          { question: "Why put figures and instructions in text, not voice notes?", answer: "Text is searchable, forwardable and checkable; voice notes bury details and cannot be skimmed." },
          { question: "What is the safe assumption for anything you type at work?", answer: "That it could one day be shown to your manager — because screenshots travel." },
        ],
        nextStep: "Review your last ten work messages. Rewrite the weakest one as a single complete message and use that pattern all week.",
        points: ["One message, full context", "Respect working hours", "No gossip in writing"],
      },
      {
        slug: "dressing-for-the-role", title: "Dressing for the role", minutes: 10,
        summary: "Match the formality of the workplace, keep clothes clean and pressed, and when unsure dress one step smarter than the daily norm.",
        sections: [
          { heading: "Observe before you assume", body: "Every workplace has a dress code, written or not. A bank branch, a law firm and a county office expect formality; a creative agency or tech startup may not. In your first week, observe what people at your level and one level above wear, especially on days clients visit, and match that standard. Interviews and first days deserve one step smarter than the daily norm — you can relax later once you have read the room, but first impressions are set before you speak." },
          { heading: "Clean and neat beats expensive", body: "You do not need a large or costly wardrobe. A few well-fitting, clean, pressed outfits rotated sensibly look more professional than expensive clothes worn creased or stained. Shoes matter more than people think: clean, intact shoes signal care. Keep nails trimmed, hair neat, and fragrance subtle — colleagues sit close. If money is tight, prioritise one good interview outfit and build gradually; second-hand markets across Kenya offer quality formal wear at a fraction of boutique prices if you choose carefully and have items tailored to fit." },
          { heading: "Dress for the day you have", body: "Adjust to the day's work: client meetings, presentations and site visits each call for different choices. Fieldwork in the sun needs practical, respectable clothing and sun protection; a boardroom needs formality even if your desk day does not. Keep a spare shirt or blouse at work if you can — spills and rain happen, and recovering gracefully is part of professionalism. When genuinely unsure, ask a trusted colleague; asking is normal, and far better than guessing wrong on an important day." },
        ],
        example: { title: "Reading the room", body: "Starting at a Nairobi insurance office, Peter noticed staff wore shirts and trousers daily, adding jackets and ties only for client meetings. He matched the daily standard, kept a jacket on his chair for client days, and invested in three good shirts he rotated and ironed. His manager later cited his 'professional presentation' in a reference — achieved on a modest budget through observation and neatness." },
        dos: ["Observe the norm in week one and match it", "Prioritise clean, pressed and well-fitting", "Dress one step smarter for interviews and clients"],
        donts: ["Don't assume casual is fine everywhere", "Don't wear creased or stained clothes to save effort", "Don't overspend to impress — neatness wins"],
        checklist: ["I know my workplace's daily standard", "Interview outfit ready and pressed", "Shoes clean; grooming neat"],
        selfCheck: [
          { question: "What matters more than expensive clothes?", answer: "Clean, pressed, well-fitting clothes matched to the workplace's formality — neatness signals care." },
          { question: "How do you learn an unwritten dress code?", answer: "Observe colleagues at your level and one above during the first week, especially on client days." },
        ],
        nextStep: "Lay out tomorrow's outfit tonight, pressed and complete with shoes. Make it a nightly two-minute habit.",
        points: ["Observe before you assume", "Clean and neat beats expensive", "Dress for the meeting you want"],
      },
      {
        slug: "handling-feedback", title: "Handling feedback", minutes: 12,
        summary: "Listen fully, ask for a specific example, thank the person, and decide later what to act on. Defending yourself in the moment blocks the useful information.",
        sections: [
          { heading: "Feedback is information, not attack", body: "Correction stings, especially in front of others or when you worked hard. But feedback — even clumsily delivered — is data about how your work lands, and people who use it improve faster than people who deflect it. Managers notice the difference quickly: the employee who hears 'this report needs clearer headings' and fixes it becomes trusted with bigger reports; the one who argues every point stops receiving honest feedback and, eventually, opportunities. Your first job in the moment is simply to receive the information accurately." },
          { heading: "Listen, clarify, thank", body: "Let the person finish without interrupting or explaining. Then clarify with a specific question: 'Can you show me an example of where the headings confused you?' or 'What would good look like here?' Examples turn vague criticism into something you can act on, and asking shows seriousness. Thank them — genuinely, even if it stung — because feedback is a favour most people avoid giving. You do not have to agree with everything on the spot; 'Let me think about that and come back to you' is a complete, professional response." },
          { heading: "Decide, act, report back", body: "Later, in private, sort the feedback: what is clearly right, what is a matter of taste, what might reflect a misunderstanding you can clear up. Act visibly on the valid parts, then close the loop: 'I restructured the report headings as you suggested — is this clearer?' Reporting back is the step almost everyone skips, and it is the one that transforms a correction into a reputation for growth. If feedback is unfair or delivered abusively, stay calm in the moment, document facts, and raise it through proper channels rather than retaliating." },
        ],
        example: { title: "The response that got remembered", body: "Told her client emails were 'too abrupt', Amina resisted the urge to defend them. She asked for an example, saw that her one-line replies did read as curt, and began adding a greeting and a closing line. A week later she showed her supervisor a revised email and asked if the tone was better. It was — and her supervisor started copying her on sensitive client threads." },
        dos: ["Listen fully before responding", "Ask for a specific example", "Report back what you changed"],
        donts: ["Don't interrupt with explanations and excuses", "Don't take correction as a personal verdict", "Don't silently ignore feedback you disliked"],
        checklist: ["I let feedback finish before speaking", "I asked what 'good' looks like", "I closed the loop after acting on it"],
        selfCheck: [
          { question: "What are the three moves when receiving feedback?", answer: "Listen fully, clarify with a request for a specific example, and thank the person — deciding what to act on afterwards." },
          { question: "Why report back after acting?", answer: "It proves the feedback landed and builds a reputation for growth, which managers reward with trust." },
        ],
        nextStep: "Ask one person this week: 'What is one thing I could do better in my work?' Listen, clarify, thank — and act on it visibly.",
        points: ["Listen, clarify, thank", "Ask for examples", "Report back what you changed"],
      },
    ],
  },
  {
    id: 5, slug: "personal-branding", title: "Personal Branding",
    category: "Career Growth", level: "Intermediate",
    summary: "Build a credible professional reputation online and in person.",
    overview:
      "Your personal brand already exists — it is what people say about you when you leave the room. This course helps you shape it deliberately: define a professional story built on two evidenced strengths, make your online presence credible to employers who will certainly look, network by giving before asking, and collect proof of work so your claims are backed by artefacts. Nothing here requires becoming an influencer or posting daily. It is about consistency and evidence, so that when an opportunity appears — a promotion, a referral, a client — the people deciding already have a clear, trustworthy picture of what you do well.",
    whoFor: [
      "Professionals who are good at their work but invisible beyond their team",
      "Job seekers whose online presence says nothing (or the wrong thing)",
      "Freelancers and consultants who win work through reputation",
      "Anyone preparing for promotion or a career move in the next year",
    ],
    outcomes: [
      "State your professional story in one evidenced sentence",
      "Audit and fix your public online presence",
      "Network through generosity and reliable follow-up",
      "Build a small, credible portfolio of proof of work",
    ],
    prerequisites: [
      "A CV or list of your experience and achievements to draw evidence from",
      "Access to your own social media profiles for the audit lesson",
    ],
    effort:
      "About 55 minutes of reading across 4 lessons, plus an afternoon for the online audit and portfolio setup.",
    exercises: [
      "Write your one-sentence professional story and test it on two people who know your work.",
      "Audit your public profiles as an employer would; fix photo, headline and anything you would not want read aloud.",
      "Collect five pieces of proof of work into one folder, with permission where needed.",
    ],
    careerRelevance: {
      roles: ["Sales and business development", "Consultants and freelancers", "Marketing and communications", "Team leaders seeking promotion"],
      note: "Kenyan employers and clients routinely check LinkedIn and social profiles before interviews and contracts. A clear, evidenced presence turns those checks from a risk into an advantage.",
    },
    lessons: [
      {
        slug: "defining-your-professional-story", title: "Defining your professional story", minutes: 12,
        summary: "Your brand is the sentence people say about you when you leave the room. Choose two strengths you can evidence and repeat them consistently across your CV, profiles and conversations.",
        sections: [
          { heading: "Reputation is already happening", body: "Colleagues, clients and managers already describe you in a sentence: 'the one who fixes spreadsheet chaos', 'reliable with difficult customers', 'always late with reports'. You cannot opt out of having a reputation; you can only influence whether it is accurate and useful. Start by asking what sentence you want said — the work you want more of, at the level you want to reach — then check honestly whether your recent behaviour supports it. The gap between the two is your development plan." },
          { heading: "Two strengths, evidenced", body: "Choose two strengths that are both true and valuable to the people you want to hire or promote you, and attach evidence to each: numbers, projects, testimonials. 'Strong in customer retention — reduced churn complaints in my branch by following up every unresolved case within a day' is a brand. 'Hardworking team player' is wallpaper; everyone claims it and nobody remembers it. Two sharp, proven strengths beat six vague ones, and they give you a filter for which opportunities and projects to pursue." },
          { heading: "Consistency across every surface", body: "Repeat the same story everywhere it matters: CV headline, LinkedIn or profile bio, introductions at events, answers in interviews. Consistency is what makes a reputation stick — people need to hear the same signal several times before they can repeat it for you, and referrals happen when someone can describe you accurately in one breath. Update the story as you grow; a brand is a current summary, not a life sentence." },
        ],
        example: { title: "A sentence that travels", body: "After two years in a SACCO, Linet defined her story: 'I help small SACCOs clean up member records and loan files so audits go smoothly.' She used it in her profile, her CV summary and introductions at cooperative events. Within months, two neighbouring SACCOs approached her for contract work — referred by people who could repeat her sentence exactly." },
        dos: ["Pick two strengths you can prove", "Attach numbers or projects to each claim", "Repeat the same story everywhere"],
        donts: ["Don't claim six vague virtues", "Don't use adjectives without evidence", "Don't let profiles tell different stories"],
        checklist: ["My story fits in one sentence", "Each strength has evidence attached", "CV and profiles say the same thing"],
        selfCheck: [
          { question: "What is a personal brand, practically?", answer: "The sentence people say about you when you leave the room — shaped by consistent, evidenced signals." },
          { question: "Why only two strengths?", answer: "Sharp and memorable beats broad and vague; two proven strengths are repeatable by referrers." },
        ],
        nextStep: "Write your one-sentence story with its two evidenced strengths, and ask someone who knows your work if it rings true.",
        points: ["Pick two evidenced strengths", "Keep the story consistent", "Show proof, not adjectives"],
      },
      {
        slug: "a-credible-online-presence", title: "A credible online presence", minutes: 13,
        summary: "Use a clear photo, a headline that names your role and value, and posts that share useful work. Remove anything you would not want an employer to read.",
        sections: [
          { heading: "Employers will look — make it help you", body: "Before interviews and contracts, Kenyan employers and clients check LinkedIn and often other public profiles. They are looking for consistency with your CV, signs of professionalism, and red flags. A clear, recent photo, a headline that names your role and value ('Accounts Assistant | Reconciliations & statutory filings'), and an up-to-date work history turn that check into quiet confirmation. An empty profile is not neutral — it reads as either disengaged or hiding something — and a chaotic one can end a candidacy before the interview." },
          { heading: "Post proof, not noise", body: "You do not need to post daily or perform expertise you do not have. Occasional, useful sharing is enough: a lesson from a project (without confidential details), a course completed, a helpful resource for people in your field, congratulations to colleagues. This builds a visible trail of professional life. Avoid public complaints about employers, clients or 'the job market', political rants on a profile tied to your name, and anything you would not want read aloud by a hiring panel. Assume screenshots exist." },
          { heading: "Audit and maintain", body: "Search your own name as an employer would and review what appears. Tighten privacy settings on personal accounts, remove or hide old posts that misrepresent who you are now, and make sure dates and titles match your CV exactly — discrepancies raise questions you do not want. Then maintain lightly: update the profile when your role changes, connect with people you actually meet, and respond to messages professionally. Fifteen minutes a month keeps the asset working for you." },
        ],
        example: { title: "The check that confirmed the hire", body: "Shortlisted for a programme officer role, Daniel knew the NGO would look him up. His profile headline named his field experience, his posts shared lessons from community health outreaches (no beneficiary photos, no confidential data), and his history matched his CV. The panel mentioned his profile approvingly in the interview — the check had become a second reference." },
        dos: ["Clear photo; headline = role + value", "Share useful work occasionally", "Keep dates and titles matching your CV"],
        donts: ["Don't complain about employers in public", "Don't leave profiles empty or outdated", "Don't post confidential client or beneficiary details"],
        checklist: ["Searched my own name as an employer would", "Headline states role and value", "Old posts audited; privacy settings checked"],
        selfCheck: [
          { question: "What do employers look for online?", answer: "Consistency with the CV, professionalism, and red flags — a credible profile quietly confirms your application." },
          { question: "How often must you post?", answer: "Occasionally and usefully is enough; the goal is a visible trail of professional life, not volume." },
        ],
        nextStep: "Do the employer-eye audit today: search your name, fix your headline and photo, and remove anything you would not defend in an interview.",
        points: ["Headline = role + value", "Share work, not complaints", "Audit old posts"],
      },
      {
        slug: "networking-without-being-pushy", title: "Networking without being pushy", minutes: 12,
        summary: "Offer help before asking for it, follow up within a week of meeting someone, and keep a simple list of contacts with notes on what matters to them.",
        sections: [
          { heading: "Networking is relationships, not transactions", body: "Pushy networking treats people as vending machines for jobs; it is easy to spot and quietly remembered. Effective networking is slower and simpler: meet people in your field, be genuinely interested in their work, help where you can, and stay in light contact so that when opportunities arise, you are a known, trusted name. Most jobs in Kenya are still filled through referrals and word of mouth, which means your network is not a social extra — it is career infrastructure you build before you need it." },
          { heading: "Give first, follow up fast", body: "Help can be small: share a relevant article, introduce two people who should meet, congratulate someone on a launch, offer an hour of your skill to a community project. Giving first changes the dynamic of every later request. After meeting someone, follow up within a week while they remember you: a short message referencing your conversation and one useful thing. Then stay in touch a few times a year with genuine updates or congratulations — not only when you need something, which people notice immediately." },
          { heading: "Keep simple notes on people", body: "Maintain a basic list — phone contacts with notes, or a small spreadsheet — recording who you met, where, what they do, and what matters to them: their project, their county, their child's school, the problem they mentioned. Reviewing notes before you meet again lets you ask the question that shows you listened: 'How did the branch opening go?' That remembered detail builds more trust than any pitch. Also record what you promised people, and deliver it; networking reputations are built on small promises kept." },
        ],
        example: { title: "Help first, opportunity later", body: "At a Nairobi tech meetup, Brian met a startup founder struggling with support tickets. He shared the simple triage template his team used and checked in a month later to ask how it worked. Half a year on, when the startup hired its first support lead, the founder called Brian before advertising. He had never asked for a job; he had been useful and stayed in touch." },
        dos: ["Offer help before asking for anything", "Follow up within a week of meeting", "Keep notes on what matters to people"],
        donts: ["Don't only appear when you need a favour", "Don't pitch yourself to everyone you meet", "Don't promise introductions you won't make"],
        checklist: ["Follow-ups sent within a week", "Contacts list with notes started", "I gave help to someone this month"],
        selfCheck: [
          { question: "Why give before asking?", answer: "It builds trust and changes the dynamic — you become a known, generous contact rather than a stranger with a request." },
          { question: "What should contact notes contain?", answer: "Where you met, what they do, what matters to them, and anything you promised — reviewed before you meet again." },
        ],
        nextStep: "Message one person you met recently: reference your conversation and share something useful. Then start your contacts-notes list.",
        points: ["Give first", "Follow up fast", "Keep notes on people"],
      },
      {
        slug: "building-proof-of-work", title: "Building proof of work", minutes: 13,
        summary: "A small portfolio — samples, screenshots, certificates, references — beats claims. Collect evidence as you go, with permission where needed.",
        sections: [
          { heading: "Claims are cheap; artefacts convince", body: "Anyone can write 'excellent report writer' on a CV. Showing a sanitised sample report, a dashboard you built, photos of an event you organised, or a reference letter quoting results settles the question. Proof of work is especially powerful early in a career or when changing fields, where your job titles do not yet tell the story. It also helps in interviews: 'Let me show you' is a stronger move than another adjective, and panels remember candidates who brought evidence." },
          { heading: "Collect as you go, with permission", body: "Evidence is easiest to gather at the moment of the work: save the final version, screenshot the result, note the numbers, and ask for a written reference while your contribution is fresh — people move jobs and memories fade. Always get permission before sharing anything belonging to an employer or client, and remove confidential figures, names and data; a redacted sample with a one-line explanation ('client name removed') is professional, not suspicious. Keep everything in one folder, backed up, organised by skill so you can assemble a tailored selection quickly." },
          { heading: "Curate for the audience", body: "A portfolio is not a dump of everything you have ever made. Choose three to six pieces that match the role or client you want, each with two lines of context: the problem, what you did, the result. A simple folder, a PDF, or a profile page is enough — polish matters less than relevance and clarity. Update it after every significant project, and prune pieces that no longer represent your level. The habit of collecting proof also feeds your CV bullets and interview stories with real numbers." },
        ],
        example: { title: "Show, don't tell", body: "Applying for a social media role, Mercy brought a one-page summary of an Instagram account she had grown for a local boutique: starting point, what she changed, results over three months, with the owner's permission and no sales figures disclosed. Competing candidates talked about being 'passionate about social media'. Mercy showed a track record — and got the role." },
        dos: ["Save evidence at the moment of the work", "Ask for references while contributions are fresh", "Curate 3–6 pieces per audience with context"],
        donts: ["Don't share employer or client material without permission", "Don't dump everything you have ever made", "Don't wait until you resign to collect proof"],
        checklist: ["One backed-up folder for proof of work", "Each piece has problem–action–result context", "Permissions and redactions handled"],
        selfCheck: [
          { question: "When is proof easiest to collect?", answer: "At the moment of the work — final versions, screenshots, numbers and references are all fresh then." },
          { question: "How do you handle confidential material?", answer: "Get permission, redact names and figures, and label the redaction — that itself signals professionalism." },
        ],
        nextStep: "Create your proof-of-work folder today and add three pieces with context lines. Note one reference to request this week.",
        points: ["Save your best work", "Ask for written references early", "Quantify outcomes"],
      },
    ],
  },
  {
    id: 6, slug: "job-search-strategies", title: "Job Search Strategies",
    category: "Job Search", level: "Beginner",
    summary: "Run your job search like a project: targets, pipeline and follow-up.",
    overview:
      "Sending hundreds of identical applications and hoping is exhausting and ineffective. This course teaches you to run the search like a project: choose target employers deliberately, protect yourself from the job scams that target Kenyan job seekers, manage applications as a pipeline with weekly reviews and polite follow-up, and use referrals in a way that makes it easy for people to help you. The result is fewer, better applications, a clear view of where things stand, and the resilience to keep going — because a managed search gives you feedback and next actions instead of silence and guesswork.",
    whoFor: [
      "Job seekers applying widely with little response",
      "Recent graduates starting their first serious search",
      "Anyone who has been approached by suspicious 'recruiters'",
      "Professionals planning a move while still employed",
    ],
    outcomes: [
      "Build a target employer list and apply where you genuinely fit",
      "Recognise and avoid job scams and fee-charging fraudsters",
      "Track applications as a pipeline and follow up professionally",
      "Ask for referrals with a forwardable summary that gets results",
    ],
    prerequisites: ["A current CV (the CV Writing Masterclass helps if not)"],
    effort:
      "About 50 minutes of reading across 4 lessons, plus a weekly 30-minute pipeline review while you search.",
    exercises: [
      "Build your list of 15–20 target employers with where they advertise and who you know there.",
      "Set up a simple pipeline tracker (notebook or spreadsheet) and enter every live application.",
      "Write your forwardable referral blurb in three sentences and save it ready to send.",
    ],
    careerRelevance: {
      roles: ["All job seekers", "Recent graduates", "Career changers"],
      note: "Kenya's job market rewards focus and referrals, and punishes desperation — including through scams that charge 'facilitation fees'. A managed, targeted search is both safer and more effective than mass application.",
    },
    lessons: [
      {
        slug: "targeting-the-right-roles", title: "Targeting the right roles", minutes: 12,
        summary: "List 15–20 employers you would genuinely work for and track their openings weekly. Focused applications to fitting roles beat hundreds of generic ones.",
        sections: [
          { heading: "Focus beats volume", body: "Every application costs time and hope. Spraying generic CVs at every advert spends both where your fit is weakest, and the silence that follows feels like rejection of you rather than of a poor match. A targeted search reverses this: you choose employers whose work fits your skills and values, watch them deliberately, and invest your effort in tailored applications where you meet most requirements. Twenty strong applications will outperform two hundred generic ones — and leave you energy to prepare for interviews." },
          { heading: "Building the target list", body: "List fifteen to twenty employers you would genuinely join: organisations in your sector and location, plus adjacent ones where your skills transfer. For each, note where they advertise (their website, specific job boards, professional associations), whether you know anyone there, and what roles they hire repeatedly. Check the list weekly on a fixed day. Include a mix: a few stretch employers, a solid core where you clearly fit, and some smaller organisations that hire faster and value versatility." },
          { heading: "Judging fit honestly", body: "You do not need to meet every line of an advert — meeting most core requirements with evidence is enough to apply, especially where the missing item is learnable. But be honest about hard requirements: a mandatory licence, degree or years of specific experience will filter you out regardless of enthusiasm, and applying anyway burns your credibility with that employer for future, fitting roles. Read adverts for the real job beneath the wish list, and spend your tailoring effort where the match is genuine." },
        ],
        example: { title: "Twenty targets, three interviews", body: "After months of mass applications with no replies, Joan listed eighteen employers — SACCOs, microfinance institutions and two county programmes — and checked their pages every Monday. She sent eleven tailored applications in six weeks and was interviewed three times, accepting a credit assistant role. The difference was not luck; it was fit, tailoring and timing." },
        dos: ["List 15–20 target employers and track them weekly", "Apply where you meet most core requirements", "Mix stretch, core and smaller employers"],
        donts: ["Don't spray identical CVs everywhere", "Don't ignore hard requirements like licences", "Don't only chase famous brands"],
        checklist: ["Target list written with where each advertises", "Weekly check day fixed", "Fit judged honestly per advert"],
        selfCheck: [
          { question: "Why do focused applications beat volume?", answer: "Effort goes where fit is real, tailoring is possible, and silence reflects match quality rather than your worth." },
          { question: "Must you meet every advert requirement?", answer: "No — most core requirements with evidence is enough, but hard requirements like licences are real filters." },
        ],
        nextStep: "Write your target employer list today — fifteen names minimum — and note where each one advertises vacancies.",
        points: ["Build a target employer list", "Apply where you meet most requirements", "Track everything in one place"],
      },
      {
        slug: "spotting-and-avoiding-job-scams", title: "Spotting and avoiding job scams", minutes: 12,
        summary: "Legitimate employers do not charge application, training or 'facilitation' fees, and do not hire over WhatsApp without an interview. Verify the company, check the email domain, and never send money or ID copies to unverified recruiters.",
        sections: [
          { heading: "The golden rule: you never pay to get hired", body: "Real employers pay you; they do not charge you. Any request for an application fee, training fee, medical fee paid to a personal number, 'facilitation' money or payment for a uniform before you have a contract is a scam, however official the letterhead looks. The same applies to being asked to buy products, pay for a 'slot', or send money to release your appointment letter. Legitimate recruitment costs are the employer's problem. The moment money is requested from you, stop — no exceptions, no 'but this one seems genuine'." },
          { heading: "Verify independently", body: "Scammers copy real company names and logos. Verify through channels you find yourself: the company's official website (typed by you, not clicked from their message), their known phone number, or a physical visit. Check email domains — a 'bank' writing from a free email address is not a bank. Be suspicious of offers with no interview, interviews only over chat, pressure to decide immediately, salaries far above market for vague duties, and adverts with no physical address or registration details. A real employer will not be offended by polite verification." },
          { heading: "Protect your documents and identity", body: "Your ID copy, certificates and bank details are valuable to fraudsters, who use them for loans and impersonation. Share document copies only with verified employers at the proper stage, mark copies 'for employment application only' where practical, and never send originals by courier to strangers. Never share M-Pesa PINs, bank passwords or one-time codes with anyone claiming to process your employment. If you are scammed, report to the police and the platform where you saw the advert, and warn others — silence lets the same fraud run again." },
        ],
        example: { title: "The facilitation fee", body: "Kevin received a polished 'appointment letter' from a company whose name resembled a real logistics firm, asking for KES 3,500 'facilitation' via a personal till number before reporting. He called the real firm's number from their website: they had never heard of the vacancy. The letterhead, stamp and signature were all copied. One verification call saved his money — and his ID copy, which they had also requested." },
        dos: ["Verify the company through channels you find yourself", "Check email domains and physical addresses", "Report scams to police and the platform"],
        donts: ["Never pay application, training or facilitation fees", "Don't send ID copies to unverified recruiters", "Don't accept offers with no real interview"],
        checklist: ["I know the never-pay rule by heart", "Verification steps noted for any offer", "Documents shared only after verification"],
        selfCheck: [
          { question: "What is the golden rule of job scams?", answer: "You never pay to get hired — any fee requested from the job seeker means scam, whatever the paperwork looks like." },
          { question: "How do you verify an employer safely?", answer: "Through contact details you find yourself on their official website, not links or numbers in the suspicious message." },
        ],
        nextStep: "Share the never-pay rule with one fellow job seeker today, and check any live 'offer' you hold against the verification steps.",
        points: ["Never pay to apply", "Verify the company independently", "Beware offers with no interview"],
      },
      {
        slug: "managing-your-pipeline", title: "Managing your pipeline", minutes: 11,
        summary: "Treat applications as a pipeline: applied, responded, interviewed, offer. Review weekly, follow up politely after 7–10 days, and keep applying while you wait.",
        sections: [
          { heading: "See the whole board", body: "A pipeline view replaces anxiety with information. Track every application in one place — spreadsheet, notebook, or M-Ploy's tracking — with employer, role, date applied, closing date, contact, status and next action. Statuses move through stages: applied, responded, interviewed, offer, closed. At a glance you can see whether your problem is too few applications, applications that never get responses (a CV or targeting issue), or interviews that do not convert (a preparation issue). Each problem has a different fix, and you cannot choose the fix without the data." },
          { heading: "The weekly review", body: "Once a week, spend thirty minutes reviewing the pipeline: move statuses, close dead applications honestly, decide follow-ups, and plan next week's targets from your employer list. Count your activity, not just outcomes — applications sent, follow-ups made, contacts reached — because activity is what you control. A search managed this way keeps momentum through the inevitable quiet weeks, and the record protects you from the two classic errors: forgetting a promising thread, and re-applying to the same role twice." },
          { heading: "Follow up once, politely — and keep going", body: "If you have heard nothing seven to ten days after a closing date, one short follow-up is professional: reference the role and date, restate your interest in one line, and ask about the timeline. Then let it go; repeated chasing irritates and rarely changes outcomes. Most importantly, never pause your search for one promising process. Interviews fall through, budgets freeze, internal candidates appear. Keep applying until you have a signed offer — hope is not a pipeline stage." },
        ],
        example: { title: "Data over despair", body: "After two discouraging months, Sam built a tracker and saw the pattern clearly: 40 applications, 2 responses. The problem was not effort — it was generic CVs to poorly fitting roles. He switched to targeted, tailored applications; his next 12 applications produced 4 responses. The pipeline told him what to fix, and morale followed the evidence." },
        dos: ["Track every application in one place", "Review the pipeline weekly for 30 minutes", "Follow up once after 7–10 days"],
        donts: ["Don't pause the search for one process", "Don't chase repeatedly", "Don't rely on memory for statuses"],
        checklist: ["Tracker set up with stages", "Weekly review in my calendar", "Next actions written for live applications"],
        selfCheck: [
          { question: "What does a pipeline reveal that feelings don't?", answer: "Where the search is actually stuck — volume, response rate, or interview conversion — so you fix the right problem." },
          { question: "When and how do you follow up?", answer: "Once, politely, seven to ten days after the closing date, referencing the role and asking about timelines." },
        ],
        nextStep: "Set up your tracker today and enter every live application with its status and next action.",
        points: ["Review the pipeline weekly", "Follow up once, politely", "Never stop at one application"],
      },
      {
        slug: "using-referrals-well", title: "Using referrals well", minutes: 11,
        summary: "Ask contacts for introductions with a short, forwardable summary of who you are and the exact role. Make it effortless for them to help you.",
        sections: [
          { heading: "Referrals run on trust", body: "When someone refers you, they spend a little of their reputation. That is why referrals work — the employer trusts the referrer's judgement — and why you must make referring you feel safe. Be honest about your fit, never exaggerate to a contact, and understand that a 'no' or a delay is not rejection; people protect their credibility carefully. Your job is to lower the effort and risk of helping you to nearly zero." },
          { heading: "The forwardable blurb", body: "Never make a contact compose your pitch. Send a short summary they can forward unchanged: who you are, your strongest relevant evidence, the exact role and company, and your CV attached. Three sentences is ideal: 'I am a customer service assistant with three years in telecom retail, consistently top-rated for first-call resolution. I am applying for the Team Leader role at [company] advertised this week. My CV is attached — I would be grateful for an introduction to the hiring team.' Name the exact role; 'any job' gives the referrer nothing to act on." },
          { heading: "Ask well, thank properly, report back", body: "Ask specifically and give an easy exit: 'Would you be comfortable forwarding this? No pressure at all if not.' If they help, thank them immediately, then update them at each stage — interview, outcome, even rejection — because referrers who hear nothing assume the worst and hesitate next time. If you get the role, your gratitude and good performance repay the debt and keep the door open for others. And when you are established, refer others the same way; the system only works if it circulates." },
        ],
        example: { title: "Effortless to forward", body: "Instead of 'Please hook me up with a job at your company', Diana sent her former supervisor a three-sentence blurb naming the exact vacancy, her two strongest results, and her CV. He forwarded it to HR the same morning with one line of his own: 'I supervised Diana for two years; she is excellent with difficult clients.' She was interviewed the following week." },
        dos: ["Send a forwardable three-sentence blurb", "Name the exact role and company", "Thank, update at each stage, report the outcome"],
        donts: ["Don't ask vaguely for 'any job'", "Don't make contacts write your pitch", "Don't disappear after being helped"],
        checklist: ["Blurb written and saved", "CV attached and current", "Referrers updated on outcomes"],
        selfCheck: [
          { question: "Why do referrals work?", answer: "The employer trusts the referrer's judgement — which is why you must make helping you low-effort and low-risk." },
          { question: "What does a forwardable blurb contain?", answer: "Who you are, strongest relevant evidence, the exact role and company — in about three sentences, CV attached." },
        ],
        nextStep: "Write your forwardable blurb today and identify two contacts who could use it for roles on your target list.",
        points: ["Send a forwardable blurb", "Name the exact role", "Thank and update your referrer"],
      },
    ],
  },
  {
    id: 7, slug: "freelancing-and-remote-work", title: "Freelancing & Remote Work",
    category: "Career Growth", level: "Advanced",
    summary: "Find clients, price your work and deliver reliably from anywhere.",
    overview:
      "Freelancing offers freedom and income beyond a single employer, but it is a business, not a gig lottery. This course covers the foundations that separate sustainable freelancers from exhausted ones: packaging one clear service for one type of client, pricing and proposals that prevent disputes, delivering remotely with the communication habits that build trust, and the money basics — separate accounts, tax saving, a buffer — that keep irregular income from becoming a crisis. Examples draw on Kenyan freelancers serving local SMEs and remote clients abroad. It assumes you have a sellable skill; it teaches you to sell and deliver it professionally.",
    whoFor: [
      "Skilled professionals considering freelance or remote client work",
      "Employees building a side income they want to run properly",
      "Freelancers who undercharge, chase payments or burn out",
    ],
    outcomes: [
      "Package one clear outcome for one type of client",
      "Price work and write proposals with scope, revisions and deposits",
      "Deliver remotely with proactive updates clients trust",
      "Separate business money, save for tax, and build a buffer",
    ],
    prerequisites: [
      "A skill you can already deliver to a paying standard",
      "A phone or computer and a way to receive payment (e.g. M-Pesa or bank)",
    ],
    effort:
      "About 55 minutes of reading across 4 lessons, plus time to draft your offer and proposal template.",
    exercises: [
      "Write your one-sentence service offer: outcome, client type, deliverable.",
      "Draft a one-page proposal template with scope, revisions, timeline and deposit terms.",
      "Open or designate a separate account or wallet for business money and set your tax-saving percentage.",
    ],
    careerRelevance: {
      roles: ["Freelance designer or writer", "Remote virtual assistant", "Bookkeeper for SMEs", "Social media manager", "Remote customer support"],
      note: "Kenyan freelancers serve both local SMEs and overseas clients remotely. The ones who last are not always the most talented — they are the ones who price clearly, communicate predictably and manage money deliberately.",
    },
    lessons: [
      {
        slug: "choosing-a-sellable-service", title: "Choosing a sellable service", minutes: 13,
        summary: "Package one clear outcome for one type of client — 'monthly bookkeeping for small shops' beats 'accounting services'. Specific offers are easier to price and refer.",
        sections: [
          { heading: "Specific sells; general stalls", body: "'I do design' forces every potential client to figure out whether you fit their problem. 'I design price lists, menus and social media posters for restaurants and cafes' answers that question instantly for exactly the people who need it. Specificity feels risky — surely a broader offer reaches more buyers? In practice the opposite happens: specific offers are easier to understand, price, refer and trust, because the client sees their own situation in your description. You can always expand later from a position of income." },
          { heading: "Outcome, audience, deliverable", body: "Build your offer from three parts. Outcome: the result the client wants, in their words — 'books that are ready for the accountant every month', not 'accounting services'. Audience: one type of client you understand — small shops, clinics, churches, online sellers. Deliverable: exactly what they receive and when — 'reconciled records and a one-page summary by the 5th'. Test the sentence on someone in that audience; if they immediately say 'we need that', you have an offer. If they look puzzled, sharpen it." },
          { heading: "Start where you have proof", body: "Your first service should be one you can already deliver well and evidence: past work, a sample, a reference. Freelancing is hard enough without learning the core skill on a paying client's deadline. If you lack proof, create it deliberately — do a small project for a community organisation or a discounted pilot for one client in exchange for a testimonial, with the scope agreed in writing. Then sell the proven thing, raise prices as demand grows, and let client requests guide which adjacent service to add next." },
        ],
        example: { title: "From 'accounting services' to booked out", body: "After months of vague enquiries, Felix repackaged: 'Monthly bookkeeping for small shops — reconciled M-Pesa and cash records, stock summary, and a one-page profit report by the 5th.' Shop owners immediately understood it, referrals became easy ('he does books for shops like ours'), and within a quarter he had a waiting list and raised his price." },
        dos: ["Name one outcome for one audience", "State the exact deliverable and timing", "Start with a service you can prove"],
        donts: ["Don't sell a vague list of everything you can do", "Don't learn the core skill on a client's deadline", "Don't copy another freelancer's offer blindly"],
        checklist: ["Offer sentence written: outcome, audience, deliverable", "Tested on someone in that audience", "Proof or pilot project ready"],
        selfCheck: [
          { question: "Why does specificity sell better than breadth?", answer: "Clients recognise their own problem instantly, and specific offers are easier to price, refer and trust." },
          { question: "What three parts make an offer?", answer: "Outcome in the client's words, one audience, and an exact deliverable with timing." },
        ],
        nextStep: "Write your one-sentence offer today and test it on one person in your target audience. Refine until they get it instantly.",
        points: ["One outcome, one audience", "Name the deliverable", "Start with skills you can prove"],
      },
      {
        slug: "pricing-and-proposals", title: "Pricing and proposals", minutes: 14,
        summary: "Price on value and time, state scope and revisions in writing, and take a deposit before starting. A one-page proposal prevents most disputes.",
        sections: [
          { heading: "Price from value and your floor", body: "Know two numbers: your floor — the minimum hourly or daily rate that covers your costs, tax and unpaid admin time — and the value to the client, which is often far higher. A menu redesign that lifts a restaurant's orders is worth more than the hours it took. Research what similar freelancers charge locally and on remote platforms, then price confidently within that landscape. Chronic underpricing does not win loyalty; it wins clients who value you least and leaves you too exhausted to do good work. Raise prices for new clients as your proof and demand grow." },
          { heading: "The one-page proposal", body: "Before starting, send a short written proposal: what you will deliver, what is not included, timeline, number of revision rounds, price, payment schedule and what you need from the client. This single page prevents most disputes, because disagreements usually come from different assumptions, not bad faith. 'Two revision rounds included; further changes billed at KES X per hour' is a sentence that saves friendships. Get explicit agreement — a reply saying 'approved' is enough for small jobs — before you begin." },
          { heading: "Deposits and payment discipline", body: "Take a deposit before starting, commonly a third to a half, with the balance on delivery or in milestones for longer work. A client unwilling to pay any deposit is telling you something important. Invoice promptly with clear details, state payment terms and due date, and follow up politely but firmly when payment is late — silence trains clients to pay you last. For remote and overseas clients, agree the payment method and who bears transfer fees in the proposal, not after delivery." },
        ],
        example: { title: "The proposal that prevented a dispute", body: "A Nairobi designer quoted a boutique for 'a logo and social media kit', with two revision rounds and a 50 percent deposit, all in a one-page proposal. When the client later requested a full rebrand direction in round three, the designer pointed kindly to the agreement and quoted the extra work. The client paid — the boundary had been set before emotions were involved." },
        dos: ["Know your floor rate; price toward value", "Put scope, revisions and timeline in writing", "Take a deposit before starting"],
        donts: ["Don't start on a verbal 'we'll sort payment later'", "Don't offer unlimited revisions", "Don't apologise for your price"],
        checklist: ["Floor rate calculated", "Proposal template ready", "Deposit and terms stated before work begins"],
        selfCheck: [
          { question: "What two numbers anchor your pricing?", answer: "Your floor rate (costs, tax, unpaid time) and the value of the outcome to the client." },
          { question: "What does the one-page proposal prevent?", answer: "Disputes from mismatched assumptions about scope, revisions, timeline and payment." },
        ],
        nextStep: "Draft your one-page proposal template today, including revision limits and deposit terms, ready for your next enquiry.",
        points: ["Written scope before work", "Deposit up front", "Limit revisions in the quote"],
      },
      {
        slug: "delivering-remotely", title: "Delivering remotely", minutes: 12,
        summary: "Agree communication hours, update clients before they ask, and deliver early where you can. Remote trust is built on predictable updates.",
        sections: [
          { heading: "Predictability is the product", body: "A remote client cannot see you working, so silence reads as absence. The freelancers clients rehire are not always the fastest — they are the ones whose communication is predictable: agreed hours when you are reachable, a brief update at agreed points, and early warning when anything slips. Set these expectations in the proposal and then keep them boringly. Predictability converts a stranger on the internet into a safe pair of hands, which is what clients actually buy." },
          { heading: "Update before they ask", body: "Send progress updates before the client wonders: 'Draft attached for your comments; on track for Friday.' If you hit a problem — missing content, a tool failure, illness — say so early with a revised plan, exactly as you would with an employer. Clients forgive delays they hear about in advance; they do not forgive surprises at the deadline. Keep a simple record of decisions and approvals in writing so neither side relies on memory when scope questions arise." },
          { heading: "Deliver early, invoice promptly, close well", body: "Where you can, deliver slightly early — it is the cheapest reputation you will ever buy. Hand over files in the agreed formats, with a short note on what is included and how to use it. Invoice the same day while the value is fresh, thank the client, and ask for a testimonial or referral while they are pleased. Then record what you learned: how long it really took, what you would price differently. That log is how your floor rate and estimates get honest over time." },
        ],
        example: { title: "The update habit", body: "A virtual assistant in Eldoret working for an overseas client sent a five-line update every Monday and Thursday: done, in progress, blocked, next. When she once fell ill, the client already knew the state of every task and simply waited two days. 'I never worry about your work,' the client wrote in her testimonial — the highest praise remote work offers." },
        dos: ["Agree reachable hours and update points", "Warn early when anything slips", "Invoice the day you deliver"],
        donts: ["Don't go silent between kickoff and deadline", "Don't surprise clients at delivery time", "Don't rely on memory for approvals"],
        checklist: ["Communication expectations in my proposal", "Update rhythm agreed per client", "Decisions recorded in writing"],
        selfCheck: [
          { question: "What do remote clients actually buy?", answer: "Predictability — agreed hours, proactive updates and early warnings that make you a safe pair of hands." },
          { question: "When do you ask for a testimonial?", answer: "At delivery, while the client is pleased and the value is fresh." },
        ],
        nextStep: "Add communication hours and update points to your proposal template, and send your current client a proactive update today.",
        points: ["Set response-time expectations", "Update proactively", "Deliver early, invoice promptly"],
      },
      {
        slug: "money-basics-for-freelancers", title: "Money basics for freelancers", minutes: 13,
        summary: "Keep business and personal money separate, set aside tax as you earn, and build a one-month buffer before quitting other income.",
        sections: [
          { heading: "Separate the money", body: "Run business income through a separate account or wallet from personal spending, even if both are in your name. Separation lets you see at a glance what the business earns, what it costs, and what you can safely pay yourself. Pay yourself a regular amount rather than dipping randomly; irregular income feels chaotic mainly when spending is irregular too. Keep simple records of every invoice and expense — a spreadsheet is enough — because reconstructing a year of M-Pesa messages at tax time is misery you can avoid in minutes a week." },
          { heading: "Tax is not optional, and it is not a surprise", body: "Freelance income is taxable in Kenya, and obligations depend on your situation and earnings. The habit that protects you is setting aside a fixed percentage of every payment in a separate place the day it arrives, so tax time is a transfer, not a crisis. Register appropriately, keep records, and get advice from a qualified tax professional or KRA resources for your circumstances — this lesson is general education, not tax advice. Clients who withhold tax or need invoices with your PIN details are a sign you are dealing with serious organisations; be ready." },
          { heading: "Build the buffer before you leap", body: "Freelance income arrives in waves: a great month, then two quiet ones. A buffer of at least one month of essential expenses — ideally growing toward three — turns those waves into weather instead of emergencies. Build it before quitting other income, not after. Price with the buffer in mind, save a fixed share of every payment automatically, and treat a full pipeline as a reason to save, not to spend. The buffer is also negotiating power: it lets you decline bad clients and late payers." },
        ],
        example: { title: "Waves, not emergencies", body: "When a writer in Kisumu lost her biggest client, her two-month buffer meant she could spend six weeks pitching better clients instead of accepting the first low-paying rush job offered. She replaced the income at a higher rate. The buffer had bought her the one thing freelancers need most in a gap: time to choose." },
        dos: ["Separate business and personal money", "Set aside a tax percentage from every payment", "Build at least a one-month buffer"],
        donts: ["Don't spend gross income as if it were salary", "Don't reconstruct records at tax time", "Don't quit other income without a buffer"],
        checklist: ["Separate account or wallet in use", "Tax percentage set aside per payment", "Buffer target and saving share decided"],
        selfCheck: [
          { question: "Why separate business money?", answer: "So you can see real earnings and costs, pay yourself deliberately, and keep clean records for tax." },
          { question: "What does a buffer buy you?", answer: "Time to choose good clients and survive quiet months without panic or bad deals." },
        ],
        nextStep: "Designate your separate business account or wallet today and decide the percentage you will set aside from every payment.",
        points: ["Separate accounts", "Save for tax monthly", "Build a buffer first"],
      },
    ],
  },
  {
    id: 8, slug: "digital-literacy-essentials", title: "Digital Literacy Essentials",
    category: "Tech Skills", level: "Beginner",
    summary: "Everyday computer, internet and safety skills employers expect.",
    overview:
      "Almost every formal job in Kenya now assumes a baseline of digital skill: organising files, writing professional email, using a spreadsheet, staying safe from fraud, and joining a video call without drama. This course builds that baseline practically, whether you work mainly from a smartphone or a computer. Each lesson teaches the small set of habits that cover most workplace situations — clear file names and cloud backup, recipient-checking before you send, the four spreadsheet skills behind most office work, password and scam hygiene, and video-call preparation. If technology sometimes makes you anxious at work, this course is designed to replace anxiety with routine.",
    whoFor: [
      "Job seekers who feel digital skills are a barrier to formal employment",
      "Employees who use phones confidently but computers less so",
      "Anyone returning to work after time away from office technology",
    ],
    outcomes: [
      "Organise files and back them up so nothing important is lost",
      "Use email and calendar invites correctly and safely",
      "Sort, filter and total data in a spreadsheet with confidence",
      "Protect accounts with unique passwords and two-factor authentication",
      "Join video calls prepared, audible and professional",
    ],
    prerequisites: [
      "A smartphone or computer with internet access",
      "An email account (free providers are fine)",
    ],
    effort:
      "About 1 hour 10 minutes of reading across 5 lessons, with short hands-on practice after each one.",
    exercises: [
      "Rename and reorganise your important documents into clear folders, then back them up to cloud storage.",
      "Build a small practice spreadsheet of household or business expenses using SUM, AVERAGE and a filter.",
      "Turn on two-factor authentication for your email and check that your passwords are unique.",
    ],
    careerRelevance: {
      roles: ["Office assistant", "Data clerk", "Customer care agent", "Store and inventory clerk", "Any hybrid or remote role"],
      note: "From county offices to SACCOs to retail chains, employers assume email, spreadsheets and safe internet habits. Demonstrating this baseline removes a common reason capable candidates are screened out.",
    },
    lessons: [
      {
        slug: "files-folders-and-cloud-storage", title: "Files, folders and cloud storage", minutes: 12,
        summary: "Name files clearly, keep one master folder per project, and back up important documents to cloud storage so a lost phone or laptop is an inconvenience, not a disaster.",
        sections: [
          { heading: "Names and homes for everything", body: "A file called 'Document(7).docx' on a crowded desktop is effectively lost. Give files clear names that say what they are and when: 'Wanjiku-CV-2026.pdf', 'March-stock-count.xlsx'. Keep one master folder per project or area of life — Job Search, Work, Personal Documents — with subfolders only where they genuinely help. The test of a system is whether you can find a document in under a minute while someone waits on the phone. Simple and consistent beats elaborate and abandoned." },
          { heading: "One master copy, clearly versioned", body: "Editing three copies of the same document in different folders guarantees confusion about which is current. Keep one master, and when you must send versions out, name them with dates or version numbers and keep the master untouched by recipients' edits. When a document is final, say so in the name. These tiny habits prevent the classic workplace accident: presenting last month's figures because the file looked identical to this month's." },
          { heading: "Backup to the cloud", body: "Phones are lost, laptops fail, and a single copy of your CV, certificates and work samples is a risk you do not need. Cloud storage — the free tiers of major providers are enough for documents — keeps copies you can reach from any device and share by link. Upload your important documents, turn on automatic backup for photos and files where available, and check occasionally that you can actually open the copies. A backup you have never tested is a hope, not a backup." },
        ],
        example: { title: "The lost phone that didn't matter", body: "When her phone was stolen on a matatu, Grace lost contacts and photos she had not backed up — but her CV, certificates, reference letters and job-search tracker were in cloud storage. She applied for two roles that same week from a borrowed laptop. The theft was upsetting; it did not touch her job search, because the important files lived in two places." },
        dos: ["Name files with what and when", "One master folder per project", "Back up important documents to the cloud"],
        donts: ["Don't keep the only copy on one device", "Don't edit multiple copies of the same file", "Don't trust a backup you never tested"],
        checklist: ["Important files renamed clearly", "Folder system I can search in a minute", "Cloud backup done and tested"],
        selfCheck: [
          { question: "What makes a file system good?", answer: "You can find any document in under a minute — clear names, one home per project, consistency over complexity." },
          { question: "Why keep one master copy?", answer: "Multiple edited copies create confusion about which version is current — a classic source of workplace errors." },
        ],
        nextStep: "Rename your five most important documents clearly and upload them to cloud storage today. Open one copy to prove it works.",
        points: ["Clear file names with dates", "One home per document", "Back up to the cloud"],
      },
      {
        slug: "email-and-calendar-basics", title: "Email and calendar basics", minutes: 12,
        summary: "Use subject lines, attachments and calendar invites properly; check the recipient list before sending, especially with Reply All.",
        sections: [
          { heading: "The mechanics that make you look competent", body: "Professional email rests on small mechanics: a subject line that states the topic, a greeting with the person's name, short paragraphs, a clear closing with your name and phone number. Attach files before writing the message so you never send the follow-up apology, and check the attachment opens and is the right version. Use CC for people who need to know, BCC sparingly and never to secretly copy someone into a dispute. These basics signal reliability before your content is even read." },
          { heading: "Reply, Reply All, and the recipient check", body: "The most expensive email button is Reply All. Before sending any message, look at the recipient list and ask: should every one of these people receive this? Salary discussions, complaints and personal matters have been broadcast to entire departments by one careless click. Equally, check you have not replied only to the sender when the whole group needs the answer. Two seconds of recipient-checking prevents the kind of error people remember for years." },
          { heading: "Calendar invites that work", body: "A good calendar invite has a clear title, the correct date and time, a location or meeting link, the attendee list, and a short agenda or purpose. Send invites instead of 'let us meet sometime' messages, accept or decline invites you receive so organisers can plan, and set reminders that give you travel time. When you must reschedule, update the invite rather than starting a confusing email thread. Shared calendars, used properly, quietly remove a whole category of workplace friction." },
        ],
        example: { title: "The Reply All that wasn't sent", body: "About to reply to a department-wide email with a comment meant only for her supervisor, Achieng paused at the recipient list — forty names — and switched to Reply. The comment, about a colleague's error, would have humiliated him publicly. Her two-second check is the whole lesson: the pause before sending is where professionalism lives." },
        dos: ["Attach first, then write; check the file opens", "Check recipients before every send", "Send calendar invites with agenda and location"],
        donts: ["Don't Reply All without checking the list", "Don't BCC people into disputes secretly", "Don't leave invites unanswered"],
        checklist: ["Subject lines state the topic", "Recipient check is a habit", "Invites include time, place and purpose"],
        selfCheck: [
          { question: "What is the two-second habit that prevents email disasters?", answer: "Checking the recipient list before sending — especially with Reply All." },
          { question: "What belongs in a calendar invite?", answer: "Clear title, date and time, location or link, attendees, and a short agenda or purpose." },
        ],
        nextStep: "Set up a simple email signature with your name and phone number, and practise the recipient check on every email this week.",
        points: ["Check recipients before sending", "Attach, then write", "Invite with agenda and location"],
      },
      {
        slug: "spreadsheets-for-work", title: "Spreadsheets for work", minutes: 14,
        summary: "Learn sorting, filtering, SUM/AVERAGE and simple charts. Most office spreadsheet work is these four skills done carefully.",
        sections: [
          { heading: "The four skills behind most office work", body: "Spreadsheets intimidate people who imagine advanced modelling. In reality, most workplace spreadsheet work is four skills: sorting data into order, filtering to show only what you need, totalling and averaging with SUM, AVERAGE and COUNT, and presenting a simple chart. Master those four and you can handle stock lists, expense trackers, attendance registers, sales summaries and most reports a supervisor will ask for. Everything else can be learned when a specific task demands it." },
          { heading: "Structure data so tools work", body: "Spreadsheets reward tidy structure: one header row with clear column names, one record per row, no merged cells inside the data, and consistent entries (dates as dates, numbers as numbers, not text). Most 'the formula doesn't work' problems are really structure problems — a blank row in the middle, a total typed as text, names spelled three ways. Keep raw data on one sheet and summaries on another, so sorting and filtering never destroy your source." },
          { heading: "Check your work like an auditor", body: "A spreadsheet will confidently total the wrong range. Build checking habits: estimate the answer before you calculate ('about 200 items, so the total should be near…'), verify one total by hand or calculator, and use filters to spot blanks and duplicates. When you share results, state what the figures cover and as of when. Supervisors trust people whose numbers survive checking — and quickly stop trusting those whose do not, however neat the formatting." },
        ],
        example: { title: "Four skills, one promotion conversation", body: "A store assistant who learned sorting, filtering and SUM began producing a weekly one-page stock summary: items running low (filter), total stock value (SUM), fastest movers (sort). Her supervisor started forwarding it to the branch manager. No advanced functions were involved — just tidy data, four skills, and numbers that checked out." },
        dos: ["Master sort, filter, SUM/AVERAGE/COUNT, simple charts", "Keep one header row and one record per row", "Estimate, then verify one total by hand"],
        donts: ["Don't merge cells inside data", "Don't type numbers as text", "Don't share figures without saying what they cover"],
        checklist: ["I can sort and filter a list confidently", "SUM, AVERAGE and COUNT used correctly", "Totals checked against an estimate"],
        selfCheck: [
          { question: "What four skills cover most office spreadsheet work?", answer: "Sorting, filtering, SUM/AVERAGE/COUNT, and simple charts — done on tidy data." },
          { question: "Why estimate before calculating?", answer: "An estimate catches wrong ranges and structure errors that a confident-looking total would hide." },
        ],
        nextStep: "Build a small expense or stock spreadsheet today using a header row, one filter and a SUM total — then check the total by hand.",
        points: ["Sort and filter confidently", "Know SUM, AVERAGE, COUNT", "Check totals by hand once"],
      },
      {
        slug: "staying-safe-online", title: "Staying safe online", minutes: 13,
        summary: "Use unique passwords with a password manager, turn on two-factor authentication, and treat unexpected links and attachments as hostile until verified.",
        sections: [
          { heading: "Passwords: unique, long, managed", body: "Reusing one password everywhere means a single leaked site hands criminals the keys to your email, bank and M-Pesa-linked accounts. Use a different, long password for every important account, and let a password manager remember them — you only memorise one strong master password. Where a manager is not possible, use long passphrases built from unrelated words plus numbers, never birthdays, phone numbers or 'password123'. Your email account deserves the strongest protection of all, because password resets for everything else flow through it." },
          { heading: "Two-factor authentication everywhere", body: "Two-factor authentication (2FA) means a stolen password alone is not enough to enter your account — the attacker also needs a code from your phone or authenticator app. Turn it on for email, banking, social media and any work system that offers it. Never share one-time codes with anyone, including people claiming to be from your bank or provider: legitimate staff will never ask for them. A request for your code is always a fraud attempt, however convincing the caller sounds." },
          { heading: "Links, attachments and too-good offers", body: "Treat unexpected links and attachments as hostile until verified — even if they appear to come from a colleague, whose account may be compromised. Check sender addresses carefully, hover or long-press to see real link destinations, and verify unusual requests ('pay this invoice', 'send gift cards', 'confirm your PIN') through a separate channel like a phone call to a known number. Keep devices and apps updated, lock your screen, and be sceptical of prizes, jobs and investments that arrive unsolicited and demand urgency or secrecy." },
        ],
        example: { title: "The code she didn't share", body: "A caller claiming to be from her bank said a fraud attempt was underway and asked Mary to read out the code just sent to her phone 'to block it'. She hung up and called the bank's official number from her card. There was no fraud attempt — the caller was the fraud, and the code would have authorised a transfer out of her account. Hanging up and calling back on a known number is the correct move, every time." },
        dos: ["Unique passwords, ideally via a password manager", "Turn on two-factor authentication", "Verify unusual requests by a separate channel"],
        donts: ["Never share one-time codes or PINs", "Don't reuse passwords across accounts", "Don't click unexpected links or attachments"],
        checklist: ["Email protected with 2FA and a unique password", "Banking and social accounts have 2FA", "Devices updated; screen lock on"],
        selfCheck: [
          { question: "Why does email need the strongest protection?", answer: "Password resets for other accounts flow through email — whoever controls it can take over the rest." },
          { question: "What do you do when asked for a one-time code?", answer: "Refuse and hang up; legitimate staff never ask. Call the organisation back on a number you know." },
        ],
        nextStep: "Turn on two-factor authentication for your email today, and change any password you have reused across accounts.",
        points: ["Unique passwords + 2FA", "Verify unexpected requests by phone", "Update your devices"],
      },
      {
        slug: "video-calls-that-work", title: "Video calls that work", minutes: 11,
        summary: "Test audio and camera before important calls, mute when not speaking, look at the camera when making key points, and have a phone-data backup plan.",
        sections: [
          { heading: "Prepare before the call, not during it", body: "Join important calls a few minutes early and test your audio, camera and connection before others arrive. Choose a quiet spot with light on your face rather than behind you, a neutral background, and the camera at eye level — a stack of books under a laptop works. Dress as you would for the meeting in person, at least where the camera sees. Have water, a notebook and any documents you might reference within reach, so you are not leaving the frame to search." },
          { heading: "During the call: mute, look, contribute", body: "Mute your microphone whenever you are not speaking; background noise from one participant degrades the call for everyone. Look at the camera when making key points — that is eye contact for the other side — and glance at faces on screen while listening. Introduce yourself when you speak in larger groups, keep contributions concise, and use the chat for links and figures so they are recorded. If you would not say it in a physical meeting room, do not type it in the chat either." },
          { heading: "Have a backup plan", body: "Connections fail: Wi-Fi drops, power goes, data runs out. Before an important call, know your fallback — phone data hotspot, a charged power bank, the dial-in number if one exists, and the organiser's phone number so you can message if you drop. If you do disconnect, rejoin calmly and ask what you missed rather than pretending. Employers running remote interviews in Kenya understand infrastructure realities; what they score is whether you prepared and recovered professionally." },
        ],
        example: { title: "Prepared beats perfect", body: "Interviewing by video for a remote support role, Tom tested his setup the evening before, positioned his laptop on books, and kept his phone hotspot ready. Mid-interview his Wi-Fi dropped; he rejoined within a minute via hotspot and briefly explained. The panel later said the calm recovery reassured them more than a flawless connection would have — it showed how he would handle client problems too." },
        dos: ["Test audio, camera and light before important calls", "Mute when not speaking", "Keep a data and power backup ready"],
        donts: ["Don't join from a noisy, backlit spot", "Don't leave your microphone open", "Don't pretend you heard what you missed"],
        checklist: ["Setup tested before the call", "Camera at eye level, face lit", "Backup connection and organiser's number ready"],
        selfCheck: [
          { question: "Where is 'eye contact' on a video call?", answer: "Looking at the camera when making key points, not at the faces on screen." },
          { question: "What should your backup plan include?", answer: "Alternative data connection, power backup, dial-in details and the organiser's number." },
        ],
        nextStep: "Do a test call with a friend this week: check light, camera height, audio and your mute habit before it matters.",
        points: ["Test before the call", "Mute by default", "Have a backup connection"],
      },
    ],
  },
];

export const ACADEMY_CATEGORIES = [
  "All",
  ...Array.from(new Set(ACADEMY_COURSES.map((c) => c.category))),
];

export const TOTAL_LESSONS = ACADEMY_COURSES.reduce((sum, c) => sum + c.lessons.length, 0);
