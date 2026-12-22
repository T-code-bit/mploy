import { useState } from "react";
import { KeyRound, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

interface ParentRow {
  parent_id: string; email: string; full_name: string | null;
  has_pin: boolean; pin_reset_required: boolean; kid_count: number;
}

/**
 * Admin-assisted Kids PIN reset. No master code: resetting only
 * invalidates the old PIN and forces the parent to set a new one on
 * next Parent Hub entry. Server checks admin role; every reset is
 * audit-logged in kids_pin_reset_audit.
 */
const KidsPinReset = () => {
  const [query, setQuery] = useState("");
  const [reason, setReason] = useState("");
  const [rows, setRows] = useState<ParentRow[] | null>(null);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    if (query.trim().length < 3) { toast.error("Type at least 3 characters of the parent's email or name."); return; }
    setBusy(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any).rpc("admin_find_kids_parents", { p_query: query.trim() });
    setBusy(false);
    if (error) { toast.error(error.message ?? "Search failed"); return; }
    setRows((data ?? []) as ParentRow[]);
  };

  const reset = async (row: ParentRow) => {
    if (!window.confirm(
      `Reset the Kids parent PIN for ${row.email}?\n\nTheir old PIN stops working immediately. ` +
      `Next time they open the Parent Hub they must set a new PIN. You will not see or choose it. This is audit-logged.`,
    )) return;
    setBusy(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).rpc("admin_reset_kids_pin", {
      p_parent_id: row.parent_id, p_reason: reason.trim() || null,
    });
    setBusy(false);
    if (error) { toast.error(error.message ?? "Reset failed"); return; }
    toast.success(`PIN reset for ${row.email} — they will set a new PIN on next Parent Hub entry.`);
    setRows((prev) => prev?.map((r) => r.parent_id === row.parent_id ? { ...r, has_pin: true, pin_reset_required: true } : r) ?? prev);
  };

  return (
    <Card className="p-5 space-y-4">
      <div>
        <h2 className="font-display font-semibold flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" /> Kids PIN reset (admin-assisted)</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mt-1">
          For a parent who forgot their Kids PIN. There is no master code: resetting invalidates
          the old PIN and forces the parent to set a new one on next Parent Hub entry. Verify the
          parent&apos;s identity first (e.g. they contact you from their account email). Every reset is audit-logged.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <input value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void search(); }}
          placeholder="Parent email or name…" aria-label="Search parent account"
          className="flex-1 rounded-xl border border-border px-4 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary" />
        <input value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="Reason (audit log, optional)" aria-label="Reset reason"
          className="flex-1 rounded-xl border border-border px-4 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary" />
        <Button disabled={busy} onClick={() => void search()}><Search className="h-4 w-4 mr-1.5" /> Find parent</Button>
      </div>
      {rows !== null && (rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No parent accounts match that search.</p>
      ) : (
        <div className="divide-y divide-border border border-border rounded-2xl overflow-hidden">
          {rows.map((r) => (
            <div key={r.parent_id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3.5">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-foreground truncate">{r.full_name ?? "—"} · {r.email}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {r.kid_count} learner profile{Number(r.kid_count) === 1 ? "" : "s"} ·{" "}
                  {r.pin_reset_required ? "PIN reset pending — parent must set a new PIN"
                    : r.has_pin ? "Parent PIN set" : "No parent PIN set yet"}
                </p>
              </div>
              <Button variant="outline" size="sm" disabled={busy || r.pin_reset_required} onClick={() => void reset(r)}>
                {r.pin_reset_required ? "Reset pending" : "Reset Kids PIN"}
              </Button>
            </div>
          ))}
        </div>
      ))}
    </Card>
  );
};

export default KidsPinReset;
