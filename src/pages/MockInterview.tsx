import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Mic, MicOff, Volume2, Send, Loader2, Trophy, RotateCcw, Languages } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import usePageTitle from "@/hooks/usePageTitle";
import { isAppMode } from "@/lib/app-shell";
import { useAuth } from "@/contexts/AuthContext";
import { supabase, supabaseAnonKey, supabaseUrl } from "@/integrations/supabase/client";
import {
  INTERVIEW_COPY, INTERVIEW_QUESTIONS, scoreInterviewAnswers, type InterviewLang,
} from "@/lib/uniqueness";

interface Turn { role: "interviewer" | "candidate"; text: string }

/**
 * AI mock interviews in English / Kiswahili. Signed-in members get live
 * AI follow-ups from the existing career-coach edge function; everyone
 * gets the structured question set, text-to-speech, speech input where
 * the browser supports it, and a transparent local score.
 */
const MockInterview = () => {
  usePageTitle("AI Mock Interview — English & Kiswahili", {
    description: "Practise job interviews in English or Kiswahili with the M-Ploy AI interviewer. Speak or type, listen to questions, and get scored feedback.",
    path: "/mock-interview",
  });
  const appMode = isAppMode();
  const { user } = useAuth();
  const [lang, setLang] = useState<InterviewLang>("en");
  const [role, setRole] = useState("");
  const [started, setStarted] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [finished, setFinished] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const copy = INTERVIEW_COPY[lang];
  const questions = INTERVIEW_QUESTIONS[lang];
  const answers = turns.filter((t) => t.role === "candidate").map((t) => t.text);
  const result = scoreInterviewAnswers(answers);
  const speechSupported = typeof window !== "undefined" &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, busy]);

  const speak = (text: string) => {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === "sw" ? "sw-KE" : "en-KE";
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    } catch { /* TTS unsupported — text remains */ }
  };

  const askAi = async (history: Turn[], instruction: string): Promise<string | null> => {
    if (!user) return null;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return null;
      const system = lang === "sw"
        ? `Wewe ni mhojaji wa kazi wa M-Ploy. Fanya mahojiano ya majaribio kwa Kiswahili${role ? ` kwa nafasi ya ${role}` : ""}. Uliza swali MOJA fupi kwa wakati, toa maoni mafupi yenye kujenga, kisha swali linalofuata. Usitoe orodha ndefu.`
        : `You are the M-Ploy AI interviewer. Run a mock job interview in English${role ? ` for a ${role} role` : ""}. Ask ONE short question at a time, give brief constructive feedback on the last answer, then the next question. Keep replies under 90 words.`;
      const res = await fetch(`${supabaseUrl}/functions/v1/career-coach`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          messages: [
            { role: "user", content: `${system}\n\n${instruction}` },
            ...history.slice(-10).map((t) => ({
              role: t.role === "interviewer" ? "assistant" : "user",
              content: t.text,
            })),
          ],
        }),
      });
      if (!res.ok || !res.body) return null;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let text = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const data = trimmed.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          try {
            const json = JSON.parse(data);
            text += json.choices?.[0]?.delta?.content || "";
          } catch { /* ignore malformed chunks */ }
        }
      }
      return text.trim() || null;
    } catch {
      return null;
    }
  };

  const start = async () => {
    setStarted(true);
    setFinished(false);
    setAiFeedback(null);
    setBusy(true);
    const ai = await askAi([], lang === "sw" ? "Anza mahojiano: karibisha mgombea na uliza swali la kwanza." : "Start the interview: welcome the candidate and ask the first question.");
    const first = ai || questions[0];
    setTurns([{ role: "interviewer", text: first }]);
    setBusy(false);
    speak(first);
  };

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    const next: Turn[] = [...turns, { role: "candidate", text }];
    setTurns(next);
    setInput("");
    const answered = next.filter((t) => t.role === "candidate").length;
    setBusy(true);
    const ai = await askAi(next, lang === "sw"
      ? "Toa maoni mafupi kuhusu jibu hilo, kisha uliza swali linalofuata la mahojiano."
      : "Give brief feedback on that answer, then ask the next interview question.");
    const fallback = questions[Math.min(answered, questions.length - 1)];
    const reply = ai || (answered >= questions.length
      ? (lang === "sw" ? "Asante! Umemaliza maswali yote. Bonyeza 'Maliza' kupata alama zako." : "Thank you! That covers all the questions. Tap Finish to get your score.")
      : fallback);
    setTurns([...next, { role: "interviewer", text: reply }]);
    setBusy(false);
    speak(reply);
  };

  const finish = async () => {
    setFinished(true);
    try { window.speechSynthesis.cancel(); } catch { /* noop */ }
    if (answers.length) {
      setBusy(true);
      const ai = await askAi(turns, lang === "sw"
        ? "Mahojiano yamekwisha. Toa maoni ya mwisho: nguvu mbili na jambo moja la kuboresha, kwa ufupi."
        : "The interview is over. Give final feedback: two strengths and one thing to improve, briefly.");
      setAiFeedback(ai);
      setBusy(false);
    }
  };

  const toggleListen = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = lang === "sw" ? "sw-KE" : "en-KE";
    rec.interimResults = true;
    rec.onresult = (event: any) => {
      const transcript = Array.from(event.results).map((r: any) => r[0].transcript).join(" ");
      setInput(transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const reset = () => {
    setStarted(false); setTurns([]); setInput(""); setFinished(false); setAiFeedback(null);
    try { window.speechSynthesis.cancel(); } catch { /* noop */ }
  };

  return (
    <div className="min-h-screen bg-background">
      {!appMode && <Navbar />}
      <div className={appMode ? "pb-24 pt-6" : "pb-16 pt-8"}>
        <div className="container mx-auto max-w-3xl px-4">
          <div className="relative mb-6 overflow-hidden rounded-2xl bg-hero p-8 sm:p-10">
            <div className="absolute right-0 top-0 h-[240px] w-[240px] rounded-full bg-violet-400/10 blur-[90px]" />
            <div className="relative z-10">
              <p className="mb-3 flex items-center gap-2 text-sm font-medium text-primary-foreground/70">
                <Mic className="h-5 w-5 text-secondary" /> English · Kiswahili
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-primary-foreground sm:text-4xl">{copy.title}</h1>
              <p className="mt-2 max-w-lg text-primary-foreground/60">{copy.intro}</p>
            </div>
          </div>

          {!started ? (
            <section className="rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8" aria-label="Interview setup">
              <p className="flex items-center gap-2 text-sm font-bold text-foreground"><Languages className="h-4 w-4 text-primary" /> Language / Lugha</p>
              <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Choose interview language">
                {([["en", "English"], ["sw", "Kiswahili"]] as [InterviewLang, string][]).map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={lang === value} onClick={() => setLang(value)}
                    className={`rounded-xl border px-4 py-3 font-display font-bold transition-all ${lang === value ? "border-primary bg-gradient-primary text-primary-foreground shadow-glow" : "border-border bg-background text-foreground hover:border-primary/40"}`}>
                    {label}
                  </button>
                ))}
              </div>
              <label htmlFor="interview-role" className="mt-5 block text-sm font-bold text-foreground">
                {lang === "sw" ? "Nafasi unayojiandaa (hiari)" : "Role you are preparing for (optional)"}
              </label>
              <input id="interview-role" value={role} onChange={(e) => setRole(e.target.value)} maxLength={80}
                placeholder={lang === "sw" ? "Mfano: Muuzaji, Dereva, Mwalimu…" : "e.g. Sales rep, Driver, Teacher…"}
                className="mt-2 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm" />
              {!user && (
                <p className="mt-4 rounded-xl bg-muted/60 p-3.5 text-xs leading-relaxed text-muted-foreground">
                  You can practise the structured questions now. <Link to="/auth" state={{ from: "/mock-interview" }} className="font-bold text-primary">Sign in</Link> for
                  live AI follow-up questions and personalised feedback.
                </p>
              )}
              <Button onClick={start} disabled={busy} className="mt-6 w-full rounded-xl bg-gradient-primary font-semibold text-primary-foreground">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mic className="mr-2 h-4 w-4" />}
                {copy.start}
              </Button>
            </section>
          ) : (
            <section className="rounded-2xl border border-border bg-card shadow-card" aria-label="Interview">
              <div ref={scrollRef} className="max-h-[52vh] space-y-3 overflow-y-auto p-5">
                {turns.map((t, i) => (
                  <div key={i} className={`flex ${t.role === "candidate" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      t.role === "candidate"
                        ? "rounded-br-md bg-gradient-primary text-primary-foreground"
                        : "rounded-bl-md bg-muted text-foreground"}`}>
                      <p className="whitespace-pre-wrap">{t.text}</p>
                      {t.role === "interviewer" && (
                        <button type="button" onClick={() => speak(t.text)}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-primary"
                          aria-label={`${copy.listen}: ${t.text.slice(0, 60)}`}>
                          <Volume2 className="h-3.5 w-3.5" /> {copy.listen}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {busy && (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> {lang === "sw" ? "Mhojaji anafikiria…" : "Interviewer is thinking…"}
                  </p>
                )}
              </div>

              {!finished ? (
                <div className="border-t border-border p-4">
                  <label htmlFor="interview-answer" className="sr-only">{copy.yourAnswer}</label>
                  <Textarea id="interview-answer" rows={3} value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={copy.yourAnswer} className="rounded-xl"
                    onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(); }} />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {speechSupported && (
                      <Button type="button" variant={listening ? "destructive" : "outline"} onClick={toggleListen} className="gap-1.5 rounded-xl" aria-pressed={listening}>
                        {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                        {listening ? (lang === "sw" ? "Simamisha" : "Stop") : copy.speak}
                      </Button>
                    )}
                    <Button onClick={send} disabled={busy || !input.trim()} className="flex-1 gap-1.5 rounded-xl bg-gradient-primary font-semibold text-primary-foreground">
                      <Send className="h-4 w-4" /> {copy.send}
                    </Button>
                    <Button type="button" variant="outline" onClick={finish} disabled={busy || answers.length === 0} className="rounded-xl">
                      {copy.finish}
                    </Button>
                  </div>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {answers.length} {lang === "sw" ? "majibu" : "answers"} · {speechSupported
                      ? (lang === "sw" ? "Unaweza kuongea au kuandika." : "Speak or type — whichever is easier.")
                      : (lang === "sw" ? "Kivinjari hiki hakitumii kuongea; andika jibu lako." : "Speech input is not supported in this browser; typing works fine.")}
                  </p>
                </div>
              ) : (
                <div className="border-t border-border p-5" aria-label={copy.scoreTitle}>
                  <h2 className="flex items-center gap-2 font-display text-xl font-bold text-foreground">
                    <Trophy className="h-5 w-5 text-amber-500" /> {copy.scoreTitle}: {result.score}/100
                  </h2>
                  <Progress value={result.score} className="mt-3 h-2.5" aria-label={`Interview score ${result.score} of 100`} />
                  <p className="mt-2 text-xs text-muted-foreground">
                    {result.answered} answers · average {result.avgWords} words. Scored on answer
                    depth, concrete examples and structure — no invented benchmarks.
                  </p>
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {result.tips.map((tip) => <li key={tip}>{tip}</li>)}
                  </ul>
                  {aiFeedback && (
                    <div className="mt-4 rounded-xl bg-primary/5 p-4 text-sm leading-relaxed text-foreground">
                      <p className="mb-1 font-bold">{lang === "sw" ? "Maoni ya mhojaji wa AI" : "AI interviewer feedback"}</p>
                      <p className="whitespace-pre-wrap">{aiFeedback}</p>
                    </div>
                  )}
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button onClick={reset} variant="outline" className="gap-1.5 rounded-xl"><RotateCcw className="h-4 w-4" /> {lang === "sw" ? "Jaribu tena" : "Practise again"}</Button>
                    <Button asChild className="rounded-xl bg-gradient-primary text-primary-foreground"><Link to="/jobs">{lang === "sw" ? "Tazama kazi" : "Browse jobs"}</Link></Button>
                    <Button asChild variant="outline" className="rounded-xl"><Link to="/academy">{lang === "sw" ? "Academy" : "Skills Academy"}</Link></Button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
      {!appMode && <Footer />}
    </div>
  );
};

export default MockInterview;
