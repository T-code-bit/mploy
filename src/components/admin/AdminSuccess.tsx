import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trophy, BadgeCheck, Search, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/* eslint-disable @typescript-eslint/no-explicit-any */
const db = supabase as any;

/**
 * Admin moderation for the Success Wall + verified employer badge.
 * Stories publish only after approval here; the badge is admin-granted
 * only (enforced again by a database trigger).
 */
const AdminSuccess = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const stories = useQuery({
    queryKey: ["admin-success-stories"],
    queryFn: async () => {
      const { data, error } = await db.from("success_stories")
        .select("id,display_name,headline,story,county,status,created_at")
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

  const employers = useQuery({
    queryKey: ["admin-employer-profiles"],
    queryFn: async () => {
      const { data, error } = await db.from("profiles")
        .select("user_id,full_name,company_name,is_verified_employer,role")
        .order("full_name").limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  const moderate = async (id: string, status: "approved" | "rejected" | "pending") => {
    setBusyId(id);
    try {
      const { error } = await db.from("success_stories").update({ status }).eq("id", id);
      if (error) throw error;
      toast.success(status === "approved" ? "Story approved — it is now on the Success Wall." : `Story marked ${status}.`);
      queryClient.invalidateQueries({ queryKey: ["admin-success-stories"] });
      queryClient.invalidateQueries({ queryKey: ["success-stories"] });
      queryClient.invalidateQueries({ queryKey: ["success-stats"] });
    } catch (e: any) {
      toast.error(e.message || "Could not update the story.");
    } finally { setBusyId(null); }
  };

  const toggleBadge = async (row: any) => {
    setBusyId(row.user_id);
    try {
      const next = !row.is_verified_employer;
      const { error } = await db.from("profiles")
        .update({ is_verified_employer: next }).eq("user_id", row.user_id);
      if (error) throw error;
      toast.success(next ? `Verified badge granted to ${row.company_name || row.full_name}.` : "Verified badge removed.");
      queryClient.invalidateQueries({ queryKey: ["admin-employer-profiles"] });
      queryClient.invalidateQueries({ queryKey: ["verified-employers"] });
    } catch (e: any) {
      toast.error(e.message || "Could not update the badge.");
    } finally { setBusyId(null); }
  };

  const filteredEmployers = (employers.data ?? []).filter((r: any) =>
    !search || `${r.full_name} ${r.company_name ?? ""}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-8">
      <section aria-label="Success story moderation">
        <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-bold">
          <Trophy className="h-5 w-5 text-amber-500" /> Success Wall stories
        </h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Member stories publish only after your approval. Check the claim is real before approving.
        </p>
        {stories.isLoading ? (
          <div className="h-32 animate-pulse rounded-2xl bg-muted" />
        ) : (stories.data?.length ?? 0) === 0 ? (
          <p className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
            No stories submitted yet.
          </p>
        ) : (
          <div className="grid gap-3">
            {stories.data!.map((s: any) => (
              <article key={s.id} className="rounded-2xl border border-border bg-card p-5 shadow-card">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display font-bold">{s.headline}</h3>
                  <Badge variant={s.status === "approved" ? "default" : s.status === "rejected" ? "destructive" : "secondary"} className="rounded-lg">
                    {s.status}
                  </Badge>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.story}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {s.display_name}{s.county ? ` · ${s.county}` : ""} · {new Date(s.created_at).toLocaleDateString()}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {s.status !== "approved" && (
                    <Button size="sm" className="rounded-xl" disabled={busyId === s.id} onClick={() => void moderate(s.id, "approved")}>
                      {busyId === s.id ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null} Approve & publish
                    </Button>
                  )}
                  {s.status !== "rejected" && (
                    <Button size="sm" variant="outline" className="rounded-xl border-destructive/40 text-destructive" disabled={busyId === s.id} onClick={() => void moderate(s.id, "rejected")}>
                      Reject
                    </Button>
                  )}
                  {s.status === "approved" && (
                    <Button size="sm" variant="outline" className="rounded-xl" disabled={busyId === s.id} onClick={() => void moderate(s.id, "pending")}>
                      Unpublish
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Verified employer badge">
        <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-bold">
          <BadgeCheck className="h-5 w-5 text-primary" /> Verified employer badge
        </h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Grant the badge only after checking the company. Employers cannot verify themselves —
          the database rejects it. Verified listings also appear in the spotlight automatically.
        </p>
        <div className="relative mb-4 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search members / companies…" className="h-11 rounded-xl pl-9" aria-label="Search members" />
        </div>
        {employers.isLoading ? (
          <div className="h-32 animate-pulse rounded-2xl bg-muted" />
        ) : (
          <div className="grid gap-2.5">
            {filteredEmployers.slice(0, 30).map((r: any) => (
              <div key={r.user_id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-card">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{r.company_name || r.full_name || "Unnamed member"}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.full_name}{r.company_name ? ` · ${r.company_name}` : ""} · {r.role}
                    {r.is_verified_employer ? " · ✓ verified" : ""}
                  </p>
                </div>
                <Button size="sm" variant={r.is_verified_employer ? "outline" : "default"} className="rounded-xl"
                  disabled={busyId === r.user_id} onClick={() => void toggleBadge(r)}>
                  {busyId === r.user_id ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <BadgeCheck className="mr-1.5 h-3.5 w-3.5" />}
                  {r.is_verified_employer ? "Remove badge" : "Grant verified badge"}
                </Button>
              </div>
            ))}
            {filteredEmployers.length === 0 && (
              <p className="text-sm text-muted-foreground">No members match that search.</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminSuccess;
