import { useEffect, useState } from "react";
import { Award, Download, Lock, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { TOTAL_LESSONS } from "@/lib/academy";
import { downloadCertificate, verifyUrl } from "@/lib/certificate";

interface Cert { code: string; recipient_name: string; course_title: string; issued_at: string }

const CertificateCard = ({ completedCount }: { completedCount: number }) => {
  const { user, subscriptionTier } = useAuth();
  const [cert, setCert] = useState<Cert | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isPremium = subscriptionTier === "premium";
  const allDone = completedCount >= TOTAL_LESSONS;
  const eligible = Boolean(user) && isPremium && allDone;

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase as any).from("academy_certificates")
      .select("code,recipient_name,course_title,issued_at")
      .eq("user_id", user.id).is("revoked_at", null).maybeSingle()
      .then(({ data }: { data: Cert | null }) => setCert(data));
  }, [user]);

  const claim = async () => {
    setBusy(true); setError("");
    // Sync local completion server-side first, then server verifies Premium + 36/36.
    try {
      const raw = localStorage.getItem("mploy-academy-completed");
      const keys: string[] = raw ? JSON.parse(raw) : [];
      if (user && keys.length) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (supabase as any).from("academy_progress")
          .upsert(keys.map((lesson_key) => ({ user_id: user.id, lesson_key })));
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error: rpcError } = await (supabase as any).rpc("issue_academy_certificate");
      if (rpcError) throw rpcError;
      setCert(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not issue your certificate yet. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <section className="rounded-2xl border border-amber-300/60 bg-gradient-to-br from-amber-50 to-teal-50 p-6 dark:from-amber-950/30 dark:to-teal-950/30">
      <div className="flex items-start gap-4">
        <div className="rounded-full bg-amber-400/20 p-3"><Award className="h-7 w-7 text-amber-600" /></div>
        <div className="flex-1">
          <h2 className="text-xl font-bold">M-Ploy Academy Certificate</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Premium learners who complete all {TOTAL_LESSONS} lessons earn a downloadable,
            verifiable certificate signed by Cavin Apodo, Founder &amp; CEO of M-Ploy —
            with a unique certificate number employers can check online. Bring it to interviews.
            Think of it as a door-opener: proof you finished what you started, evidence of
            job-ready skills, and a reason for an employer to take a closer look. It does not
            guarantee a job — your skills, CV and interview do that — but it helps you stand out.
          </p>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-teal-600 transition-all" style={{ width: `${Math.min(100, (completedCount / TOTAL_LESSONS) * 100)}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{Math.min(completedCount, TOTAL_LESSONS)}/{TOTAL_LESSONS} lessons complete{isPremium ? " • Premium active" : " • Premium plan required"}</p>
          <p className="mt-2 text-sm font-medium text-teal-800 dark:text-teal-200">
            {completedCount >= TOTAL_LESSONS
              ? "🎉 You did it — every lesson complete! Claim your certificate and share your achievement."
              : completedCount >= TOTAL_LESSONS * 0.9
                ? "🔥 90% there — the finish line is in sight. A few more lessons and the certificate is yours."
                : completedCount >= TOTAL_LESSONS * 0.75
                  ? "💪 75% done — you are ahead of most learners. Keep going, your certificate is close."
                  : completedCount >= TOTAL_LESSONS * 0.5
                    ? "🚀 Halfway there! Every lesson brings your certificate — and new opportunities — closer."
                    : completedCount >= TOTAL_LESSONS * 0.25
                      ? "🌱 25% complete — great start. Consistency is how certificates (and careers) are earned."
                      : "🎯 Your goal: finish all 36 lessons on Premium and earn a certificate employers can verify. Start with one lesson today."}
          </p>
          {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {cert ? (
              <>
                <Button onClick={() => downloadCertificate({ recipientName: cert.recipient_name, courseTitle: cert.course_title, code: cert.code, issuedAt: cert.issued_at })}>
                  <Download className="mr-2 h-4 w-4" /> Download certificate ({cert.code})
                </Button>
                <Button variant="outline" asChild>
                  <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(verifyUrl(cert.code))}`} target="_blank" rel="noreferrer">
                    <Share2 className="mr-2 h-4 w-4" /> Share on LinkedIn
                  </a>
                </Button>
              </>
            ) : eligible ? (
              <Button onClick={claim} disabled={busy}>{busy ? "Issuing…" : "Claim my certificate"}</Button>
            ) : (
              <Button disabled><Lock className="mr-2 h-4 w-4" />
                {!user ? "Sign in, go Premium & finish all lessons" : !isPremium ? "Upgrade to Premium to unlock" : `Finish ${TOTAL_LESSONS - completedCount} more lesson${TOTAL_LESSONS - completedCount === 1 ? "" : "s"}`}
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
export default CertificateCard;
