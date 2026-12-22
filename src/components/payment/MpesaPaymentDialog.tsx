import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  Phone,
  ShieldCheck,
  Smartphone,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  formatKenyanPhone,
  isValidKenyanPhone,
  normalizeKenyanPhone,
} from "@/lib/mpesa";
import {
  PaymentReceipt,
  downloadReceiptPdf,
  maskPhone,
  receiptProductLabel,
  receiptRows,
} from "@/lib/receipt";

export type MpesaProduct = "basic" | "premium" | "cv_export" | "cv_revamp";

type State =
  | "idle"
  | "sending"
  | "waiting"
  | "pending_setup"
  | "success"
  | "failed";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: MpesaProduct;
  amountKes: number;
  /** e.g. "one month · does not auto-renew" */
  note?: string;
  onSuccess?: (receipt: PaymentReceipt) => void;
  /** Render inline (dedicated /checkout page) instead of a dialog. */
  embedded?: boolean;
  doneLabel?: string;
  onDone?: () => void;
}

/**
 * Premium M-Pesa STK Push checkout: branded hero, amount, step guide,
 * live waiting state, and a success screen with a downloadable receipt.
 * Used for subscriptions (Basic/Premium) and the KES 10 CV export.
 */
const MpesaPaymentDialog = ({
  open,
  onOpenChange,
  product,
  amountKes,
  note,
  onSuccess,
  embedded = false,
  doneLabel = "Done",
  onDone,
}: Props) => {
  const [phone, setPhone] = useState("");
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);
  const [downloading, setDownloading] = useState(false);
  const pollRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollRef.current) window.clearInterval(pollRef.current);
    pollRef.current = null;
  };

  useEffect(() => stopPolling, []);

  useEffect(() => {
    if (open || embedded) {
      setState("idle");
      setMessage("");
      setReceipt(null);
    } else {
      stopPolling();
    }
  }, [open, embedded]);

  const busy = state === "sending" || state === "waiting";

  const poll = (checkoutRequestId: string, payerPhone: string) => {
    let attempts = 0;
    stopPolling();
    pollRef.current = window.setInterval(async () => {
      attempts += 1;
      try {
        const { data, error } = await supabase.functions.invoke(
          "mpesa-stk-query",
          { body: { checkoutRequestId } },
        );
        if (error) throw error;
        if (data?.status === "success") {
          stopPolling();
          const r: PaymentReceipt = {
            product,
            amountKes: data.amountKes ?? amountKes,
            mpesaReceipt: data.receipt ?? "",
            phone: data.phone ?? payerPhone,
            completedAt: data.completedAt ?? new Date().toISOString(),
            email: data.email ?? null,
            accountReference: data.accountReference ?? null,
          };
          setReceipt(r);
          setState("success");
          setMessage("Payment confirmed — thank you!");
          toast.success("M-Pesa payment confirmed");
          onSuccess?.(r);
          return;
        }
        if (["failed", "cancelled", "timeout"].includes(data?.status)) {
          stopPolling();
          setState("failed");
          setMessage(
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
        stopPolling();
        setState("failed");
        setMessage(
          "Still waiting for M-Pesa confirmation. If you entered your PIN, it will confirm automatically — check Profile → Payment receipts in a few minutes. Do not pay again yet.",
        );
      }
    }, 5000);
  };

  const pay = async () => {
    if (!isValidKenyanPhone(phone)) {
      toast.error("Enter a valid Safaricom number, e.g. 0712 345 678");
      return;
    }
    const normalized = normalizeKenyanPhone(phone)!;
    setState("sending");
    setMessage("");
    try {
      const { data, error } = await supabase.functions.invoke(
        "mpesa-stk-push",
        { body: { tier: product, phone: normalized } },
      );
      if (error) throw error;
      if (data?.configured === false || data?.status === "pending_setup") {
        setState("pending_setup");
        setMessage(
          data?.message ||
            "M-Pesa STK Push is unavailable right now. Please try again in a few minutes, or use the card / international option on this page.",
        );
        return;
      }
      if (data?.checkoutRequestId) {
        setState("waiting");
        setMessage(
          data.message ||
            "Check your phone and enter your M-Pesa PIN to complete payment.",
        );
        poll(data.checkoutRequestId, normalized);
        return;
      }
      throw new Error(data?.error || "M-Pesa checkout unavailable");
    } catch (err: any) {
      setState("failed");
      setMessage(err.message || "M-Pesa checkout is unavailable right now.");
    }
  };

  const download = async () => {
    if (!receipt) return;
    setDownloading(true);
    try {
      await downloadReceiptPdf(receipt);
    } catch {
      toast.error("Could not generate receipt — find it in Profile → Payment receipts.");
    } finally {
      setDownloading(false);
    }
  };

  const content = (
    <>

        {/* Premium hero */}
        <div className="relative bg-hero px-6 pt-7 pb-6 text-primary-foreground">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-secondary/30 blur-2xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -left-8 bottom-0 h-24 w-24 rounded-full bg-primary/40 blur-2xl"
          />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-secondary">
                Lipa na M-Pesa
              </p>
              {embedded ? (
                <>
                  <h2 className="font-display mt-1 text-xl font-bold">{receiptProductLabel(product)}</h2>
                  <p className="mt-1 text-sm text-primary-foreground/70">{note || "Secure STK Push · enter PIN on your phone"}</p>
                </>
              ) : (
                <>
                  <DialogTitle className="font-display mt-1 text-xl font-bold">{receiptProductLabel(product)}</DialogTitle>
                  <DialogDescription className="mt-1 text-sm text-primary-foreground/70">{note || "Secure STK Push · enter PIN on your phone"}</DialogDescription>
                </>
              )}
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
              <Smartphone className="h-6 w-6 text-secondary" />
            </div>
          </div>
          <div className="relative mt-5 flex items-end gap-2">
            <span className="text-sm font-semibold text-primary-foreground/70">
              KES
            </span>
            <span className="font-display text-5xl font-extrabold leading-none tracking-tight">
              {amountKes.toLocaleString()}
            </span>
            <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-green-500/20 px-2.5 py-1 text-[11px] font-bold text-green-300 ring-1 ring-green-400/40">
              <ShieldCheck className="h-3 w-3" /> M-Pesa Till
            </span>
          </div>
        </div>
        <div aria-hidden className="h-1 bg-gradient-accent" />

        <div className="px-6 py-5">
          <AnimatePresence mode="wait">
            {state === "success" && receipt ? (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <div className="text-center">
                  <motion.div
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 18 }}
                    className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-500/15 ring-2 ring-green-500/40"
                  >
                    <CheckCircle2 className="h-9 w-9 text-green-600" />
                  </motion.div>
                  <h3 className="font-display mt-3 text-lg font-bold text-foreground">
                    Payment confirmed
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    KES {receipt.amountKes.toLocaleString()} ·{" "}
                    {receiptProductLabel(receipt.product)}
                  </p>
                </div>

                <div className="rounded-2xl border border-dashed border-border bg-muted/40 px-4 py-3">
                  {receiptRows(receipt).map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between gap-4 py-1.5 text-sm"
                    >
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-semibold text-foreground">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>

                <Button
                  onClick={download}
                  disabled={downloading}
                  className="h-12 w-full rounded-xl bg-gradient-primary font-semibold text-primary-foreground"
                >
                  {downloading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="mr-2 h-4 w-4" />
                  )}
                  Download receipt (PDF)
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => (onDone ? onDone() : onOpenChange(false))}
                  className="h-11 w-full rounded-xl font-semibold"
                >
                  {doneLabel}
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  Receipt also saved in Profile → Payment receipts.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="pay"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="space-y-4"
              >
                {/* Steps */}
                <ol className="grid grid-cols-3 gap-2 text-center text-[11px] font-medium text-muted-foreground">
                  {[
                    ["1", "Enter number"],
                    ["2", "STK prompt pops"],
                    ["3", "Enter PIN"],
                  ].map(([n, label], i) => (
                    <li
                      key={n}
                      className={`rounded-xl px-2 py-2.5 ring-1 ${
                        (state === "waiting" && i >= 1) ||
                        (state === "sending" && i === 0)
                          ? "bg-green-500/10 text-green-700 ring-green-500/40"
                          : "bg-muted/50 ring-border"
                      }`}
                    >
                      <span className="font-display block text-sm font-bold">
                        {n}
                      </span>
                      {label}
                    </li>
                  ))}
                </ol>

                <div className="space-y-1.5">
                  <Label htmlFor="mpesa-phone" className="font-semibold">
                    Safaricom phone number
                  </Label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="mpesa-phone"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="0712 345 678"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      disabled={busy}
                      className="h-12 rounded-xl pl-10 text-base font-medium tracking-wide"
                    />
                  </div>
                  {isValidKenyanPhone(phone) && (
                    <p className="text-xs text-muted-foreground">
                      Prompt will go to{" "}
                      <strong className="text-foreground">
                        {formatKenyanPhone(phone)}
                      </strong>{" "}
                      ({maskPhone(phone)} on receipt)
                    </p>
                  )}
                </div>

                {message && (
                  <div
                    role="status"
                    className={`flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm ${
                      state === "waiting" || state === "sending"
                        ? "bg-green-500/10 text-green-800 ring-1 ring-green-500/30"
                        : "bg-amber-50 text-amber-900 ring-1 ring-amber-200"
                    }`}
                  >
                    {state === "waiting" || state === "sending" ? (
                      <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <span>{message}</span>
                  </div>
                )}

                <Button
                  onClick={pay}
                  disabled={busy}
                  className="h-12 w-full rounded-xl bg-green-600 text-base font-bold text-white shadow-lg shadow-green-600/25 hover:bg-green-700"
                >
                  {busy ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      {state === "sending"
                        ? "Sending prompt…"
                        : "Waiting for PIN…"}
                    </>
                  ) : (
                    `Send STK Push — KES ${amountKes.toLocaleString()}`
                  )}
                </Button>

                <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                  <Lock className="h-3 w-3" />
                  PIN is entered only on your phone — M-Ploy never sees it.
                  Downloadable receipt after payment.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
    </>
  );
  if (embedded) {
    return <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">{content}</div>;
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-md rounded-3xl border-0 shadow-2xl">
        {content}
      </DialogContent>
    </Dialog>
  );
};

export default MpesaPaymentDialog;
