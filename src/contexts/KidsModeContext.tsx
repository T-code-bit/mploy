import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const KIDS_MODE_KEY = "mploy-kids-mode";
const ACTIVE_KID_KEY = "mploy-active-kid";

interface GateTarget {
  path: string;
  kind: "exit" | "parent";
}

interface KidsModeValue {
  activeKidId: string | null;
  setActiveKidId: (id: string | null) => void;
  requestExit: (path?: string) => void;
  requestParentAccess: () => void;
  isKidsPath: boolean;
}

const KidsModeContext = createContext<KidsModeValue | null>(null);

export const useKidsMode = () => {
  const context = useContext(KidsModeContext);
  if (!context) throw new Error("useKidsMode must be used inside KidsModeProvider");
  return context;
};

export const KidsModeProvider = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, userRole } = useAuth();
  const [activeKidId, setActiveKidIdState] = useState<string | null>(() => sessionStorage.getItem(ACTIVE_KID_KEY));
  const [gateTarget, setGateTarget] = useState<GateTarget | null>(null);
  const [pin, setPin] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [authorizedParentPage, setAuthorizedParentPage] = useState(false);
  const isKidsPath = location.pathname === "/kids" || location.pathname.startsWith("/kids/");

  const setActiveKidId = useCallback((id: string | null) => {
    setActiveKidIdState(id);
    if (id) sessionStorage.setItem(ACTIVE_KID_KEY, id);
    else sessionStorage.removeItem(ACTIVE_KID_KEY);
  }, []);

  const requestExit = useCallback((path = "/") => {
    setPin("");
    setGateTarget({ path, kind: "exit" });
  }, []);

  const requestParentAccess = useCallback(() => {
    setPin("");
    setGateTarget({ path: "/kids/parents", kind: "parent" });
  }, []);

  useLayoutEffect(() => {
    if (userRole === "admin") {
      sessionStorage.removeItem(KIDS_MODE_KEY);
      setAuthorizedParentPage(true);
      return;
    }

    const isParentPage = location.pathname === "/kids/parents";
    if (isKidsPath) {
      sessionStorage.setItem(KIDS_MODE_KEY, "active");
      if (isParentPage && user && !authorizedParentPage) {
        setGateTarget((current) => current ?? { path: `${location.pathname}${location.search}`, kind: "parent" });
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
  }, [authorizedParentPage, isKidsPath, location.hash, location.pathname, location.search, navigate, user, userRole]);

  const verifyPin = async () => {
    if (!gateTarget || !/^\d{4,6}$/.test(pin)) return;
    setVerifying(true);
    const verifyParentPin = supabase.rpc as unknown as (
      name: string,
      args: Record<string, unknown>,
    ) => PromiseLike<{ data: unknown; error: Error | null }>;
    const { data, error } = await verifyParentPin("verify_kids_parent_pin", { p_pin: pin });
    setVerifying(false);
    if (error || data !== true) {
      setPin("");
      return;
    }
    const target = gateTarget;
    setGateTarget(null);
    setPin("");
    if (target.kind === "parent") {
      setAuthorizedParentPage(true);
      navigate(target.path, { replace: true });
      return;
    }
    sessionStorage.removeItem(KIDS_MODE_KEY);
    sessionStorage.removeItem(ACTIVE_KID_KEY);
    setActiveKidIdState(null);
    navigate(target.path, { replace: true });
  };

  const value = useMemo(() => ({ activeKidId, setActiveKidId, requestExit, requestParentAccess, isKidsPath }), [activeKidId, isKidsPath, requestExit, requestParentAccess, setActiveKidId]);

  return (
    <KidsModeContext.Provider value={value}>
      {children}
      <Dialog open={Boolean(gateTarget) && userRole !== "admin"} onOpenChange={(open) => { if (!open) return; }}>
        <DialogContent onEscapeKeyDown={(event) => event.preventDefault()} onPointerDownOutside={(event) => event.preventDefault()}>
          <DialogHeader>
            <DialogTitle>{gateTarget?.kind === "parent" ? "Parent check" : "Adult area"}</DialogTitle>
            <DialogDescription>
              Enter the parent PIN to {gateTarget?.kind === "parent" ? "view learning progress" : "leave the Kids Learning Center"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="kids-parent-pin">Parent PIN</Label>
            <Input id="kids-parent-pin" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} onKeyDown={(event) => { if (event.key === "Enter") void verifyPin(); }} />
            <p className="text-xs text-muted-foreground">Use the 4–6 digit PIN set by the account parent.</p>
          </div>
          <DialogFooter>
            <Button onClick={() => void verifyPin()} disabled={verifying || !/^\d{4,6}$/.test(pin)}>
              {verifying ? "Checking…" : "Continue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </KidsModeContext.Provider>
  );
};