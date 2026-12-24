import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { supabase, supabaseAnonKey, supabaseUrl } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Briefcase, GraduationCap, ArrowRight, Shield, KeyRound } from "lucide-react";
import { toast } from "sonner";
import mployLogo from "@/assets/mploy-logo.png";
import usePageTitle from "@/hooks/usePageTitle";
import { friendlyAuthError, isReservedEmail, RESERVED_EMAIL_MESSAGE } from "@/lib/auth-errors";
import { EXISTING_EMAIL_GUIDANCE, isExistingEmailSignup } from "@/lib/hats";

const RETURN_TO_KEY = "mploy-auth-return-to";

/** Only same-site paths are honoured as post-login destinations. */
const safeReturnTo = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/auth")) return null;
  return value;
};

const Auth = () => {
  usePageTitle("Sign In", {
    description: "Sign in or create your M-Ploy account to apply for jobs, build your CV and track applications.",
    path: "/auth",
  });
  const navigate = useNavigate();
  const location = useLocation();
  const { user, userRole, hats, loading: authLoading, roleLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"login" | "signup">(() =>
    ["signup", "sign-up", "register"].includes(new URLSearchParams(window.location.search).get("tab") ?? "")
      ? "signup"
      : "login",
  );
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginEmployerCode, setLoginEmployerCode] = useState("");
  const [adminCode, setAdminCode] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [signupRole, setSignupRole] = useState<"job_seeker" | "employer">("job_seeker");
  const [signupEmployerCode, setSignupEmployerCode] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loginRole, setLoginRole] = useState<"job_seeker" | "employer" | "admin">("job_seeker");
  const [customGoogleConfigured, setCustomGoogleConfigured] = useState(false);
  const [processingGoogleCallback, setProcessingGoogleCallback] = useState(false);

  const returnTo =
    safeReturnTo((location.state as { from?: unknown } | null)?.from) ??
    safeReturnTo(new URLSearchParams(location.search).get("redirect")) ??
    safeReturnTo(sessionStorage.getItem(RETURN_TO_KEY));

  const routeForRole = (role?: string | null) => {
    if (role === "admin") return "/admin";
    if (role === "employer") return "/employer";
    if (role === "seller") return "/profile";
    return "/dashboard";
  };

  const destinationFor = (role?: string | null) => returnTo ?? routeForRole(role);

  const cleanEmail = (email: string) => email.trim().toLowerCase();

  const displayNameFor = (authUser?: User | null, fallback?: string) =>
    authUser?.user_metadata?.full_name ||
    authUser?.user_metadata?.name ||
    fallback ||
    authUser?.email?.split("@")[0] ||
    "there";

  const clearLocalSupabaseSession = () => {
    try {
      Object.keys(localStorage)
        .filter((key) => key.startsWith("sb-") && key.endsWith("-auth-token"))
        .forEach((key) => localStorage.removeItem(key));
    } catch {
      // Ignore storage errors; auth can still continue.
    }
  };

  const setSessionFromResponse = async (data: any) => {
    if (!data?.access_token || !data?.refresh_token) {
      throw new Error(data?.error || "Sign in did not return a valid session.");
    }
    const { error } = await supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    });
    if (error) throw error;
  };

  useEffect(() => {
    // Cached + deferred: this edge call can cold-start for 1-2s and must not
    // compete with the signup form on mobile data.
    try {
      const cached = sessionStorage.getItem("mploy-google-auth-configured");
      if (cached !== null) { setCustomGoogleConfigured(cached === "1"); return; }
    } catch { /* ignore */ }
    const t = window.setTimeout(() => {
      fetch(`${supabaseUrl}/functions/v1/google-auth?action=status`, {
        headers: { apikey: supabaseAnonKey },
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((result) => {
          const configured = Boolean(result?.configured);
          setCustomGoogleConfigured(configured);
          try { sessionStorage.setItem("mploy-google-auth-configured", configured ? "1" : "0"); } catch { /* ignore */ }
        })
        .catch(() => setCustomGoogleConfigured(false));
    }, 1200);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const googleError = params.get("google_error");
    const tokenHash = params.get("google_token_hash");
    if (!googleError && !tokenHash) return;

    window.history.replaceState({}, "", "/auth");
    if (googleError) {
      toast.error(googleError);
      return;
    }

    const tokenType = params.get("google_token_type") === "signup" ? "signup" : "magiclink";
    setProcessingGoogleCallback(true);
    setLoading(true);
    supabase.auth
      .verifyOtp({ token_hash: tokenHash!, type: tokenType })
      .then(({ error }) => {
        if (error) throw error;
        toast.success("Signed in securely with Google");
      })
      .catch((error) => toast.error(friendlyAuthError(error instanceof Error ? error.message : String(error))))
      .finally(() => {
        setProcessingGoogleCallback(false);
        setLoading(false);
      });
  }, []);

  // Once the session and the authoritative role (user_roles) are known,
  // send the user where they were headed, or to their role home.
  useEffect(() => {
    if (!authLoading && !roleLoading && user && !userRole && hats.seller) {
      sessionStorage.removeItem(RETURN_TO_KEY);
      navigate(returnTo ?? "/profile", { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, roleLoading, navigate, user, userRole, hats.seller]);

  useEffect(() => {
    if (!authLoading && !roleLoading && user && userRole) {
      sessionStorage.removeItem(RETURN_TO_KEY);
      navigate(userRole === "admin" ? "/admin" : destinationFor(userRole), { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, roleLoading, navigate, user, userRole]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      clearLocalSupabaseSession();
      if (loginRole === "admin") {
        const { data, error } = await supabase.functions.invoke("admin-access-login", {
          body: { code: adminCode.trim() },
        });
        if (error || data?.error) throw new Error(data?.error || error?.message || "Admin login failed");
        await setSessionFromResponse(data);
        toast.success("Welcome, Administrator");
        navigate("/admin", { replace: true });
        return;
      }
      if (loginRole === "employer") {
        const { data, error } = await supabase.functions.invoke("account-auth", {
          body: { action: "login", email: cleanEmail(loginEmail), password: loginPassword, role: "employer", employerCode: loginEmployerCode },
        });
        if (error || data?.error) throw new Error(data?.error || error?.message || "Employer login failed");
        await setSessionFromResponse(data);
        toast.success(`Welcome, ${displayNameFor(data.user)}!`);
        navigate(destinationFor(data.role));
        return;
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail(loginEmail),
        password: loginPassword,
      });
      if (error) throw error;
      toast.success(`Welcome, ${displayNameFor(data.user)}!`);
      // Optimistic redirect: don't sit on the form waiting for the role
      // lookup. Employer/admin hats resolve in the background and their
      // guards still wait for the authoritative role.
      sessionStorage.removeItem(RETURN_TO_KEY);
      navigate(destinationFor("job_seeker"), { replace: true });
    } catch (err: any) {
      toast.error(friendlyAuthError(err?.message));
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedTerms) {
      toast.error("Please accept the Terms and Privacy Policy to create an account.");
      return;
    }
    if (isReservedEmail(signupEmail)) {
      toast.error(RESERVED_EMAIL_MESSAGE);
      return;
    }
    if (signupPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    setLoading(true);
    try {
      clearLocalSupabaseSession();
      const fullName = signupName.trim();
      if (signupRole === "employer") {
        const { data, error } = await supabase.functions.invoke("account-auth", {
          body: { action: "signup", email: cleanEmail(signupEmail), password: signupPassword, fullName, role: "employer", employerCode: signupEmployerCode },
        });
        if (data?.code === "email_exists" || /already has an M-Ploy account/i.test(data?.error ?? "")) {
          setLoginEmail(cleanEmail(signupEmail));
          setActiveTab("login");
          toast.info(EXISTING_EMAIL_GUIDANCE);
          return;
        }
        if (error || data?.error) throw new Error(data?.error || error?.message || "Employer sign-up failed");
        await setSessionFromResponse(data);
        toast.success(`Welcome, ${displayNameFor(data.user, fullName)}! Your account is ready.`);
        navigate(destinationFor(data.role));
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail(signupEmail),
        password: signupPassword,
        options: {
          emailRedirectTo: `${window.location.origin}/auth`,
          // Display name only. Roles are assigned server-side in user_roles;
          // never send a role in user-editable metadata.
          data: { full_name: fullName },
        },
      });
      if (error && isExistingEmailSignup(error.message, null)) {
        setLoginEmail(cleanEmail(signupEmail));
        setActiveTab("login");
        toast.info(EXISTING_EMAIL_GUIDANCE);
        return;
      }
      if (error) throw error;
      if (isExistingEmailSignup(null, data.user?.identities)) {
        // Same email already registered: guide to sign in + add hat, never duplicate.
        setLoginEmail(cleanEmail(signupEmail));
        setActiveTab("login");
        toast.info(EXISTING_EMAIL_GUIDANCE);
        return;
      }
      if (!data.session) {
        toast.success("Account created. Check your email to confirm, then sign in.");
      } else {
        toast.success(`Welcome, ${displayNameFor(data.user, fullName)}! Your account is ready.`);
        // Signup always creates a job seeker: go straight to the dashboard
        // instead of waiting for profile/role queries to resolve.
        sessionStorage.removeItem(RETURN_TO_KEY);
        navigate(destinationFor("job_seeker"), { replace: true });
      }
    } catch (err: any) {
      toast.error(friendlyAuthError(err?.message));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!loginEmail) {
      toast.error("Enter your email address first");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail(loginEmail), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast.success("Password reset link sent. Check your email.");
    } catch (err: any) {
      toast.error(friendlyAuthError(err?.message));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    if (activeTab === "signup" && !acceptedTerms) {
      toast.error("Please accept the Terms and Privacy Policy to create an account.");
      return;
    }
    setLoading(true);
    try {
      // Preserve the return-to destination across the OAuth round trip.
      if (returnTo) sessionStorage.setItem(RETURN_TO_KEY, returnTo);
      if (customGoogleConfigured) {
        const startUrl = new URL(`${supabaseUrl}/functions/v1/google-auth`);
        startUrl.searchParams.set("redirect_origin", window.location.origin);
        window.location.assign(startUrl.toString());
        return;
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth`, queryParams: { prompt: "select_account" } },
      });
      if (error) throw error;
    } catch (err: any) {
      toast.error(friendlyAuthError(err?.message));
      setLoading(false);
    }
  };

  const GoogleButton = ({ label }: { label: string }) => (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground uppercase tracking-wider">or</span>
        <div className="h-px flex-1 bg-border" />
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={handleGoogleAuth}
        disabled={loading || processingGoogleCallback}
        className="w-full rounded-xl h-11 font-semibold gap-2"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.08-1.92 3.27-4.74 3.27-8.09Z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
          <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
        </svg>
        {processingGoogleCallback ? "Finishing Google sign-in..." : label}
      </Button>
    </div>
  );

  const roleButtonClass = (active: boolean) =>
    `flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
      active ? "border-primary bg-accent shadow-glow" : "border-border hover:border-muted-foreground/30 hover:bg-muted/50"
    }`;

  return (
    <div className="min-h-screen bg-background flex">
      <div className="hidden lg:flex lg:w-1/2 bg-hero items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute top-1/4 -left-20 w-[400px] h-[400px] rounded-full bg-primary/8 blur-[120px]" />
        <div className="absolute bottom-1/4 right-0 w-[300px] h-[300px] rounded-full bg-secondary/6 blur-[100px]" />
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "radial-gradient(circle, #fff 1px, transparent 1px)", backgroundSize: "32px 32px" }} />
        <div className="max-w-md text-center relative z-10">
          <Link to="/" className="inline-flex items-center gap-3 mb-10">
            <img src={mployLogo} alt="M-Ploy" className="h-12 w-12 rounded-xl" />
            <span className="font-display text-3xl font-bold text-primary-foreground tracking-tight">M-Ploy</span>
          </Link>
          <h2 className="font-display text-3xl font-bold text-primary-foreground mb-4 tracking-tight">
            Your Career Journey Starts Here
          </h2>
          <p className="text-primary-foreground/60 leading-relaxed">
            Browse reviewed job listings, build ATS-optimized CVs, and learn with the
            Ready-to-Work Academy — all in one platform.
          </p>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 items-center justify-center bg-mesh p-3 sm:p-6">
<div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8 justify-center">
            <img src={mployLogo} alt="M-Ploy" className="h-8 w-8 rounded-lg" />
            <span className="font-display text-xl font-bold text-foreground tracking-tight">M-Ploy</span>
          </div>

          <div className="bg-card rounded-2xl border border-border p-4 shadow-md sm:p-8">
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "login" | "signup")} className="space-y-6">
              <TabsList className="grid grid-cols-2 w-full rounded-xl h-11">
                <TabsTrigger value="login" className="rounded-lg">Sign In</TabsTrigger>
                <TabsTrigger value="signup" className="rounded-lg">Sign Up</TabsTrigger>
              </TabsList>

              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label id="login-role-label">Sign in as</Label>
                    <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="login-role-label">
                      {[
                        { role: "job_seeker" as const, icon: GraduationCap, label: "Job Seeker" },
                        { role: "employer" as const, icon: Briefcase, label: "Employer" },
                        { role: "admin" as const, icon: Shield, label: "Admin" },
                      ].map((option) => (
                        <button
                          key={option.role}
                          type="button"
                          aria-pressed={loginRole === option.role}
                          onClick={() => setLoginRole(option.role)}
                          className={roleButtonClass(loginRole === option.role)}
                        >
                          <option.icon className={`h-5 w-5 ${loginRole === option.role ? "text-primary" : "text-muted-foreground"}`} aria-hidden="true" />
                          <span className={`text-xs font-medium ${loginRole === option.role ? "text-primary" : "text-muted-foreground"}`}>
                            {option.label}
                          </span>
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {loginRole === "admin"
                        ? "Enter the admin access code to sign in."
                        : loginRole === "employer"
                          ? "Employers need the M-Ploy access code plus their email and password."
                          : "Sign in with your registered email and password."}
                    </p>
                  </div>
                  {loginRole === "admin" ? (
                    <div className="space-y-2">
                      <Label htmlFor="admin-code">Admin Access Code</Label>
                      <Input id="admin-code" type="password" autoComplete="off" placeholder="Enter admin access code" className="rounded-xl h-11" value={adminCode} onChange={(e) => setAdminCode(e.target.value)} required />
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="login-email">Email</Label>
                        <Input id="login-email" type="email" autoComplete="email" placeholder="you@example.com" className="rounded-xl h-11" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} required />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="login-password">Password</Label>
                        <Input id="login-password" type="password" autoComplete="current-password" placeholder="••••••••" className="rounded-xl h-11" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required />
                      </div>
                      {loginRole === "employer" && (
                        <div className="space-y-2">
                          <Label htmlFor="login-employer-code" className="flex items-center gap-1.5">
                            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" /> Employer Access Code
                          </Label>
                          <Input id="login-employer-code" type="password" autoComplete="off" placeholder="M-Ploy employer code" className="rounded-xl h-11" value={loginEmployerCode} onChange={(e) => setLoginEmployerCode(e.target.value)} required />
                        </div>
                      )}
                    </>
                  )}
                  <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground rounded-xl h-11 font-semibold" disabled={loading}>
                    {loading ? "Signing in..." : "Sign In"}
                    {!loading && <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />}
                  </Button>
                  {loginRole !== "admin" && (
                    <button type="button" onClick={handleForgotPassword} className="w-full text-center text-sm text-primary hover:underline pt-1">
                      Forgot your password?
                    </button>
                  )}
                  {loginRole !== "admin" && <GoogleButton label="Continue with Google" />}
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form onSubmit={handleSignup} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-name">Full Name</Label>
                    <Input id="signup-name" autoComplete="name" placeholder="John Doe" className="rounded-xl h-11" value={signupName} onChange={(e) => setSignupName(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input id="signup-email" type="email" autoComplete="email" placeholder="you@example.com" className="rounded-xl h-11" value={signupEmail} onChange={(e) => setSignupEmail(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password</Label>
                    <Input id="signup-password" type="password" autoComplete="new-password" placeholder="At least 8 characters" className="rounded-xl h-11" value={signupPassword} onChange={(e) => setSignupPassword(e.target.value)} required />
                  </div>

                  <div className="space-y-2">
                    <Label id="signup-role-label">I am a...</Label>
                    <div className="grid grid-cols-2 gap-2" role="group" aria-labelledby="signup-role-label">
                      {[
                        { role: "job_seeker" as const, icon: GraduationCap, label: "Job Seeker" },
                        { role: "employer" as const, icon: Briefcase, label: "Employer" },
                      ].map((option) => (
                        <button
                          key={option.role}
                          type="button"
                          aria-pressed={signupRole === option.role}
                          onClick={() => setSignupRole(option.role)}
                          className={roleButtonClass(signupRole === option.role)}
                        >
                          <option.icon className={`h-5 w-5 ${signupRole === option.role ? "text-primary" : "text-muted-foreground"}`} aria-hidden="true" />
                          <span className={`text-xs font-medium ${signupRole === option.role ? "text-primary" : "text-muted-foreground"}`}>
                            {option.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground">
                    One login, multiple roles: the same email can be a job seeker, an
                    employer and a seller. Already have an account? Sign in and add
                    the extra role from your Profile — no second account needed.
                  </p>
                  {signupRole === "employer" && (
                    <div className="space-y-2">
                      <Label htmlFor="signup-employer-code" className="flex items-center gap-1.5">
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" /> Employer Access Code
                      </Label>
                      <Input id="signup-employer-code" type="password" autoComplete="off" placeholder="Enter M-Ploy employer code" className="rounded-xl h-11" value={signupEmployerCode} onChange={(e) => setSignupEmployerCode(e.target.value)} required />
                      <p className="text-[11px] text-muted-foreground">
                        Employer signups require a verified access code from M-Ploy to prevent fraudulent postings.
                      </p>
                    </div>
                  )}

                  <div className="flex items-start gap-2.5">
                    <input
                      id="signup-terms"
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      required
                      className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                    />
                    <Label htmlFor="signup-terms" className="text-xs leading-relaxed text-muted-foreground font-normal">
                      I confirm I am 16 or older and I agree to the{" "}
                      <Link to="/terms" className="text-primary hover:underline">Terms of Service</Link>{" "}
                      and{" "}
                      <Link to="/privacy" className="text-primary hover:underline">Privacy Policy</Link>.
                      Accounts are for adults; younger learners use M-Ploy Kids with a parent or guardian.
                    </Label>
                  </div>

                  <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground rounded-xl h-11 font-semibold" disabled={loading || !acceptedTerms}>
                    {loading ? "Creating account..." : "Create Account"}
                  </Button>

                  {signupRole !== "employer" && <GoogleButton label="Sign up with Google" />}
                </form>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Auth;
