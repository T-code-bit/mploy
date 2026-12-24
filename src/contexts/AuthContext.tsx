import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { SubscriptionTier } from "@/lib/subscription";
import { hatsFrom, switchableHats, type Hat, type Hats } from "@/lib/hats";

type UserRole = "job_seeker" | "employer" | "admin";

interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  bio: string | null;
  about: string | null;
  phone: string | null;
  address: string | null;
  role: UserRole;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  userRole: UserRole | null;
  roles: UserRole[];
  hats: Hats;
  activeHat: Hat;
  setActiveHat: (hat: Hat) => void;
  loading: boolean;
  /** True while user_roles lookup is in flight; UI may render optimistically. */
  roleLoading: boolean;
  subscriptionTier: SubscriptionTier;
  subscriptionEnd: string | null;
  subscriptionLoading: boolean;
  refreshSubscription: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  profile: null,
  userRole: null,
  roles: [],
  hats: { jobSeeker: false, employer: false, seller: false, admin: false },
  activeHat: "job_seeker",
  setActiveHat: () => {},
  loading: true,
  roleLoading: true,
  subscriptionTier: "free",
  subscriptionEnd: null,
  subscriptionLoading: false,
  refreshSubscription: async () => {},
  refreshProfile: async () => {},
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

const ROLE_RESOLVE_TIMEOUT_MS = 5000;

const isUserRole = (value: unknown): value is UserRole =>
  value === "job_seeker" || value === "employer" || value === "admin";

/**
 * Display-only fallback profile. The role here is ALWAYS the least-privileged
 * default: a user's role comes only from the `user_roles` table (written
 * server-side), never from user-editable `user_metadata`.
 */
const fallbackProfile = (authUser: User): Profile => ({
  id: authUser.id,
  user_id: authUser.id,
  full_name:
    authUser.user_metadata?.full_name ||
    authUser.user_metadata?.name ||
    authUser.email?.split("@")[0] ||
    "M-Ploy User",
  avatar_url: authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || null,
  bio: null,
  about: null,
  phone: null,
  address: null,
  role: "job_seeker",
});

const withTimeout = <T,>(promise: PromiseLike<T>, ms: number): Promise<T | null> =>
  Promise.race([
    Promise.resolve(promise),
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), ms)),
  ]);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [hats, setHats] = useState<Hats>({ jobSeeker: false, employer: false, seller: false, admin: false });
  const [activeHat, setActiveHatState] = useState<Hat>(() => {
    try { const v = localStorage.getItem("mploy-active-hat"); return v === "employer" || v === "seller" || v === "admin" ? v : "job_seeker"; } catch { return "job_seeker"; }
  });
  const setActiveHat = useCallback((hat: Hat) => {
    setActiveHatState(hat);
    try { localStorage.setItem("mploy-active-hat", hat); } catch { /* ignore */ }
  }, []);
  const [loading, setLoading] = useState(true);
  const [roleLoading, setRoleLoading] = useState(true);
  const [subscriptionTier, setSubscriptionTier] = useState<SubscriptionTier>("free");
  const [subscriptionEnd, setSubscriptionEnd] = useState<string | null>(null);
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);

  const fetchProfile = useCallback(async (authUser: User) => {
    const fallback = fallbackProfile(authUser);
    try {
      const profileRequest = supabase
        .from("profiles")
        .select("id,user_id,full_name,avatar_url,bio,about,phone,address,role")
        .eq("user_id", authUser.id)
        .maybeSingle();
      const roleRequest = supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", authUser.id);
      const sellerRequest = supabase
        .from("seller_accounts")
        .select("id")
        .eq("user_id", authUser.id)
        .maybeSingle();

      // Never spin forever: if either lookup stalls, fall back to the
      // least-privileged role and the display-only profile.
      const result = await withTimeout(
        Promise.all([profileRequest, roleRequest, sellerRequest]),
        ROLE_RESOLVE_TIMEOUT_MS,
      );

      if (!result) {
        setProfile(fallback);
        setUserRole("job_seeker");
        setRoles(["job_seeker"]);
        setHats(hatsFrom(["job_seeker"], false));
        return;
      }

      const [{ data, error }, { data: roleRows }, { data: sellerRow }] = result;
      const resolvedRoles = (roleRows ?? []).map((r: { role: unknown }) => r.role).filter(isUserRole);
      // No role rows + a seller account = seller-only (job-seeker hat not
      // yet self-activated). Only a brand-new account with neither falls
      // back to job_seeker while its signup trigger row lands.
      const effectiveRoles: UserRole[] = resolvedRoles.length || sellerRow ? resolvedRoles : ["job_seeker"];
      const resolvedHats = hatsFrom(effectiveRoles, Boolean(sellerRow));
      setRoles(effectiveRoles);
      setHats(resolvedHats);
      const switchable = switchableHats(resolvedHats);
      if (switchable.length && !switchable.includes(activeHat)) setActiveHat(switchable[0]);
      // Primary role for legacy consumers: admin wins; otherwise the hat
      // the user last switched to (employer/job_seeker), never seller/admin
      // by accident.
      const resolvedRole: UserRole | null = resolvedHats.admin
        ? "admin"
        : activeHat === "employer" && resolvedHats.employer
          ? "employer"
          : effectiveRoles.includes("employer") && !effectiveRoles.includes("job_seeker")
            ? "employer"
            : effectiveRoles.includes("job_seeker")
              ? "job_seeker"
              : null; // seller-only: no primary role until a hat is added
      setUserRole(resolvedRole);

      if (data) {
        // profile.role is display data only; always overwrite it with the
        // authoritative user_roles value so consumers cannot be misled.
        setProfile({ ...(data as Profile), role: resolvedRole ?? (data as Profile).role });
      } else {
        setProfile({ ...fallback, role: resolvedRole ?? fallback.role });
        if (!error) {
          supabase
            .from("profiles")
            .upsert(
              { user_id: authUser.id, full_name: fallback.full_name, avatar_url: fallback.avatar_url },
              { onConflict: "user_id" },
            )
            .then(() => undefined);
        }
      }
    } catch (err) {
      console.error("Failed to load profile:", err);
      setProfile(fallback);
      setUserRole("job_seeker");
    } finally {
      setRoleLoading(false);
    }
  }, [activeHat]);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await fetchProfile(user);
  }, [user, fetchProfile]);

  const refreshSubscription = useCallback(async () => {
    if (!session) return;
    // Admins (role from user_roles) always hold unrestricted premium access.
    if (userRole === "admin") {
      setSubscriptionTier("premium");
      return;
    }
    setSubscriptionLoading(true);
    try {
      // Tier comes only from server-verified subscription data (Paystack),
      // never from user metadata.
      const { data, error } = await supabase.functions.invoke("paystack-check-subscription");
      if (error) throw error;
      if (data) {
        const tier = (data.tier || "free") as SubscriptionTier;
        setSubscriptionTier(data.subscribed ? tier : "free");
        setSubscriptionEnd(data.subscription_end || null);
      }
    } catch (err) {
      console.error("Failed to check subscription:", err);
    } finally {
      setSubscriptionLoading(false);
    }
  }, [session, userRole]);

  useEffect(() => {
    if (userRole === "admin") setSubscriptionTier("premium");
  }, [userRole]);

  useEffect(() => {
    let initialSessionSeen = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!initialSessionSeen) setLoading(false);
    }, 6000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (event === "INITIAL_SESSION") initialSessionSeen = true;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        if (nextSession?.user) {
          // Optimistic: a fresh signup is always a job seeker (least
          // privilege), so render/redirect immediately with the fallback
          // profile while user_roles resolves in the background.
          // Privileged guards (employer/admin) still wait on roleLoading,
          // and all data stays RLS-protected server-side.
          const authUser = nextSession.user;
          setProfile((prev) => prev ?? fallbackProfile(authUser));
          setUserRole((prev) => prev ?? "job_seeker");
          setLoading(false);
          setRoleLoading(true);
          window.setTimeout(() => {
            void fetchProfile(authUser);
          }, 0);
        } else {
          setProfile(null);
          setUserRole(null);
          setRoles([]);
          setHats({ jobSeeker: false, employer: false, seller: false, admin: false });
          setSubscriptionTier("free");
          setSubscriptionEnd(null);
          setLoading(false);
          setRoleLoading(false);
        }
      },
    );

    return () => {
      window.clearTimeout(fallbackTimer);
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  useEffect(() => {
    if (session) {
      // Defer the (cold-start prone) subscription edge call off the
      // signup/login critical path; free tier is the safe default meanwhile.
      const kickoff = window.setTimeout(() => void refreshSubscription(), 2500);
      const interval = setInterval(refreshSubscription, 300000);
      return () => { window.clearTimeout(kickoff); clearInterval(interval); };
    }
  }, [session, refreshSubscription]);

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setUserRole(null);
    setRoles([]);
    setHats({ jobSeeker: false, employer: false, seller: false, admin: false });
    setSubscriptionTier("free");
    setSubscriptionEnd(null);
  };

  return (
    <AuthContext.Provider value={{
      user, session, profile, userRole, roles, hats, activeHat, setActiveHat, loading, roleLoading,
      subscriptionTier, subscriptionEnd, subscriptionLoading,
      refreshSubscription, refreshProfile, signOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
