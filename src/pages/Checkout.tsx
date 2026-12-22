import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, BadgeCheck, CreditCard, Loader2, Lock, ReceiptText, ShieldCheck, Smartphone } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import MpesaPaymentDialog, { MpesaProduct } from "@/components/payment/MpesaPaymentDialog";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const PRODUCTS: Record<MpesaProduct, { amount: number; title: string; note: string; account: string; back: string; backLabel: string }> = {
  basic: { amount: 999, title: "M-Ploy Basic — 1 month", note: "Basic plan · one month · does not auto-renew", account: "M-PLOY BASIC", back: "/dashboard", backLabel: "Go to my dashboard" },
  premium: { amount: 1999, title: "M-Ploy Premium — 1 month", note: "Premium plan · one month · does not auto-renew", account: "M-PLOY PREM", back: "/dashboard", backLabel: "Go to my dashboard" },
  cv_export: { amount: 10, title: "CV Builder — up to 10 builds", note: "One-time KES 10 · up to 10 CV builds", account: "M-PLOY CV", back: "/cv-builder", backLabel: "Back to CV Builder" },
  cv_revamp: { amount: 5, title: "Revamped CV download", note: "Download your revamped CV · receipt included", account: "M-PLOY CV", back: "/cv-builder", backLabel: "Back to CV Builder" },
};

const Checkout = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshSubscription } = useAuth();
  const [paystackBusy, setPaystackBusy] = useState(false);
  const product = (params.get("product") || "premium") as MpesaProduct;
  const info = PRODUCTS[product] || PRODUCTS.premium;
  const returnTo = useMemo(() => {
    const r = params.get("return") || "";
    return r.startsWith("/") && !r.startsWith("//") ? r : info.back;
  }, [params, info.back]);

  const paystack = async () => {
    if (!user) { navigate("/auth"); return; }
    setPaystackBusy(true);
    try {
      const fn = product === "basic" || product === "premium" ? "paystack-create-subscription" : "paystack-create-cv-payment";
      const { data, error } = await supabase.functions.invoke(fn, { body: { tier: product, product } });
      if (error) throw error;
      if (data?.url) { window.location.href = data.url; return; }
      throw new Error("Paystack checkout could not be started");
    } catch (e: any) {
      toast.error(e.message || "Paystack checkout unavailable");
    } finally { setPaystackBusy(false); }
  };

  return (
    <div className="min-h-screen bg-background bg-mesh">
      <Navbar />
      <main className="container mx-auto max-w-5xl px-4 pb-20 pt-8">
        <Link to={returnTo} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-6 grid gap-8 lg:grid-cols-[1fr_420px]">
          <section>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Secure checkout</p>
            <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{info.title}</h1>
            <p className="mt-2 text-muted-foreground">{info.note}. M-Pesa STK Push is the default — card / international via Paystack is below if you need it.</p>

            <div className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-card">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground"><Smartphone className="h-5 w-5 text-green-600" /> How M-Pesa payment works <span className="rounded-full bg-green-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Recommended</span></h2>
              <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
                <li><strong className="text-foreground">1.</strong> Enter your Safaricom number and tap <strong className="text-foreground">Send STK Push</strong>.</li>
                <li><strong className="text-foreground">2.</strong> A prompt pops up on your phone: <span className="rounded-lg bg-green-500/10 px-2 py-1 font-semibold text-green-800 ring-1 ring-green-500/30">Pay KES {info.amount.toLocaleString()} to BRIAN OLELA</span></li>
                <li><strong className="text-foreground">3.</strong> That is the M-Ploy Till <strong className="text-foreground">6466361</strong> (registered name Brian Olela), account <strong className="text-foreground">{info.account}</strong>. Enter your M-Pesa PIN to confirm.</li>
                <li><strong className="text-foreground">4.</strong> Payment confirms automatically here — download your receipt, then continue to your {product === "basic" || product === "premium" ? "plan" : "CV"}.</li>
              </ol>
              <div className="mt-5 grid gap-3 sm:grid-cols-3 text-center text-xs text-muted-foreground">
                <div className="rounded-xl bg-muted/50 px-2 py-3"><ShieldCheck className="mx-auto mb-1 h-4 w-4 text-green-600" />PIN only on your phone</div>
                <div className="rounded-xl bg-muted/50 px-2 py-3"><ReceiptText className="mx-auto mb-1 h-4 w-4 text-primary" />Downloadable PDF receipt</div>
                <div className="rounded-xl bg-muted/50 px-2 py-3"><BadgeCheck className="mx-auto mb-1 h-4 w-4 text-secondary" />Activates automatically</div>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-dashed border-border bg-card/60 p-5">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-muted-foreground"><CreditCard className="h-4 w-4" /> Card / international (Paystack)</h2>
              <p className="mt-2 text-sm text-muted-foreground">Outside Kenya or prefer a card? Pay securely with Paystack{product === "basic" || product === "premium" ? " (auto-recurring, cancel anytime)" : ""}.</p>
              <Button onClick={paystack} disabled={paystackBusy} variant="outline" className="mt-3 h-10 w-full rounded-xl text-sm font-semibold sm:w-auto sm:px-6">
                {paystackBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Lock className="mr-2 h-4 w-4" />}
                Pay KES {info.amount.toLocaleString()} by card / international
              </Button>
            </div>
          </section>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            {!user ? (
              <div className="rounded-3xl border border-border bg-card p-8 text-center shadow-card">
                <Lock className="mx-auto h-8 w-8 text-primary" />
                <h2 className="mt-3 font-display text-xl font-bold">Sign in to pay</h2>
                <p className="mt-2 text-sm text-muted-foreground">Your payment and receipt are linked to your M-Ploy account.</p>
                <Button onClick={() => navigate("/auth")} className="mt-5 h-12 w-full rounded-xl bg-gradient-primary font-bold text-primary-foreground">Sign in</Button>
              </div>
            ) : (
              <MpesaPaymentDialog
                embedded open onOpenChange={() => undefined}
                product={PRODUCTS[product] ? product : "premium"}
                amountKes={info.amount} note={info.note}
                doneLabel={info.backLabel}
                onDone={() => navigate(returnTo)}
                onSuccess={async () => { await refreshSubscription(); }}
              />
            )}
          </aside>
        </motion.div>
      </main>
      <Footer />
    </div>
  );
};

export default Checkout;
