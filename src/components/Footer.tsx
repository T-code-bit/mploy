import { Link } from "react-router-dom";
import { ArrowUpRight, Loader2, MapPin, Phone, Mail } from "lucide-react";
import mployLogo from "@/assets/mploy-logo.png";
import btlLogo from "@/assets/partner-btl.png";
import kenyaSealLogo from "@/assets/partner-kenya-seal.png";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { FestiveFooterGreeting, FestiveLights } from "@/components/FestiveSeason";
import SocialLinks from "@/components/SocialLinks";

const Footer = () => {
  const [email, setEmail] = useState("");
  const [subscribing, setSubscribing] = useState(false);

  const handleSubscribe = async () => {
    if (!email || !email.includes("@")) {
      toast.error("Please enter a valid email");
      return;
    }
    setSubscribing(true);
    const { error } = await supabase.from("newsletter_subscribers").insert({ email });
    if (error) {
      if (error.code === "23505") {
        toast.info("You're already subscribed!");
      } else {
        toast.error("Failed to subscribe. Please try again.");
      }
    } else {
      toast.success("Subscribed! You'll receive career tips and updates.");
    }
    setEmail("");
    setSubscribing(false);
  };

  return (
    <footer data-website-chrome className="relative border-t border-border bg-card">
      <FestiveLights className="festive-lights-top" />
      <div className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-2 md:grid-cols-12 gap-8">
          <div className="col-span-2 md:col-span-4">
            <Link to="/" className="flex items-center gap-2.5 mb-4">
              <img src={mployLogo} alt="M-Ploy logo" className="h-12 w-auto max-w-[160px] object-contain mix-blend-multiply" />
            </Link>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mb-6">
              The trusted bridge between talent and opportunity. Verified careers. Optimized skills. Total readiness.
            </p>
            <SocialLinks />
          </div>

          <div className="md:col-span-2">
            <h4 className="font-display font-semibold text-foreground mb-4 text-sm">Platform</h4>
            <div className="flex flex-col gap-3">
              {[
                { label: "Job Board", href: "/jobs" },
                { label: "CV Builder", href: "/cv-builder" },
                { label: "Academy", href: "/academy" },
                { label: "Kids Hub", href: "/kids" },
                { label: "Marketplace", href: "/shop" },
                { label: "Sell on M-Ploy", href: "/sell" },
                { label: "Events", href: "/events" },
                { label: "Sponsor Training & Events", href: "/sponsors" },
                { label: "Jobs by County", href: "/counties" },
                { label: "AI Mock Interview", href: "/mock-interview" },
                { label: "Family Account", href: "/family" },
                { label: "Success Wall", href: "/success" },
                { label: "Dashboard", href: "/dashboard" },
                { label: "Get the M-Ploy App", href: "/download" },
              ].map((link) => (
                <Link key={link.href} to={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 group">
                  {link.label}
                  <ArrowUpRight className="h-3 w-3 opacity-0 -translate-y-0.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all" />
                </Link>
              ))}
            </div>
          </div>

          <div className="md:col-span-2">
            <h4 className="font-display font-semibold text-foreground mb-4 text-sm">Job Seekers</h4>
            <div className="flex flex-col gap-3">
              {[
                { label: "Browse Jobs", href: "/jobs" },
                { label: "Build Your CV", href: "/cv-builder" },
                { label: "My Applications", href: "/dashboard" },
                { label: "My Profile", href: "/profile" },
              ].map((link) => (
                <Link key={link.label} to={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 group">
                  {link.label}
                  <ArrowUpRight className="h-3 w-3 opacity-0 -translate-y-0.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all" />
                </Link>
              ))}
            </div>
          </div>

          <div className="md:col-span-2">
            <h4 className="font-display font-semibold text-foreground mb-4 text-sm">For Employers</h4>
            <div className="flex flex-col gap-3">
              {[
                { label: "Post a Job", href: "/employer" },
                { label: "Talent Pool", href: "/employer" },
                { label: "Verified Employers", href: "/employers" },
                { label: "Pricing", href: "/#pricing" },
              ].map((link) => (
                <Link key={link.label} to={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 group">
                  {link.label}
                  <ArrowUpRight className="h-3 w-3 opacity-0 -translate-y-0.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all" />
                </Link>
              ))}
            </div>
          </div>

          <div className="md:col-span-2">
            <h4 className="font-display font-semibold text-foreground mb-4 text-sm">Company</h4>
            <div className="flex flex-col gap-3">
              {[
                { label: "About", href: "/about" },
                { label: "Reviews", href: "/reviews" },
                { label: "Contact", href: "/#contact" },
                { label: "Privacy", href: "/privacy" },
                { label: "Terms", href: "/terms" },
                { label: "Cookies", href: "/cookies" },
              ].map((link) => (
                <Link key={link.label} to={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 group">
                  {link.label}
                  <ArrowUpRight className="h-3 w-3 opacity-0 -translate-y-0.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all" />
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div id="newsletter" className="mt-12 scroll-mt-24 pt-8 border-t border-border">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <h4 className="font-display font-semibold text-foreground mb-1">Stay Updated</h4>
              <p className="text-sm text-muted-foreground">Get the latest job tips, career advice, and platform updates.</p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <input
                placeholder="Enter your email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSubscribe()}
                className="flex-1 sm:w-64 h-11 rounded-xl border border-input bg-background px-4 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <Button onClick={handleSubscribe} disabled={subscribing} className="bg-gradient-primary text-primary-foreground rounded-xl h-11 px-5 font-semibold">
                {subscribing ? <Loader2 className="h-4 w-4 animate-spin" /> : "Subscribe"}
              </Button>
            </div>
          </div>
        </div>

        {/* Partners / Trusted By */}
        <div className="border-t border-border mt-8 pt-8">
          <p className="text-center text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-6">
            In Partnership With
          </p>
          <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-12">
            <a href="https://www.president.go.ke/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 opacity-80 hover:opacity-100 transition-opacity">
              <img src={kenyaSealLogo} alt="Republic of Kenya" className="h-14 w-14 sm:h-16 sm:w-16 md:h-20 md:w-20 object-contain" />
              <div className="hidden sm:block">
                <span className="block text-sm font-semibold text-foreground leading-tight">Republic of Kenya</span>
                <span className="block text-xs text-muted-foreground leading-tight">Government of Kenya</span>
              </div>
            </a>
            <div className="flex items-center gap-3 opacity-80 hover:opacity-100 transition-opacity">
              <img src={btlLogo} alt="BTL - Be The Leader" className="h-16 w-16 sm:h-20 sm:w-20 md:h-24 md:w-24 object-contain" />
              <div className="hidden sm:block">
                <span className="block text-sm font-semibold text-foreground leading-tight">BTL</span>
                <span className="block text-xs text-muted-foreground leading-tight">Be The Leader</span>
              </div>
            </div>
          </div>
        </div>

        {/* Contact bar */}
        <div className="border-t border-border mt-8 pt-6 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-4 sm:gap-8 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-primary" /> Nairobi, Kenya</span>
          <span className="flex items-center gap-1.5">Mon–Fri 8:00 AM – 5:00 PM (EAT)</span>
          <a href="tel:+254793264418" className="flex items-center gap-1.5 hover:text-foreground transition-colors"><Phone className="h-3.5 w-3.5 text-primary" /> +254 793 264 418</a>
          <a href="mailto:info@go-mploy.com" className="flex items-center gap-1.5 hover:text-foreground transition-colors"><Mail className="h-3.5 w-3.5 text-primary" /> info@go-mploy.com</a>
        </div>

        <FestiveFooterGreeting className="mt-8" />

        {/* Bottom bar */}
        <div className="border-t border-border mt-6 pt-6 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} M-Ploy. All rights reserved.</p>
            <a href="https://tribaltechnexus.co.ke" target="_blank" rel="noopener noreferrer" aria-label="Technology by Tribal Tech Nexus (opens in a new tab)" className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/5 px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-sm transition hover:border-primary/50 hover:bg-primary/10 hover:text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
              Technology by Tribal Tech Nexus
              <ArrowUpRight className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            </a>
          </div>
          <div className="flex gap-6">
            {[
              { label: "Terms", href: "/terms" },
              { label: "Privacy", href: "/privacy" },
              { label: "Cookies", href: "/cookies" },
            ].map((link) => (
              <Link key={link.label} to={link.href} className="text-xs text-muted-foreground hover:text-foreground transition-colors">{link.label}</Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
