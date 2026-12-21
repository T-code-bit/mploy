import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { SubscriptionTier } from "@/lib/subscription";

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
  loading: boolean;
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
  loading: true,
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
  const [loading, setLoading] = useState(true);
  const [subscriptionTier, setSubscriptionTier] = useState<SubscriptionTier>("free");
  const [subscriptionEnd, setSubscriptionEnd] = useState<string | null>(null);
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);

  const fetchProfile = useCallback(async (authUser: User) => {
    const fallback = fallbackProfile(authUser);
    try {
      const profileRequest = supabase
        .from("profiles")
        .select("*")
        .eq("user_id", authUser.id)
        .maybeSingle();
      const roleRequest = supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", authUser.id)
        .maybeSingle();

      // Never spin forever: if either lookup stalls, fall back to the
      // least-privileged role and the display-only profile.
      const result = await withTimeout(
        Promise.all([profileRequest, roleRequest]),
        ROLE_RESOLVE_TIMEOUT_MS,
      );

      if (!result) {
        setProfile(fallback);
        setUserRole("job_seeker");
        return;
      }

      const [{ data, error }, { data: roleData }] = result;
      const resolvedRole: UserRole = isUserRole(roleData?.role) ? roleData.role : "job_seeker";
      setUserRole(resolvedRole);

      if (data) {
        // profile.role is display data only; always overwrite it with the
        // authoritative user_roles value so consumers cannot be misled.
        setProfile({ ...(data as Profile), role: resolvedRole });
      } else {
        setProfile({ ...fallback, role: resolvedRole });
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
    }
  }, []);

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
          // Keep `loading` true until the role is resolved (bounded by the
          // timeout in fetchProfile) so guards never flash or spin forever.
          const authUser = nextSession.user;
          window.setTimeout(() => {
            void fetchProfile(authUser).finally(() => setLoading(false));
          }, 0);
        } else {
          setProfile(null);
          setUserRole(null);
          setSubscriptionTier("free");
          setSubscriptionEnd(null);
          setLoading(false);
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
      refreshSubscription();
      const interval = setInterval(refreshSubscription, 60000);
      return () => clearInterval(interval);
    }
  }, [session, refreshSubscription]);

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setUserRole(null);
    setSubscriptionTier("free");
    setSubscriptionEnd(null);
  };

  return (
    <AuthContext.Provider value={{
      user, session, profile, userRole, loading,
      subscriptionTier, subscriptionEnd, subscriptionLoading,
      refreshSubscription, refreshProfile, signOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
