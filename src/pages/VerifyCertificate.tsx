import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { BadgeCheck, ShieldX } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import usePageTitle from "@/hooks/usePageTitle";

interface Result { valid: boolean; recipient_name: string; course_title: string; issued_at: string; code: string }

const VerifyCertificate = () => {
  const { code } = useParams();
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  usePageTitle("Verify Certificate", { description: "Verify an M-Ploy Skills Academy certificate by its certificate number.", path: `/verify/${code ?? ""}` });

  useEffect(() => {
    if (!code) { setLoading(false); return; }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase as any).rpc("verify_certificate", { _code: code })
      .then(({ data }: { data: Result[] | null }) => { setResult(data?.[0] ?? null); setLoading(false); });
  }, [code]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="mx-auto max-w-xl px-4 pt-10 pb-16 text-center">
        {loading ? <p className="text-muted-foreground">Checking certificate {code}…</p>
        : result?.valid ? (
          <>
            <BadgeCheck className="mx-auto h-16 w-16 text-teal-600" />
            <h1 className="mt-4 text-3xl font-bold">Valid certificate</h1>
            <p className="mt-4 text-lg"><strong>{result.recipient_name}</strong> completed</p>
            <p className="font-semibold text-teal-700">{result.course_title}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Certificate No. {result.code} • Issued {new Date(result.issued_at).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" })}
              <br />Approved by Cavin Apodo, Founder &amp; CEO, M-Ploy.
            </p>
          </>
        ) : (
          <>
            <ShieldX className="mx-auto h-16 w-16 text-destructive" />
            <h1 className="mt-4 text-3xl font-bold">Certificate not found</h1>
            <p className="mt-3 text-muted-foreground">No valid M-Ploy Academy certificate matches “{code}”. Check the number on the certificate and try again.</p>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};
export default VerifyCertificate;
