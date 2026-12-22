import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HeroSection from "@/components/landing/HeroSection";
import TrustedBySection from "@/components/landing/TrustedBySection";
import ProblemSection from "@/components/landing/ProblemSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import VideoShowcaseSection from "@/components/landing/VideoShowcaseSection";
import ValuePropositionSection from "@/components/landing/ValuePropositionSection";
import ImpactSection from "@/components/landing/ImpactSection";
import TestimonialsSection from "@/components/landing/TestimonialsSection";
import PricingSection from "@/components/landing/PricingSection";
import ContactSection from "@/components/landing/ContactSection";
import CTASection from "@/components/landing/CTASection";
import AppSection from "@/components/landing/AppSection";
import { BookStrip } from "@/components/PromoBanners";
import usePageTitle from "@/hooks/usePageTitle";
import useBirthdayCelebration from "@/hooks/useBirthdayCelebration";
import BirthdayCelebration from "@/components/BirthdayCelebration";
import SwipeHero from "@/components/SwipeHero";
import { UniquenessSection } from "@/components/uniqueness/UniquenessSection";
import { EmployerSpotlightSection } from "@/components/uniqueness/EmployerSpotlight";
import { isAppMode } from "@/lib/app-shell";
import AppHome from "@/pages/app/AppHome";

const Index = () => {
  usePageTitle("", { description: "M-Ploy is a Kenyan career platform: job listings reviewed before publishing, an ATS CV builder, application tracking, employer tools, the Ready-to-Work Academy, M-Ploy Kids and a marketplace.", path: "/" });
  const birthdayActive = useBirthdayCelebration();
  if (isAppMode()) return <AppHome />;
  return (
  <div className="min-h-screen">
    <Navbar overlay />
    {birthdayActive ? <SwipeHero /> : <HeroSection />}
    <TrustedBySection />
    <BookStrip />
    <ProblemSection />
    <FeaturesSection />
    <UniquenessSection />
    <EmployerSpotlightSection />
    <VideoShowcaseSection />
    <ValuePropositionSection />
    <HowItWorksSection />
    <ImpactSection />
    <TestimonialsSection />
    <PricingSection />
    <ContactSection />
    <AppSection />
    <CTASection />
    <Footer />
  </div>
  );
};

export default Index;
