import { useEffect, useState } from "react";
import { Download, Loader2, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  PaymentReceipt,
  downloadReceiptPdf,
  formatReceiptDate,
  maskPhone,
  receiptProductLabel,
} from "@/lib/receipt";

/** Payment receipt history (own M-Pesa payments, RLS own-read). */
const PaymentReceipts = ({ userId }: { userId: string }) => {
  const [receipts, setReceipts] = useState<PaymentReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await (supabase as any)
        .from("mpesa_payments")
        .select(
          "tier, amount_kes, mpesa_receipt, phone, email, account_reference, completed_at, created_at",
        )
        .eq("user_id", userId)
        .eq("status", "success")
        .order("created_at", { ascending: false })
        .limit(30);
      if (cancelled) return;
      if (!error && data) {
        setReceipts(
          data
            .filter((r: any) => r.mpesa_receipt)
            .map((r: any) => ({
              product: r.tier,
              amountKes: r.amount_kes,
              mpesaReceipt: r.mpesa_receipt,
              phone: r.phone,
              completedAt: r.completed_at || r.created_at,
              email: r.email,
              accountReference: r.account_reference,
            })),
        );
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const download = async (r: PaymentReceipt) => {
    setDownloading(r.mpesaReceipt);
    try {
      await downloadReceiptPdf(r);
    } catch {
      toast.error("Could not generate receipt PDF.");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8">
      <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-foreground">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-500/15">
          <ReceiptText className="h-4 w-4 text-green-700" />
        </span>
        Payment receipts
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Your M-Pesa payments for CV exports and subscriptions — download a
        branded PDF receipt anytime.
      </p>

      {loading ? (
        <p className="mt-5 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading receipts…
        </p>
      ) : receipts.length === 0 ? (
        <p className="mt-5 rounded-xl bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
          No M-Pesa payments yet. Receipts appear here after you pay for a CV
          export or subscription with M-Pesa.
        </p>
      ) : (
        <ul className="mt-5 space-y-3">
          {receipts.map((r) => (
            <li
              key={r.mpesaReceipt}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-muted/30 px-4 py-3.5"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">
                  {receiptProductLabel(r.product)}{" "}
                  <span className="text-green-700">
                    · KES {r.amountKes.toLocaleString()}
                  </span>
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  Receipt {r.mpesaReceipt} · {maskPhone(r.phone)} ·{" "}
                  {formatReceiptDate(r.completedAt)}
                </p>
              </div>
              <span className="rounded-full bg-green-500/15 px-2.5 py-1 text-[11px] font-bold text-green-700 ring-1 ring-green-500/30">
                PAID ✓
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => download(r)}
                disabled={downloading === r.mpesaReceipt}
                className="rounded-xl font-semibold"
              >
                {downloading === r.mpesaReceipt ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-1.5 h-4 w-4" />
                )}
                Receipt
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default PaymentReceipts;
