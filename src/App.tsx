import { Suspense, lazy, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { KidsModeProvider } from "@/contexts/KidsModeContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import CookieConsent from "@/components/CookieConsent";
import BackToTop from "@/components/BackToTop";
import ScrollToTop from "@/components/ScrollToTop";
import CareerCoachChatbot from "@/components/CareerCoachChatbot";
import PromoBanners from "@/components/PromoBanners";
import AppDownloadBanner from "@/components/AppDownloadBanner";
import { BirthdayConfetti } from "@/components/BirthdayCelebration";

// Route-level code splitting: every page loads on demand.
const Index = lazy(() => import("./pages/Index"));
const Jobs = lazy(() => import("./pages/Jobs"));
const CVBuilder = lazy(() => import("./pages/CVBuilder"));
const Academy = lazy(() => import("./pages/Academy"));
const AcademyCourse = lazy(() => import("./pages/AcademyCourse"));
const AcademyLesson = lazy(() => import("./pages/AcademyLesson"));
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
const Events = lazy(() => import("./pages/Events"));
const EventDetail = lazy(() => import("./pages/EventDetail"));
const DownloadPage = lazy(() => import("./pages/Download"));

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
  return (
    <>
      <CookieConsent />
      {!isKids && <BackToTop />}
      {!isKids && <CareerCoachChatbot />}
      {!isKids && !isAdmin && <PromoBanners />}
      {!isKids && !isAdmin && <AppDownloadBanner />}
    </>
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
          <HashScroll />
          <BirthdayConfetti />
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
              <Route path="/academy" element={<Academy />} />
              <Route path="/academy/:courseId" element={<AcademyCourse />} />
              <Route path="/academy/:courseId/:lessonId" element={<AcademyLesson />} />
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
              <Route path="/events" element={<Events />} />
              <Route path="/events/:slug" element={<EventDetail />} />
              <Route path="/shop" element={<Shop />} />
              <Route path="/seller/register" element={<SellerRegister />} />
              <Route path="/seller/dashboard" element={
                <ProtectedRoute><SellerDashboard /></ProtectedRoute>
              } />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <AdultChrome />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
