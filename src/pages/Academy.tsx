import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BookOpen, Search, Lock, CheckCircle2, Clock, Award, ChevronRight } from "lucide-react";
import academyImg from "@/assets/academy-learning.jpg";
import usePageTitle from "@/hooks/usePageTitle";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { SUBSCRIPTION_TIERS } from "@/lib/subscription";
import UpgradeBanner from "@/components/UpgradeBanner";

interface Lesson {
  title: string;
  minutes: number;
  body: string;
  points: string[];
}

interface Course {
  id: number;
  title: string;
  category: string;
  level: string;
  summary: string;
  lessons: Lesson[];
}

const lesson = (title: string, minutes: number, body: string, points: string[]): Lesson => ({
  title, minutes, body, points,
});

/**
 * The Ready-to-Work Academy catalogue. These are the actual courses and
 * lessons available on M-Ploy today — counts shown in the UI are computed
 * from this data, not marketing numbers.
 */
export const ACADEMY_COURSES: Course[] = [
  {
    id: 1, title: "CV Writing Masterclass", category: "CV & Resume", level: "Beginner",
    summary: "Write a clear, ATS-friendly CV that shows evidence of what you can do.",
    lessons: [
      lesson("What recruiters actually scan for", 8,
        "Recruiters and ATS software scan for role keywords, recent relevant experience and measurable results. Your job in the top third of page one is to make those three things impossible to miss.",
        ["Mirror the exact job title from the advert", "Put your strongest relevant result first", "Keep the CV to 1–2 pages"]),
      lesson("Writing achievement bullets", 10,
        "Replace duties with achievements using the pattern: action verb + what you did + measurable result. 'Served customers' becomes 'Served 80+ customers a day and kept queue times under five minutes.'",
        ["Start with a strong verb", "Add a number wherever you honestly can", "One achievement per bullet"]),
      lesson("Beating the ATS honestly", 9,
        "Applicant tracking systems parse headings, dates and keywords. Use standard section headings, a single column, and keywords taken truthfully from the job description — never hide white text or stuff keywords you cannot evidence.",
        ["Use standard headings: Experience, Education, Skills", "Avoid tables and text boxes for key content", "Save and send as PDF unless told otherwise"]),
      lesson("Tailoring for each application", 8,
        "Keep one master CV, then spend ten minutes per application reordering bullets and swapping in the employer's language for skills you genuinely have.",
        ["Reorder bullets so the most relevant is first", "Match skill names to the advert", "Remove anything irrelevant to this role"]),
      lesson("Proofreading and final checks", 6,
        "Read the CV aloud, check every date and phone digit, and ask someone else to read it. A wrong phone number silently ends more applications than weak experience does.",
        ["Check phone, email and dates digit by digit", "Read aloud for errors", "Name the file YourName-CV.pdf"]),
    ],
  },
  {
    id: 2, title: "Interview Preparation", category: "Interviews", level: "Beginner",
    summary: "Prepare stories, research employers and answer common questions with confidence.",
    lessons: [
      lesson("Researching the employer", 8,
        "Spend 30 minutes on the employer's website, recent news and the job advert. Note their customers, products and current priorities so your answers connect to their real problems.",
        ["Know what they sell and to whom", "Prepare two questions about the role", "Re-read the advert the night before"]),
      lesson("The STAR method", 10,
        "Answer behavioural questions with Situation, Task, Action, Result. Keep each story under two minutes and end with what you learned or the measurable outcome.",
        ["Prepare 4–5 stories covering teamwork, pressure and problem-solving", "Spend most time on your Action", "Always land on a Result"]),
      lesson("Common questions, strong answers", 10,
        "'Tell me about yourself' means a 90-second summary: present role, relevant proof, why this job. 'Weakness' means a real, managed weakness with the system you use to handle it.",
        ["Present → proof → why this role", "Be specific, not generic", "Never criticise a former employer"]),
      lesson("Salary and closing questions", 7,
        "Research the market range for the role in Kenya, give a range rather than a single figure, and close by asking about next steps and timelines.",
        ["Give a researched range", "Ask what success looks like in 90 days", "Thank the panel and confirm next steps"]),
      lesson("The day itself", 6,
        "Arrive 15 minutes early, bring printed CVs and ID, silence your phone, and send a short thank-you message the same day referencing something specific from the conversation.",
        ["Plan the route and a backup", "Bring CV copies and certificates", "Follow up within 24 hours"]),
    ],
  },
  {
    id: 3, title: "Workplace Communication", category: "Soft Skills", level: "Intermediate",
    summary: "Write clear emails, run better meetings and handle difficult conversations.",
    lessons: [
      lesson("Clear professional email", 8,
        "One email, one purpose. Put the request in the subject line, the key point in the first sentence, and the deadline in bold terms a busy reader cannot miss.",
        ["Subject = action + topic", "First line = the point", "End with a clear next step and date"]),
      lesson("Listening and asking good questions", 8,
        "Most workplace conflict starts with assumed understanding. Paraphrase what you heard, ask one clarifying question, and confirm decisions in writing afterwards.",
        ["Paraphrase before responding", "Ask 'what does done look like?'", "Confirm agreements by email"]),
      lesson("Meetings that end with decisions", 9,
        "Circulate a short agenda beforehand, keep updates in writing, and close every meeting by naming owners and deadlines out loud.",
        ["Agenda before, notes after", "Decisions need an owner and a date", "Park off-topic items visibly"]),
      lesson("Difficult conversations", 10,
        "Describe the observable behaviour, its impact, and what you need instead — without labelling the person. Stay specific, stay calm, and agree the next step together.",
        ["Behaviour, impact, request", "Use 'I' statements", "Agree a follow-up date"]),
      lesson("Presenting to a room", 9,
        "Structure talks as problem, evidence, recommendation. Practise the first 60 seconds until they are automatic; confidence follows preparation.",
        ["One message per slide", "Rehearse the opening", "End with the decision you need"]),
    ],
  },
  {
    id: 4, title: "Professional Etiquette", category: "Soft Skills", level: "Beginner",
    summary: "The everyday behaviours that make colleagues and managers trust you.",
    lessons: [
      lesson("Punctuality and reliability", 6,
        "Being on time and doing what you said you would do is the fastest reputation builder in any workplace. If you will miss a deadline, say so early with a new date.",
        ["Arrive early, start on time", "Flag delays before they happen", "Under-promise, over-deliver"]),
      lesson("Phone and messaging etiquette", 7,
        "Keep work chats professional: greet, state the point, avoid late-night messages unless urgent, and never forward private conversations.",
        ["One message, full context", "Respect working hours", "No gossip in writing"]),
      lesson("Dressing for the role", 6,
        "Match the formality of the workplace, keep clothes clean and pressed, and when unsure dress one step smarter than the daily norm.",
        ["Observe before you assume", "Clean and neat beats expensive", "Dress for the meeting you want"]),
      lesson("Handling feedback", 8,
        "Listen fully, ask for a specific example, thank the person, and decide later what to act on. Defending yourself in the moment blocks the useful information.",
        ["Listen, clarify, thank", "Ask for examples", "Report back what you changed"]),
    ],
  },
  {
    id: 5, title: "Personal Branding", category: "Career Growth", level: "Intermediate",
    summary: "Build a credible professional reputation online and in person.",
    lessons: [
      lesson("Defining your professional story", 8,
        "Your brand is the sentence people say about you when you leave the room. Choose two strengths you can evidence and repeat them consistently across your CV, profiles and conversations.",
        ["Pick two evidenced strengths", "Keep the story consistent", "Show proof, not adjectives"]),
      lesson("A credible online presence", 9,
        "Use a clear photo, a headline that names your role and value, and posts that share useful work. Remove anything you would not want an employer to read.",
        ["Headline = role + value", "Share work, not complaints", "Audit old posts"]),
      lesson("Networking without being pushy", 8,
        "Offer help before asking for it, follow up within a week of meeting someone, and keep a simple list of contacts with notes on what matters to them.",
        ["Give first", "Follow up fast", "Keep notes on people"]),
      lesson("Building proof of work", 9,
        "A small portfolio — samples, screenshots, certificates, references — beats claims. Collect evidence as you go, with permission where needed.",
        ["Save your best work", "Ask for written references early", "Quantify outcomes"]),
    ],
  },
  {
    id: 6, title: "Job Search Strategies", category: "Job Search", level: "Beginner",
    summary: "Run your job search like a project: targets, pipeline and follow-up.",
    lessons: [
      lesson("Targeting the right roles", 8,
        "List 15–20 employers you would genuinely work for and track their openings weekly. Focused applications to fitting roles beat hundreds of generic ones.",
        ["Build a target employer list", "Apply where you meet most requirements", "Track everything in one place"]),
      lesson("Spotting and avoiding job scams", 8,
        "Legitimate employers do not charge application, training or 'facilitation' fees, and do not hire over WhatsApp without an interview. Verify the company, check the email domain, and never send money or ID copies to unverified recruiters.",
        ["Never pay to apply", "Verify the company independently", "Beware offers with no interview"]),
      lesson("Managing your pipeline", 7,
        "Treat applications as a pipeline: applied, responded, interviewed, offer. Review weekly, follow up politely after 7–10 days, and keep applying while you wait.",
        ["Review the pipeline weekly", "Follow up once, politely", "Never stop at one application"]),
      lesson("Using referrals well", 7,
        "Ask contacts for introductions with a short, forwardable summary of who you are and the exact role. Make it effortless for them to help you.",
        ["Send a forwardable blurb", "Name the exact role", "Thank and update your referrer"]),
    ],
  },
  {
    id: 7, title: "Freelancing & Remote Work", category: "Career Growth", level: "Advanced",
    summary: "Find clients, price your work and deliver reliably from anywhere.",
    lessons: [
      lesson("Choosing a sellable service", 9,
        "Package one clear outcome for one type of client — 'monthly bookkeeping for small shops' beats 'accounting services'. Specific offers are easier to price and refer.",
        ["One outcome, one audience", "Name the deliverable", "Start with skills you can prove"]),
      lesson("Pricing and proposals", 10,
        "Price on value and time, state scope and revisions in writing, and take a deposit before starting. A one-page proposal prevents most disputes.",
        ["Written scope before work", "Deposit up front", "Limit revisions in the quote"]),
      lesson("Delivering remotely", 8,
        "Agree communication hours, update clients before they ask, and deliver early where you can. Remote trust is built on predictable updates.",
        ["Set response-time expectations", "Update proactively", "Deliver early, invoice promptly"]),
      lesson("Money basics for freelancers", 9,
        "Keep business and personal money separate, set aside tax as you earn, and build a one-month buffer before quitting other income.",
        ["Separate accounts", "Save for tax monthly", "Build a buffer first"]),
    ],
  },
  {
    id: 8, title: "Digital Literacy Essentials", category: "Tech Skills", level: "Beginner",
    summary: "Everyday computer, internet and safety skills employers expect.",
    lessons: [
      lesson("Files, folders and cloud storage", 8,
        "Name files clearly, keep one master folder per project, and back up important documents to cloud storage so a lost phone or laptop is an inconvenience, not a disaster.",
        ["Clear file names with dates", "One home per document", "Back up to the cloud"]),
      lesson("Email and calendar basics", 8,
        "Use subject lines, attachments and calendar invites properly; check the recipient list before sending, especially with Reply All.",
        ["Check recipients before sending", "Attach, then write", "Invite with agenda and location"]),
      lesson("Spreadsheets for work", 10,
        "Learn sorting, filtering, SUM/AVERAGE and simple charts. Most office spreadsheet work is these four skills done carefully.",
        ["Sort and filter confidently", "Know SUM, AVERAGE, COUNT", "Check totals by hand once"]),
      lesson("Staying safe online", 9,
        "Use unique passwords with a password manager, turn on two-factor authentication, and treat unexpected links and attachments as hostile until verified.",
        ["Unique passwords + 2FA", "Verify unexpected requests by phone", "Update your devices"]),
      lesson("Video calls that work", 7,
        "Test audio and camera before important calls, mute when not speaking, look at the camera when making key points, and have a phone-data backup plan.",
        ["Test before the call", "Mute by default", "Have a backup connection"]),
    ],
  },
];

const categories = ["All", ...Array.from(new Set(ACADEMY_COURSES.map((c) => c.category)))];
const totalLessons = ACADEMY_COURSES.reduce((sum, c) => sum + c.lessons.length, 0);
const PROGRESS_KEY = "mploy-academy-completed";

const Academy = () => {
  usePageTitle("Academy", {
    description: `Ready-to-Work Academy: ${ACADEMY_COURSES.length} self-paced employability courses with ${totalLessons} lessons on CV writing, interviews, communication and digital skills.`,
    path: "/academy",
  });
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [openCourseId, setOpenCourseId] = useState<number | null>(null);
  const [openLesson, setOpenLesson] = useState<{ courseId: number; index: number } | null>(null);
  const [completed, setCompleted] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "[]"); } catch { return []; }
  });
  const { subscriptionTier } = useAuth();
  const maxLessons = SUBSCRIPTION_TIERS[subscriptionTier].limits.academyLessons;

  useEffect(() => {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(completed)); } catch { /* ignore */ }
  }, [completed]);

  // Lessons unlock in catalogue order up to the plan's lesson allowance.
  const lessonAllowance = useMemo(() => {
    const unlocked = new Set<string>();
    let count = 0;
    for (const course of ACADEMY_COURSES) {
      course.lessons.forEach((_, i) => {
        if (count < maxLessons) unlocked.add(`${course.id}:${i}`);
        count += 1;
      });
    }
    return unlocked;
  }, [maxLessons]);

  const filtered = ACADEMY_COURSES.filter((c) => {
    const matchesCategory = activeCategory === "All" || c.category === activeCategory;
    const matchesSearch = !search || c.title.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const activeLesson = openLesson
    ? ACADEMY_COURSES.find((c) => c.id === openLesson.courseId)?.lessons[openLesson.index]
    : null;
  const activeCourse = openLesson ? ACADEMY_COURSES.find((c) => c.id === openLesson.courseId) : null;

  const toggleComplete = (key: string) =>
    setCompleted((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  return (
    <div className="min-h-screen bg-background bg-mesh">
      <Navbar />
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 mb-4">
              <Award className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">Ready-to-Work Academy</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-foreground tracking-tight mb-2">
              Ready-to-Work Academy
            </h1>
            <p className="text-muted-foreground text-lg mb-6">
              {ACADEMY_COURSES.length} self-paced courses · {totalLessons} lessons.{" "}
              {maxLessons === Infinity
                ? "Your plan includes every lesson."
                : `Your plan includes the first ${maxLessons} lessons in the catalogue — the rest unlock on a higher plan.`}
            </p>
            <div className="rounded-2xl overflow-hidden shadow-lg border border-border">
              <img src={academyImg} alt="Students learning in a modern digital classroom" className="w-full h-[200px] sm:h-[280px] object-cover" loading="lazy" />
            </div>
          </motion.div>

          {maxLessons !== Infinity && (
            <UpgradeBanner
              requiredTier={maxLessons <= 3 ? "basic" : "premium"}
              feature={`More academy lessons (${maxLessons} included on your current plan)`}
            />
          )}

          {activeLesson && activeCourse && openLesson && (
            <section aria-label={`Lesson: ${activeLesson.title}`} className="mb-10 rounded-2xl border border-border bg-card p-6 shadow-card">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
                {activeCourse.title} · Lesson {openLesson.index + 1} of {activeCourse.lessons.length}
              </p>
              <h2 className="font-display text-2xl font-bold text-foreground mb-3">{activeLesson.title}</h2>
              <p className="text-muted-foreground leading-relaxed mb-4">{activeLesson.body}</p>
              <ul className="space-y-2 mb-6">
                {activeLesson.points.map((point) => (
                  <li key={point} className="flex items-start gap-2 text-sm text-foreground">
                    <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant={completed.includes(`${activeCourse.id}:${openLesson.index}`) ? "outline" : "default"}
                  className="rounded-xl"
                  onClick={() => toggleComplete(`${activeCourse.id}:${openLesson.index}`)}
                >
                  {completed.includes(`${activeCourse.id}:${openLesson.index}`) ? "Completed ✓ — tap to undo" : "Mark lesson complete"}
                </Button>
                <Button variant="ghost" className="rounded-xl" onClick={() => setOpenLesson(null)}>
                  Close lesson
                </Button>
              </div>
            </section>
          )}

          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <label htmlFor="academy-search" className="sr-only">Search courses</label>
              <Input
                id="academy-search"
                type="search"
                placeholder="Search courses..."
                className="pl-11 h-11 rounded-xl bg-card border-border shadow-xs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-8" role="group" aria-label="Course categories">
            {categories.map((c) => (
              <button
                key={c}
                aria-pressed={activeCategory === c}
                onClick={() => setActiveCategory(c)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                  activeCategory === c
                    ? "bg-gradient-primary text-primary-foreground shadow-glow"
                    : "bg-card border border-border text-muted-foreground hover:text-foreground hover:border-foreground/20"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            {filtered.map((course) => {
              const minutes = course.lessons.reduce((sum, l) => sum + l.minutes, 0);
              const done = course.lessons.filter((_, i) => completed.includes(`${course.id}:${i}`)).length;
              const expanded = openCourseId === course.id;
              return (
                <article key={course.id} className="bg-card rounded-2xl border border-border p-6 shadow-card">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="px-2.5 py-1 rounded-lg bg-muted text-[10px] font-medium text-muted-foreground">{course.category}</span>
                    <span className="px-2.5 py-1 rounded-lg bg-accent text-[10px] font-semibold text-accent-foreground">{course.level}</span>
                  </div>
                  <h2 className="font-display font-semibold text-card-foreground text-lg mb-1">{course.title}</h2>
                  <p className="text-sm text-muted-foreground mb-3">{course.summary}</p>
                  <p className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mb-4">
                    <span className="flex items-center gap-1"><BookOpen className="h-3 w-3" aria-hidden="true" />{course.lessons.length} lessons</span>
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />about {minutes} minutes</span>
                    {done > 0 && <span>{done}/{course.lessons.length} completed</span>}
                  </p>
                  <Button
                    variant="outline"
                    className="rounded-xl"
                    aria-expanded={expanded}
                    onClick={() => setOpenCourseId(expanded ? null : course.id)}
                  >
                    {expanded ? "Hide lessons" : "View lessons"}
                    <ChevronRight className={`ml-1 h-4 w-4 transition-transform ${expanded ? "rotate-90" : ""}`} aria-hidden="true" />
                  </Button>
                  {expanded && (
                    <ol className="mt-4 space-y-2">
                      {course.lessons.map((l, i) => {
                        const key = `${course.id}:${i}`;
                        const unlocked = lessonAllowance.has(key);
                        return (
                          <li key={key}>
                            {unlocked ? (
                              <button
                                onClick={() => { setOpenLesson({ courseId: course.id, index: i }); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                                className="flex w-full items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-left text-sm hover:bg-muted/50"
                              >
                                {completed.includes(key)
                                  ? <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                                  : <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                                <span className="flex-1">{i + 1}. {l.title}</span>
                                <span className="text-xs text-muted-foreground">{l.minutes} min</span>
                              </button>
                            ) : (
                              <div className="flex w-full items-center gap-2 rounded-xl border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground">
                                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span className="flex-1">{i + 1}. {l.title}</span>
                                <Link to="/#pricing" className="text-xs font-semibold text-primary hover:underline">
                                  Upgrade to unlock
                                </Link>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </article>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <p className="py-16 text-center text-muted-foreground">No courses match your search.</p>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Academy;
