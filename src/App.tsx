import { Suspense, lazy, useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { KidsModeProvider } from "@/contexts/KidsModeContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import ScrollToTop from "@/components/ScrollToTop";
import { AppShellBottomSpacer } from "@/components/app/AppShell";
import AppLock from "@/components/app/AppLock";
import { isAppMode } from "@/lib/app-shell";
import { robotsMetaForRoute } from "@/lib/seo";

// Non-critical chrome loads on demand so the auth/first paint bundle stays
// light on mobile data (signup speed).
const CookieConsent = lazy(() => import("@/components/CookieConsent"));
const BackToTop = lazy(() => import("@/components/BackToTop"));
const PromoBanners = lazy(() => import("@/components/PromoBanners"));
const AppDownloadBanner = lazy(() => import("@/components/AppDownloadBanner"));
const AppShell = lazy(() => import("@/components/app/AppShell"));
const BirthdayConfetti = lazy(() =>
  import("@/components/BirthdayCelebration").then((m) => ({ default: m.BirthdayConfetti })),
);

// Route-level code splitting: every page loads on demand.
const Index = lazy(() => import("./pages/Index"));
const Jobs = lazy(() => import("./pages/Jobs"));
const CVBuilder = lazy(() => import("./pages/CVBuilder"));
const Checkout = lazy(() => import("./pages/Checkout"));
const Academy = lazy(() => import("./pages/Academy"));
const AcademyCourse = lazy(() => import("./pages/AcademyCourse"));
const AcademyLesson = lazy(() => import("./pages/AcademyLesson"));
const VerifyCertificate = lazy(() => import("./pages/VerifyCertificate"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Auth = lazy(() => import("./pages/Auth"));
const EmployerPortal = lazy(() => import("./pages/EmployerPortal"));
const About = lazy(() => import("./pages/About"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const Cookies = lazy(() => import("./pages/Cookies"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Profile = lazy(() => import("./pages/Profile"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Admin = lazy(() => import("./pages/Admin"));
const Reviews = lazy(() => import("./pages/Reviews"));
const KidsLayout = lazy(() => import("@/components/kids/KidsLayout"));
const KidsHub = lazy(() => import("@/pages/kids/KidsHub"));
const KidsLearn = lazy(() => import("@/pages/kids/KidsLearn"));
const KidsQuiz = lazy(() => import("@/pages/kids/KidsQuiz"));
const KidsParent = lazy(() => import("@/pages/kids/KidsParent"));
const Shop = lazy(() => import("./pages/Shop"));
const SellerRegister = lazy(() => import("./pages/SellerRegister"));
const SellerDashboard = lazy(() => import("./pages/SellerDashboard"));
const SellerGuide = lazy(() => import("./pages/SellerGuide"));
const Events = lazy(() => import("./pages/Events"));
const Sponsors = lazy(() => import("./pages/Sponsors"));
const EventDetail = lazy(() => import("./pages/EventDetail"));
const DownloadPage = lazy(() => import("./pages/Download"));
const Family = lazy(() => import("./pages/Family"));
const SuccessWall = lazy(() => import("./pages/SuccessWall"));
const Employers = lazy(() => import("./pages/Employers"));
const Counties = lazy(() => import("./pages/Counties"));
const MockInterview = lazy(() => import("./pages/MockInterview"));
const AppSettings = lazy(() => import("./pages/app/AppSettings"));
const AppMore = lazy(() => import("./pages/app/AppMore"));
const AppNotifications = lazy(() => import("./pages/app/Notifications"));

const CareerCoachChatbot = lazy(() => import("@/components/CareerCoachChatbot"));

/** Defer the chatbot bundle until the browser is idle (mobile-light). */
const DeferredChatbot = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const wake = () => { (window as any).__mployCoachPending = true; setReady(true); };
    window.addEventListener("mploy:open-coach", wake);
    const ric = (window as any).requestIdleCallback as ((cb: () => void, o?: object) => number) | undefined;
    if (ric) { const id = ric(() => setReady(true), { timeout: 4000 }); return () => { window.removeEventListener("mploy:open-coach", wake); (window as any).cancelIdleCallback?.(id); }; }
    const t = window.setTimeout(() => setReady(true), 2500);
    return () => { window.removeEventListener("mploy:open-coach", wake); window.clearTimeout(t); };
  }, []);
  return ready ? <Suspense fallback={null}><CareerCoachChatbot /></Suspense> : null;
};


/**
 * App settings stay in the app; the website has its own settings
 * (Profile Settings at /profile). App-only screens visited in a normal
 * browser redirect to their website equivalent instead of rendering
 * app chrome/settings on the website.
 */
const AppOnly = ({ websiteTo, children }: { websiteTo: string; children: React.ReactNode }) =>
  isAppMode() ? <>{children}</> : <Navigate to={websiteTo} replace />;

/** /settings resolves per surface: app settings in the app, website profile settings in a browser. */
const SettingsRedirect = () => <Navigate to={isAppMode() ? "/app/settings" : "/profile"} replace />;

/** Keeps meta robots correct per route: private/app/gated = noindex. */
const RouteRobots = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    let el = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!el) {
      el = document.createElement("meta");
      el.name = "robots";
      document.head.appendChild(el);
    }
    el.content = robotsMetaForRoute(pathname);
  }, [pathname]);
  return null;
};

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-background" role="status" aria-label="Loading page">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
  </div>
);

/** Scroll to the element named by the URL hash (e.g. /#pricing from /jobs). */
const HashScroll = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    // Wait for the lazy route to render (and for ScrollToTop) before scrolling.
    const timers = [50, 300, 800].map((delay) =>
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, delay),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [pathname, hash]);
  return null;
};

/**
 * Adult chrome (promos, career chatbot, back-to-top) is hidden on kids
 * routes; promos are also hidden in the admin console. Cookie consent is
 * kept everywhere so consent can be given/withdrawn on any route.
 */
const AdultChrome = () => {
  const { pathname } = useLocation();
  const isKids = pathname === "/kids" || pathname.startsWith("/kids/");
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  // CV builder is a focus workspace: no app banner, promos or chat
  // bubble competing with the form / sticky mobile actions.
  const isCvBuilder = pathname === "/cv-builder";
  // Auth is a focus form: no promos/banners/chatbot competing for bandwidth
  // or attention while someone is signing up.
  const isAuth = pathname === "/auth" || pathname === "/reset-password";
  return (
    <Suspense fallback={null}>
      <CookieConsent />
      {!isKids && !isCvBuilder && !isAuth && <BackToTop />}
      {!isKids && !isCvBuilder && !isAuth && <DeferredChatbot />}
      {!isKids && !isAdmin && !isCvBuilder && !isAuth && <PromoBanners />}
      {!isKids && !isAdmin && !isCvBuilder && !isAuth && <AppDownloadBanner />}
    </Suspense>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <ScrollToTop />
          <RouteRobots />
          <HashScroll />
          <Suspense fallback={null}><BirthdayConfetti /></Suspense>
          <Suspense fallback={null}><AppShell /></Suspense>
          <AppLock />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/admin" element={
                <ProtectedRoute requiredRole="admin"><Admin /></ProtectedRoute>
              } />
              <Route path="/jobs" element={<Jobs />} />
              <Route path="/cv-builder" element={
                <ProtectedRoute requiredRole="job_seeker"><CVBuilder /></ProtectedRoute>
              } />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/academy" element={<Academy />} />
              <Route path="/academy/:courseId" element={<AcademyCourse />} />
              <Route path="/academy/:courseId/:lessonId" element={<AcademyLesson />} />
              <Route path="/verify/:code" element={<VerifyCertificate />} />
              <Route path="/dashboard" element={
                <ProtectedRoute requiredRole="job_seeker"><Dashboard /></ProtectedRoute>
              } />
              <Route path="/employer" element={
                <ProtectedRoute requiredRole="employer"><EmployerPortal /></ProtectedRoute>
              } />
              <Route path="/profile" element={
                <ProtectedRoute><Profile /></ProtectedRoute>
              } />
              <Route path="/about" element={<About />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/cookies" element={<Cookies />} />
              <Route path="/reviews" element={<Reviews />} />
              <Route
                path="/kids"
                element={
                  <KidsModeProvider>
                    <KidsLayout />
                  </KidsModeProvider>
                }
              >
                <Route index element={<KidsHub />} />
                <Route path="learn/:id" element={<KidsLearn />} />
                <Route path="quiz/:id" element={<KidsQuiz />} />
                <Route path="parent" element={<KidsParent />} />
              </Route>
              <Route path="/download" element={<DownloadPage />} />
              <Route path="/app" element={<DownloadPage />} />
              <Route path="/settings" element={<SettingsRedirect />} />
              <Route path="/app/settings" element={<AppOnly websiteTo="/profile"><AppSettings /></AppOnly>} />
              <Route path="/app/more" element={<AppOnly websiteTo="/"><AppMore /></AppOnly>} />
              <Route path="/app/notifications" element={<AppOnly websiteTo="/dashboard"><AppNotifications /></AppOnly>} />
              <Route path="/family" element={<Family />} />
              <Route path="/success" element={<SuccessWall />} />
              <Route path="/employers" element={<Employers />} />
              <Route path="/counties" element={<Counties />} />
              <Route path="/mock-interview" element={<MockInterview />} />
              <Route path="/events" element={<Events />} />
              <Route path="/sponsors" element={<Sponsors />} />
              <Route path="/events/:slug" element={<EventDetail />} />
              <Route path="/shop" element={<Shop />} />
              <Route path="/sell" element={<SellerGuide />} />
              <Route path="/seller/register" element={<SellerRegister />} />
              <Route path="/seller/dashboard" element={
                <ProtectedRoute><SellerDashboard /></ProtectedRoute>
              } />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <AppShellBottomSpacer />
          <AdultChrome />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
