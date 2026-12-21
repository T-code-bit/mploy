import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, KeyRound, Loader2, Plus, ShieldCheck, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createKidProfile, setParentPin, type KidProfile } from "@/lib/kids-api";
import {
  AVATAR_OPTIONS,
  avatarEmoji,
  friendlyKidsError,
  getAgeTier,
  isValidParentPin,
  tierLabel,
} from "@/lib/kids-learning";

export const KidAvatar = ({ avatarKey, size = "md" }: { avatarKey: string; size?: "sm" | "md" | "lg" }) => (
  <span
    aria-hidden="true"
    className={`inline-flex shrink-0 items-center justify-center rounded-full bg-amber-100 ring-2 ring-amber-200 ${
      size === "lg" ? "h-16 w-16 text-4xl" : size === "sm" ? "h-9 w-9 text-lg" : "h-12 w-12 text-2xl"
    }`}
  >
    {avatarEmoji(avatarKey)}
  </span>
);

export const Stars = ({ count, label }: { count: number; label?: string }) => (
  <span className="inline-flex items-center gap-1" role="img" aria-label={label ?? `${count} stars earned`}>
    <Star className="h-5 w-5 fill-amber-400 text-amber-500" aria-hidden="true" />
    <span className="font-bold text-amber-700">{count}</span>
  </span>
);

export const KidsLoading = ({ message = "Loading your learning adventure…" }: { message?: string }) => (
  <div className="flex flex-col items-center gap-3 py-16 text-center" role="status">
    <Loader2 className="h-10 w-10 animate-spin text-sky-600 motion-reduce:animate-none" aria-hidden="true" />
    <p className="text-lg font-semibold text-slate-700">{message}</p>
  </div>
);

export const KidsError = ({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) => (
  <div className="mx-auto max-w-lg rounded-3xl border-2 border-rose-200 bg-rose-50 p-6 text-center" role="alert">
    <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
    <p className="mt-3 font-semibold text-rose-900">{message}</p>
    {onRetry && (
      <Button type="button" className="mt-4 min-h-11 rounded-full" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);

export const KidsSignInPrompt = () => (
  <div className="mx-auto max-w-lg rounded-3xl border-2 border-sky-200 bg-white p-8 text-center shadow-sm">
    <ShieldCheck className="mx-auto h-12 w-12 text-sky-600" aria-hidden="true" />
    <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Grown-ups first!</h1>
    <p className="mt-2 text-slate-600">
      The Kids Learning Center is linked to a parent account, so progress stays safe and private.
      Please sign in as the parent, then come back here.
    </p>
    <Button asChild className="mt-6 min-h-12 rounded-full px-8 text-base">
      <Link to="/auth?redirect=%2Fkids">Parent sign in</Link>
    </Button>
  </div>
);

/** Set a first PIN, or change it with the current PIN. Server-hashed only. */
export const ParentPinForm = ({
  hasPin,
  onDone,
}: {
  hasPin: boolean;
  onDone: () => void;
}) => {
  const [oldPin, setOldPin] = useState("");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSaved(false);
    if (!isValidParentPin(pin)) return setError("Choose a PIN with 4 to 6 numbers.");
    if (pin !== confirm) return setError("The two new PINs do not match.");
    if (hasPin && !isValidParentPin(oldPin)) return setError("Enter your current PIN to change it.");
    setBusy(true);
    try {
      const ok = await setParentPin(pin, hasPin ? oldPin : undefined);
      if (!ok) {
        setError(
          "That current PIN did not work. Check it and try again — after 5 wrong tries, PIN entry pauses for 5 minutes.",
        );
        return;
      }
      setOldPin("");
      setPin("");
      setConfirm("");
      setSaved(true);
      onDone();
    } catch (err) {
      setError(friendlyKidsError(err, "Could not save the PIN. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const pinField = (
    id: string,
    label: string,
    value: string,
    setValue: (v: string) => void,
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        className="h-12 text-center text-lg tracking-[0.4em]"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
      />
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-4" aria-label={hasPin ? "Change parent PIN" : "Set parent PIN"}>
      {hasPin && pinField("kids-old-pin", "Current PIN", oldPin, setOldPin)}
      {pinField("kids-new-pin", hasPin ? "New PIN (4–6 numbers)" : "Parent PIN (4–6 numbers)", pin, setPin)}
      {pinField("kids-confirm-pin", "Type the new PIN again", confirm, setConfirm)}
      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
          Parent PIN saved.
        </p>
      )}
      <Button type="submit" disabled={busy} className="min-h-12 w-full rounded-full text-base">
        <KeyRound className="mr-2 h-5 w-5" aria-hidden="true" />
        {busy ? "Saving…" : hasPin ? "Change PIN" : "Save parent PIN"}
      </Button>
      <p className="text-xs text-slate-500">
        The PIN is stored only as a secure hash on the server. Nobody at M-Ploy can see it, and there
        is no master code.
      </p>
    </form>
  );
};

/** Minimal-data child profile creation with explicit parent consent. */
export const CreateKidForm = ({ onCreated }: { onCreated: (kid: KidProfile) => void }) => {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [avatarKey, setAvatarKey] = useState("owl");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ageNumber = Number(age);
  const tier = age ? getAgeTier(ageNumber) : null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 1) return setError("Please enter a nickname for your child.");
    if (!tier) return setError("Age must be between 4 and 18.");
    if (!consent) return setError("Please tick the parent consent box to continue.");
    setBusy(true);
    try {
      const kid = await createKidProfile(name.trim(), ageNumber, avatarKey);
      setName("");
      setAge("");
      setConsent(false);
      onCreated(kid);
    } catch (err) {
      setError(friendlyKidsError(err, "Could not create the learner profile. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Add a child learner">
      <div className="space-y-1.5">
        <Label htmlFor="kid-nickname">Child's nickname</Label>
        <Input
          id="kid-nickname"
          className="h-12 text-base"
          maxLength={48}
          placeholder="e.g. Amina"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
        />
        <p className="text-xs text-slate-500">A nickname is enough — please don't use a full name.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="kid-age">Age (4–18)</Label>
        <Input
          id="kid-age"
          type="number"
          inputMode="numeric"
          min={4}
          max={18}
          className="h-12 text-base"
          value={age}
          onChange={(e) => setAge(e.target.value)}
        />
        {tier && <p className="text-sm font-semibold text-sky-700">Level: {tierLabel[tier]}</p>}
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Choose an avatar</legend>
        <div className="flex flex-wrap gap-2">
          {AVATAR_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={avatarKey === option.key}
              aria-label={`${option.label} avatar`}
              onClick={() => setAvatarKey(option.key)}
              className={`flex h-14 w-14 items-center justify-center rounded-2xl text-3xl transition motion-reduce:transition-none ${
                avatarKey === option.key
                  ? "bg-amber-200 ring-4 ring-amber-400"
                  : "bg-amber-50 ring-1 ring-amber-200 hover:bg-amber-100"
              }`}
            >
              <span aria-hidden="true">{option.emoji}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <label htmlFor="kid-consent" className="flex cursor-pointer items-start gap-3 rounded-2xl bg-sky-50 p-4 text-sm text-slate-700">
        <input
          id="kid-consent"
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0 accent-sky-600"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        <span>
          I am this child's parent or guardian and I consent to M-Ploy storing their nickname, age,
          avatar choice and learning progress so they can use the Kids Learning Center, in line with
          Kenya's Data Protection Act, 2019. I can delete this profile at any time from the parent page.
        </span>
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy} className="min-h-12 w-full rounded-full text-base">
        <Plus className="mr-2 h-5 w-5" aria-hidden="true" />
        {busy ? "Creating…" : "Add learner"}
      </Button>
    </form>
  );
};
