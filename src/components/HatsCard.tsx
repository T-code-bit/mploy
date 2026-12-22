import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Briefcase, GraduationCap, KeyRound, Shield, Store } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { hatHome, hatLabel, switchableHats, type Hat } from "@/lib/hats";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const ICONS: Record<Hat, typeof Briefcase> = {
  job_seeker: GraduationCap, employer: Briefcase, seller: Store, admin: Shield,
};

/** "My roles" — one login, multiple hats. Activate employer with the
 * M-Ploy access code, seller by opening a storefront. Same email always. */
export const HatsCard = () => {
  const { hats, activeHat, setActiveHat, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = switchableHats(hats);

  const activateJobSeeker = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("account-auth", {
        body: { action: "activate_job_seeker" },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message || "Activation failed");
      toast.success("Job Seeker role added to this same account. Welcome!");
      await refreshProfile();
      setActiveHat("job_seeker");
      navigate("/dashboard");
    } catch (e: any) {
      toast.error(e?.message || "Activation failed");
    } finally { setBusy(false); }
  };

  const activateEmployer = async () => {
    if (!code.trim()) { toast.error("Enter the M-Ploy employer access code"); return; }
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("account-auth", {
        body: { action: "activate_employer", employerCode: code.trim() },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message || "Activation failed");
      toast.success("Employer hat added to this same account. Welcome!");
      setCode("");
      await refreshProfile();
      setActiveHat("employer");
      navigate("/employer");
    } catch (e: any) {
      toast.error(e?.message || "Activation failed");
    } finally { setBusy(false); }
  };

  return (
    <section aria-label="My roles" className="bg-card border border-border rounded-2xl p-5 space-y-4">
      <div>
        <h2 className="font-display font-bold text-foreground">My roles</h2>
        <p className="text-sm text-muted-foreground">
          One login, multiple roles. You never need a second account or a different
          email to be a job seeker, an employer and a seller.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {mine.map((hat) => {
          const Icon = ICONS[hat];
          return (
            <Button key={hat} type="button" variant={activeHat === hat ? "default" : "outline"}
              className="rounded-xl gap-2"
              onClick={() => { setActiveHat(hat); navigate(hatHome(hat)); }}>
              <Icon className="h-4 w-4" /> {hatLabel(hat)}{activeHat === hat ? " · Active" : ""}
            </Button>
          );
        })}
      </div>
      {!hats.jobSeeker && !hats.admin && (
        <div className="space-y-2 border-t border-border pt-4">
          <Label className="flex items-center gap-1.5">
            <GraduationCap className="h-3.5 w-3.5" /> Become a Job Seeker
          </Label>
          <p className="text-xs text-muted-foreground">
            Add the job-seeker role to this same account — free, no code needed.
            Your seller storefront and listings stay exactly as they are.
          </p>
          <Button type="button" className="rounded-xl h-11 gap-2" disabled={busy} onClick={activateJobSeeker}>
            <GraduationCap className="h-4 w-4" /> {busy ? "Activating..." : "Become a Job Seeker"}
          </Button>
        </div>
      )}
      {!hats.employer && !hats.admin && (
        <div className="space-y-2 border-t border-border pt-4">
          <Label htmlFor="activate-employer-code" className="flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5" /> Become an Employer
          </Label>
          <p className="text-xs text-muted-foreground">
            Already signed in with this email — just add the employer role with your
            M-Ploy employer access code. Your job-seeker account stays as it is.
          </p>
          <div className="flex gap-2">
            <Input id="activate-employer-code" type="password" autoComplete="off"
              placeholder="M-Ploy employer code" className="rounded-xl h-11"
              value={code} onChange={(e) => setCode(e.target.value)} />
            <Button type="button" className="rounded-xl h-11 shrink-0" disabled={busy} onClick={activateEmployer}>
              {busy ? "Activating..." : "Activate"}
            </Button>
          </div>
        </div>
      )}
      {!hats.seller && (
        <div className="border-t border-border pt-4">
          <p className="text-sm text-muted-foreground mb-2">
            Want to sell books or products too? Open a storefront on this same account.
          </p>
          <Button asChild variant="outline" className="rounded-xl gap-2">
            <Link to="/seller/register"><Store className="h-4 w-4" /> Sell on M-Ploy</Link>
          </Button>
        </div>
      )}
    </section>
  );
};
