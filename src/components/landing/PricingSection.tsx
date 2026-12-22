import { Button } from "@/components/ui/button";
import { Check, Zap, Crown, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { SUBSCRIPTION_TIERS, SubscriptionTier } from "@/lib/subscription";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MPESA_TIER_AMOUNTS_KES,
  MpesaTier,
  isValidKenyanPhone,
  normalizeKenyanPhone,
} from "@/lib/mpesa";

const tierOrder: SubscriptionTier[] = ["free", "basic", "premium"];

const PricingSection = () => {
  const { user, subscriptionTier, refreshSubscription } = useAuth();
  const navigate = useNavigate();
  const [loadingTier, setLoadingTier] = useState<string | null>(null);

  const handleSubscribe = async (tier: SubscriptionTier) => {
    if (!user) {
      navigate("/auth");
      return;
    }
    if (tier === "free") return;

    setLoadingTier(tier);
    try {
      const { data, error } = await supabase.functions.invoke("paystack-create-subscription", {
        body: { tier },
      });
      if (error) throw error;
      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to start checkout");
    } finally {
      setLoadingTier(null);
    }
  };


  const [mpesaTier, setMpesaTier] = useState<MpesaTier | null>(null);
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [mpesaState, setMpesaState] = useState<
    "idle" | "sending" | "waiting" | "pending_setup" | "success" | "failed"
  >("idle");
  const [mpesaMessage, setMpesaMessage] = useState("");
  const pollRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (pollRef.current) window.clearInterval(pollRef.current);
  }, []);

  const openMpesa = (tier: SubscriptionTier) => {
    if (!user) {
      navigate("/auth");
      return;
    }
    if (tier === "free") return;
    setMpesaTier(tier);
    setMpesaState("idle");
    setMpesaMessage("");
  };

  const pollMpesa = (checkoutRequestId: string) => {
    let attempts = 0;
    if (pollRef.current) window.clearInterval(pollRef.current);
    pollRef.current = window.setInterval(async () => {
      attempts += 1;
      try {
        const { data, error } = await supabase.functions.invoke("mpesa-stk-query", {
          body: { checkoutRequestId },
        });
        if (error) throw error;
        if (data?.status === "success") {
          if (pollRef.current) window.clearInterval(pollRef.current);
          setMpesaState("success");
          setMpesaMessage(
            `Payment confirmed${data.receipt ? ` (receipt ${data.receipt})` : ""}. Your plan is now active.`,
          );
          await refreshSubscription();
          toast.success("M-Pesa payment confirmed — plan activated");
          return;
        }
        if (["failed", "cancelled", "timeout"].includes(data?.status)) {
          if (pollRef.current) window.clearInterval(pollRef.current);
          setMpesaState("failed");
          setMpesaMessage(
            data?.status === "cancelled"
              ? "Payment cancelled on your phone. No money was taken."
              : "Payment was not completed. No money was taken — try again.",
          );
          return;
        }
      } catch {
        // Keep polling; a failed status check is not a failed payment.
      }
      if (attempts >= 24) {
        if (pollRef.current) window.clearInterval(pollRef.current);
        setMpesaState("failed");
        setMpesaMessage(
          "Still waiting for M-Pesa confirmation. If you entered your PIN, your plan will activate automatically once Safaricom confirms — check back in a few minutes.",
        );
      }
    }, 5000);
  };

  const handleMpesaPay = async () => {
    if (!mpesaTier) return;
    if (!isValidKenyanPhone(mpesaPhone)) {
      toast.error("Enter a valid Safaricom number, e.g. 0712 345 678");
      return;
    }
    setMpesaState("sending");
    setMpesaMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("mpesa-stk-push", {
        body: { tier: mpesaTier, phone: normalizeKenyanPhone(mpesaPhone) },
      });
      if (error) throw error;
      if (data?.configured === false || data?.status === "pending_setup") {
        setMpesaState("pending_setup");
        setMpesaMessage(
          data?.message ||
            "M-Pesa STK Push is being set up. Please use Paystack checkout for now — M-Pesa is available there too.",
        );
        return;
      }
      if (data?.checkoutRequestId) {
        setMpesaState("waiting");
        setMpesaMessage(
          data.message || "Check your phone and enter your M-Pesa PIN to complete payment.",
        );
        pollMpesa(data.checkoutRequestId);
        return;
      }
      throw new Error(data?.error || "M-Pesa checkout unavailable");
    } catch (err: any) {
      setMpesaState("failed");
      setMpesaMessage(err.message || "M-Pesa checkout is unavailable right now.");
    }
  };

  const getButtonLabel = (tier: SubscriptionTier) => {
    if (tier === subscriptionTier) return "Current Plan";
    if (tier === "free") return "Free Forever";
    const currentIdx = tierOrder.indexOf(subscriptionTier);
    const targetIdx = tierOrder.indexOf(tier);
    return targetIdx > currentIdx ? "Upgrade" : "Downgrade";
  };

  return (
    <section id="pricing" className="py-28 bg-muted/40 bg-mesh relative">
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center max-w-2xl mx-auto mb-16"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/10 mb-5">
            <Zap className="h-3.5 w-3.5 text-secondary" />
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Pricing</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-5 tracking-tight">
            Plans That Fit <span className="text-gradient-accent">Your Journey</span>
          </h2>
          <p className="text-muted-foreground text-lg">Secure billing in KES via Paystack (auto-recurring) or M-Pesa STK Push (one month at a time) — cancel anytime.</p>
          <p className="mt-2 text-sm text-muted-foreground">CV export costs <strong className="text-foreground">KES 10 per CV on every plan, including Premium</strong> — subscriptions do not include CV exports. The purchase completes after export, verified securely via Paystack.</p>
          <p className="mt-1 text-xs text-muted-foreground">Features marked &ldquo;coming soon&rdquo; are not included in today&apos;s price.</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
            <span className="font-semibold">We accept:</span>
            {[
              "Visa", "Mastercard", "Amex", "Verve",
              "M-Pesa", "Airtel Money", "Paybill", "Till",
              "Bank Transfer", "USSD", "Apple Pay", "QR",
            ].map((m) => (
              <span key={m} className="px-2.5 py-1 rounded-full bg-muted border border-border font-medium">
                {m}
              </span>
            ))}
          </div>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {tierOrder.map((tierKey, i) => {
            const plan = SUBSCRIPTION_TIERS[tierKey];
            const isHighlighted = tierKey === "premium";
            const isCurrent = tierKey === subscriptionTier;

            return (
              <motion.div
                key={tierKey}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.12, duration: 0.5 }}
                className={`relative rounded-2xl p-8 border transition-all duration-300 ${
                  isHighlighted
                    ? "bg-hero text-primary-foreground border-transparent shadow-xl scale-[1.03]"
                    : "bg-card text-card-foreground border-border shadow-card hover:shadow-lg hover:-translate-y-1"
                } ${isCurrent ? "ring-2 ring-primary" : ""}`}
              >
                {isHighlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="px-4 py-1 rounded-full bg-gradient-accent text-secondary-foreground text-xs font-bold shadow-glow-accent">
                      Most Popular
                    </span>
                  </div>
                )}
                {isCurrent && (
                  <div className="absolute -top-3 right-4">
                    <span className="px-3 py-1 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center gap-1">
                      <Crown className="h-3 w-3" /> Your Plan
                    </span>
                  </div>
                )}
                <h3 className="font-display text-lg font-semibold">{plan.name}</h3>
                <div className="mt-5 mb-2">
                  <span className="font-display text-4xl font-bold tracking-tight">{plan.price}</span>
                  <span className={`text-sm ml-1 ${isHighlighted ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                    {plan.period}
                  </span>
                </div>
                <p className={`text-sm mb-8 ${isHighlighted ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                  {plan.description}
                </p>
                <ul className="space-y-3 mb-8">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <div className={`rounded-full p-0.5 mt-0.5 ${isHighlighted ? "bg-secondary/20" : "bg-primary/10"}`}>
                        <Check className={`h-3 w-3 ${isHighlighted ? "text-secondary" : "text-primary"}`} />
                      </div>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  disabled={isCurrent || loadingTier === tierKey}
                  onClick={() => handleSubscribe(tierKey)}
                  className={`w-full rounded-xl h-11 font-semibold ${
                    isCurrent
                      ? "bg-muted text-muted-foreground cursor-default"
                      : isHighlighted
                        ? "bg-gradient-accent text-secondary-foreground shadow-glow-accent hover:shadow-glow-accent"
                        : "bg-gradient-primary text-primary-foreground"
                  }`}
                >
                  {loadingTier === tierKey ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    getButtonLabel(tierKey)
                  )}
                </Button>
                {tierKey !== "free" && !isCurrent && (
                  <Button
                    variant="outline"
                    onClick={() => openMpesa(tierKey)}
                    className={`w-full rounded-xl h-11 font-semibold mt-2 ${
                      isHighlighted
                        ? "bg-transparent border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10"
                        : "border-green-600/50 text-green-700 hover:bg-green-50"
                    }`}
                  >
                    Pay with M-Pesa
                  </Button>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      <Dialog
        open={mpesaTier !== null}
        onOpenChange={(open) => {
          if (!open) {
            if (pollRef.current) window.clearInterval(pollRef.current);
            setMpesaTier(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Pay with M-Pesa{mpesaTier ? ` — ${SUBSCRIPTION_TIERS[mpesaTier].name}` : ""}
            </DialogTitle>
            <DialogDescription>
              {mpesaTier
                ? `KES ${MPESA_TIER_AMOUNTS_KES[mpesaTier].toLocaleString()} for one month via Lipa na M-Pesa. We send an STK prompt to your phone; enter your PIN to pay. This does not auto-renew — renew each month, or use Paystack for auto-recurring billing.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="mpesa-phone">Safaricom phone number</Label>
              <Input
                id="mpesa-phone"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0712 345 678"
                value={mpesaPhone}
                onChange={(e) => setMpesaPhone(e.target.value)}
                disabled={mpesaState === "sending" || mpesaState === "waiting"}
              />
            </div>
            {mpesaMessage && (
              <p
                className={`text-sm rounded-lg px-3 py-2 ${
                  mpesaState === "success"
                    ? "bg-green-50 text-green-800"
                    : mpesaState === "waiting" || mpesaState === "sending"
                      ? "bg-muted text-foreground"
                      : "bg-amber-50 text-amber-900"
                }`}
                role="status"
              >
                {mpesaMessage}
              </p>
            )}
            <Button
              onClick={handleMpesaPay}
              disabled={
                mpesaState === "sending" ||
                mpesaState === "waiting" ||
                mpesaState === "success"
              }
              className="w-full rounded-xl h-11 font-semibold bg-green-600 hover:bg-green-700 text-white"
            >
              {mpesaState === "sending" || mpesaState === "waiting" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mpesaTier ? (
                `Send STK Push — KES ${MPESA_TIER_AMOUNTS_KES[mpesaTier].toLocaleString()}`
              ) : (
                "Send STK Push"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default PricingSection;
