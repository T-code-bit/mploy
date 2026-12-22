import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { hasParentPin, kidsPinResetRequired, setParentPin, verifyParentPin } from "@/lib/kids-api";
import { friendlyKidsError, isValidParentPin, requiresParentPin } from "@/lib/kids-learning";

const KIDS_MODE_KEY = "mploy-kids-mode";
const ACTIVE_KID_KEY = "mploy-active-kid";
const KIDS_PARENT_PATH = "/kids/parent";

interface GateTarget {
  path: string;
  kind: "exit" | "parent" | "switch" | "add";
  targetKidId?: string | null;
  targetKidName?: string;
  onAuthorized?: () => void;
}

interface KidsModeValue {
  activeKidId: string | null;
  setActiveKidId: (id: string | null) => void;
  requestExit: (path?: string) => void;
  requestParentAccess: () => void;
  /** Switch/deselect learner; PIN-gated once a learner is active. */
  requestKidSwitch: (id: string | null, name?: string) => void;
  /** Parent function; PIN-gated once a learner is active. Runs onAuthorized after PIN. */
  requestAddLearner: (onAuthorized: () => void) => void;
  isKidsPath: boolean;
  /** True after the parent PIN gate (or verified admin role) opened the parent page. */
  authorizedParent: boolean;
}

const KidsModeContext = createContext<KidsModeValue | null>(null);

export const useKidsMode = () => {
  const context = useContext(KidsModeContext);
  if (!context) throw new Error("useKidsMode must be used inside KidsModeProvider");
  return context;
};

/**
 * Walled-garden gate for the Kids Learning Center.
 *
 * There is deliberately NO hardcoded/master PIN in this codebase (the
 * repo is public). The only ways through the gate are:
 *  1. the parent's own PIN, verified server-side against a bcrypt hash
 *     with lockout (verify_kids_parent_pin), or
 *  2. a signed-in account whose server-verified role is "admin"
 *     (AuthContext userRole, sourced from public.user_roles).
 */
export const KidsModeProvider = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, userRole } = useAuth();
  const isAdmin = userRole === "admin";
  const [activeKidId, setActiveKidIdState] = useState<string | null>(() => sessionStorage.getItem(ACTIVE_KID_KEY));
  const [gateTarget, setGateTarget] = useState<GateTarget | null>(null);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  /** null = unknown yet, false = no PIN set (gate offers to set one). */
  const [pinExists, setPinExists] = useState<boolean | null>(null);
  const [authorizedParentPage, setAuthorizedParentPage] = useState(false);
  const isKidsPath = location.pathname === "/kids" || location.pathname.startsWith("/kids/");
  const isParentPage = location.pathname === KIDS_PARENT_PATH || location.pathname === "/kids/parents";

  const setActiveKidId = useCallback((id: string | null) => {
    setActiveKidIdState(id);
    if (id) sessionStorage.setItem(ACTIVE_KID_KEY, id);
    else sessionStorage.removeItem(ACTIVE_KID_KEY);
  }, []);

  const openGate = useCallback((target: GateTarget) => {
    setPin("");
    setConfirmPin("");
    setGateError(null);
    setPinExists(null);
    setGateTarget(target);
  }, []);

  const requestExit = useCallback(
    (path = "/") => {
      if (!user || isAdmin) {
        sessionStorage.removeItem(KIDS_MODE_KEY);
        navigate(path);
        return;
      }
      openGate({ path, kind: "exit" });
    },
    [isAdmin, navigate, openGate, user],
  );

  const requestParentAccess = useCallback(() => {
    if (!user || isAdmin || authorizedParentPage) {
      navigate(KIDS_PARENT_PATH);
      return;
    }
    openGate({ path: KIDS_PARENT_PATH, kind: "parent" });
  }, [authorizedParentPage, isAdmin, navigate, openGate, user]);

  const requestKidSwitch = useCallback(
    (id: string | null, name?: string) => {
      if (!requiresParentPin({ action: "switch-profile", activeKidId, targetKidId: id, isAdmin, signedIn: Boolean(user) })) {
        setActiveKidId(id);
        return;
      }
      openGate({ path: "/kids", kind: "switch", targetKidId: id, targetKidName: name });
    },
    [activeKidId, isAdmin, openGate, setActiveKidId, user],
  );

  const requestAddLearner = useCallback(
    (onAuthorized: () => void) => {
      if (!requiresParentPin({ action: "add-learner", activeKidId, isAdmin, signedIn: Boolean(user) })) {
        onAuthorized();
        return;
      }
      openGate({ path: "/kids", kind: "add", onAuthorized });
    },
    [activeKidId, isAdmin, openGate, user],
  );

  // When a gate opens, find out whether a PIN exists. Without one the
  // parent sets it here first, so nobody can be trapped by the gate.
  useEffect(() => {
    if (!gateTarget || !user) return;
    let cancelled = false;
    Promise.all([hasParentPin(), kidsPinResetRequired()])
      .then(([exists, resetRequired]) => {
        // Admin-assisted reset: force setting a brand-new PIN.
        if (!cancelled) setPinExists(resetRequired ? false : exists);
      })
      .catch((error) => {
        if (!cancelled) {
          setPinExists(true);
          setGateError(friendlyKidsError(error, "Could not check the parent PIN. Please try again."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [gateTarget, user]);

  useLayoutEffect(() => {
    if (isAdmin) {
      sessionStorage.removeItem(KIDS_MODE_KEY);
      setAuthorizedParentPage(true);
      return;
    }

    if (isKidsPath) {
      sessionStorage.setItem(KIDS_MODE_KEY, "active");
      if (isParentPage && user && !authorizedParentPage) {
        setGateTarget((current) => current ?? { path: KIDS_PARENT_PATH, kind: "parent" });
        navigate("/kids", { replace: true });
        return;
      }
      if (!isParentPage) setAuthorizedParentPage(false);
      return;
    }

    setAuthorizedParentPage(false);
    if (!user) return;
    if (sessionStorage.getItem(KIDS_MODE_KEY) === "active") {
      const path = `${location.pathname}${location.search}${location.hash}`;
      setGateTarget((current) => current ?? { path, kind: "exit" });
      navigate("/kids", { replace: true });
    }
  }, [authorizedParentPage, isAdmin, isKidsPath, isParentPage, location.hash, location.pathname, location.search, navigate, user]);

  const completeGate = useCallback(
    (target: GateTarget) => {
      setGateTarget(null);
      setPin("");
      setConfirmPin("");
      setGateError(null);
      if (target.kind === "switch") {
        // Single-use unlock: the new learner becomes active and the
        // lock immediately re-engages for any further switch/exit.
        setActiveKidId(target.targetKidId ?? null);
        return;
      }
      if (target.kind === "add") {
        target.onAuthorized?.();
        return;
      }
      if (target.kind === "parent") {
        setAuthorizedParentPage(true);
        navigate(target.path, { replace: true });
        return;
      }
      sessionStorage.removeItem(KIDS_MODE_KEY);
      sessionStorage.removeItem(ACTIVE_KID_KEY);
      setActiveKidIdState(null);
      setAuthorizedParentPage(false);
      navigate(target.path, { replace: true });
    },
    [navigate, setActiveKidId],
  );

  const cancelGate = useCallback(() => {
    // Switch/add/parent gates can be cancelled (stay as the active
    // learner). The exit gate has no cancel: leaving always needs the
    // parent PIN (or a verified admin account).
    if (gateTarget?.kind === "exit") return;
    setGateTarget(null);
    setPin("");
    setConfirmPin("");
    setGateError(null);
  }, [gateTarget]);

  const submitGate = async () => {
    if (!gateTarget || !isValidParentPin(pin) || verifying) return;
    setVerifying(true);
    setGateError(null);
    try {
      if (pinExists === false) {
        if (pin !== confirmPin) {
          setGateError("The two PINs do not match. Please type the same PIN twice.");
          return;
        }
        const created = await setParentPin(pin);
        if (!created) {
          setGateError("Could not save that PIN. Please try again.");
          return;
        }
        completeGate(gateTarget);
        return;
      }
      const ok = await verifyParentPin(pin);
      if (!ok) {
        setPin("");
        setGateError(
          "That PIN did not work. Check it and try again — after 5 wrong tries, PIN entry pauses for 5 minutes.",
        );
        return;
      }
      completeGate(gateTarget);
    } catch (error) {
      setPin("");
      setGateError(friendlyKidsError(error, "Something went wrong checking the PIN. Please try again."));
    } finally {
      setVerifying(false);
    }
  };

  const value = useMemo(
    () => ({
      activeKidId,
      setActiveKidId,
      requestExit,
      requestParentAccess,
      requestKidSwitch,
      requestAddLearner,
      isKidsPath,
      authorizedParent: authorizedParentPage || isAdmin,
    }),
    [activeKidId, authorizedParentPage, isAdmin, isKidsPath, requestAddLearner, requestExit, requestKidSwitch, requestParentAccess, setActiveKidId],
  );

  const settingUpPin = pinExists === false;

  return (
    <KidsModeContext.Provider value={value}>
      {children}
      <Dialog
        open={Boolean(gateTarget) && !isAdmin}
        onOpenChange={(open) => {
          if (!open) cancelGate();
        }}
      >
        <DialogContent
          className="[&>button]:hidden"
          onEscapeKeyDown={(event) => {
            if (gateTarget?.kind === "exit") event.preventDefault();
          }}
          onPointerDownOutside={(event) => event.preventDefault()}
          aria-describedby="kids-gate-description"
        >
          <DialogHeader>
            <DialogTitle>
              {settingUpPin
                ? "Set a parent PIN"
                : gateTarget?.kind === "parent"
                  ? "Parent check"
                  : gateTarget?.kind === "switch"
                    ? "Ask a parent"
                    : gateTarget?.kind === "add"
                      ? "Ask a parent"
                      : "Adult area"}
            </DialogTitle>
            <DialogDescription id="kids-gate-description">
              {settingUpPin
                ? "Choose a 4–6 digit PIN. You will use it to leave the Kids Learning Center and to open the parent page. It is stored only as a secure hash on the server."
                : gateTarget?.kind === "parent"
                  ? "Ask a parent to enter the PIN to view learning progress."
                  : gateTarget?.kind === "switch"
                    ? `Ask a parent to enter the PIN to switch learner${gateTarget.targetKidName ? ` to ${gateTarget.targetKidName}` : ""}. Learners cannot switch profiles on their own.`
                    : gateTarget?.kind === "add"
                      ? "Ask a parent to enter the PIN to add or manage learner profiles."
                      : "Ask a parent to enter the PIN to leave the Kids Learning Center."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="kids-parent-pin">{settingUpPin ? "New parent PIN" : "Parent PIN"}</Label>
              <Input
                id="kids-parent-pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                className="h-12 text-center text-lg tracking-[0.4em]"
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void submitGate();
                }}
              />
            </div>
            {settingUpPin && (
              <div className="space-y-2">
                <Label htmlFor="kids-parent-pin-confirm">Type the PIN again</Label>
                <Input
                  id="kids-parent-pin-confirm"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={6}
                  className="h-12 text-center text-lg tracking-[0.4em]"
                  value={confirmPin}
                  onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, ""))}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void submitGate();
                  }}
                />
              </div>
            )}
            {pinExists === null && !gateError && (
              <p className="text-xs text-muted-foreground">Checking parent PIN…</p>
            )}
            {gateError && (
              <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {gateError}
              </p>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            {gateTarget?.kind !== "exit" && (
              <Button type="button" variant="outline" className="min-h-11" onClick={cancelGate}>
                Stay in Kids Center
              </Button>
            )}
            <Button
              type="button"
              className="min-h-11"
              onClick={() => void submitGate()}
              disabled={verifying || pinExists === null || !isValidParentPin(pin) || (settingUpPin && !isValidParentPin(confirmPin))}
            >
              {verifying ? "Checking…" : settingUpPin ? "Save PIN and continue" : "Continue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </KidsModeContext.Provider>
  );
};
