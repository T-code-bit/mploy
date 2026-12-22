import { useMemo, useState } from "react";
import { Check, Search, ShieldCheck, Sparkles, Target } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CV_ROLE_CATEGORIES, GENERAL_ROLE, cleanTargetRole, searchCvRoles } from "@/lib/cv-roles";

interface Props {
  targetRole: string;
  onTargetRole: (role: string) => void;
  jobAdvert: string;
  onJobAdvert: (text: string) => void;
  disabled?: boolean;
}

/** Premium target-role picker for AI CV Revamp: search + categories +
 *  custom role + optional pasted job advert. */
export default function RevampRolePicker({ targetRole, onTargetRole, jobAdvert, onJobAdvert, disabled }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Popular");
  const [custom, setCustom] = useState("");
  const results = useMemo(() => searchCvRoles(query), [query]);
  const active = CV_ROLE_CATEGORIES.find((c) => c.name === category) ?? CV_ROLE_CATEGORIES[0];
  const roles = query.trim() ? results : active.roles;

  const chip = (role: string) => {
    const selected = targetRole === role;
    return (
      <button key={role} type="button" disabled={disabled} onClick={() => onTargetRole(role)}
        aria-pressed={selected}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition active:scale-[0.97] disabled:opacity-50 ${
          selected
            ? "border-transparent bg-gradient-accent text-secondary-foreground shadow-lg"
            : "border-border bg-background/80 text-foreground hover:border-primary/50 hover:bg-primary/5"
        }`}>
        {selected && <Check className="h-3.5 w-3.5" />}{role}
      </button>
    );
  };

  return (
    <div className="space-y-5 text-left">
      <div>
        <p className="flex items-center gap-2 font-display text-base font-bold text-foreground">
          <Target className="h-5 w-5 text-primary" /> Revamp my CV for…
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick the job you are targeting. AI keeps your true experience, removes what is
          unnecessary for that role, and adds ATS keywords your CV actually supports.
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={query} disabled={disabled} onChange={(e) => setQuery(e.target.value)}
          placeholder="Search jobs — Engineer, Teacher, Lecturer, Pilot, Nurse…"
          className="h-12 rounded-2xl border-border bg-background/90 pl-10 text-base shadow-sm" />
      </div>

      {!query.trim() && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {CV_ROLE_CATEGORIES.map((c) => (
            <button key={c.name} type="button" disabled={disabled} onClick={() => setCategory(c.name)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition active:scale-[0.97] disabled:opacity-50 ${
                category === c.name ? "bg-primary text-primary-foreground shadow" : "bg-muted/70 text-muted-foreground hover:text-foreground"
              }`}>
              {c.icon} {c.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {chip(GENERAL_ROLE)}
        {roles.map(chip)}
        {query.trim() && roles.length === 0 && (
          <p className="text-sm text-muted-foreground">No match — type it as a custom role below.</p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Input value={custom} disabled={disabled} maxLength={80}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && cleanTargetRole(custom)) { e.preventDefault(); onTargetRole(cleanTargetRole(custom)); } }}
          placeholder="Custom role — e.g. Senior Lecturer in Physics"
          className="h-11 rounded-xl bg-background/90" />
        <button type="button" disabled={disabled || !cleanTargetRole(custom)}
          onClick={() => onTargetRole(cleanTargetRole(custom))}
          className="h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow transition hover:opacity-95 active:scale-[0.98] disabled:opacity-40">
          Use custom role
        </button>
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-semibold text-foreground" htmlFor="revamp-advert">
          Paste the job advert <span className="font-normal text-muted-foreground">(optional — best match)</span>
        </label>
        <Textarea id="revamp-advert" value={jobAdvert} disabled={disabled} maxLength={8000}
          onChange={(e) => onJobAdvert(e.target.value)} rows={4}
          placeholder="Paste the advert here and AI will mirror its real requirements and keywords — without inventing anything you don't have."
          className="rounded-2xl bg-background/90" />
        <p className="mt-1 text-right text-xs text-muted-foreground">{jobAdvert.length}/8000</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm">
        <Sparkles className="h-4 w-4 shrink-0 text-primary" />
        <span className="text-muted-foreground">Targeting:</span>
        <span className="font-bold text-foreground">{targetRole || GENERAL_ROLE}</span>
        {jobAdvert.trim() && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">+ job advert</span>}
        <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-success" /> Never invents qualifications
        </span>
      </div>
    </div>
  );
}
