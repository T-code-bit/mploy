import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import ctaBg from "@/assets/cta-background.jpg";

const CTASection = () => (
  <section className="py-28 relative overflow-hidden">
    {/* Background image with overlay */}
    <div className="absolute inset-0">
      <img src={ctaBg} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />
      <div className="absolute inset-0 bg-foreground/75 backdrop-blur-sm" />
    </div>

    <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] rounded-full bg-primary/12 blur-[120px]" />

    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="container mx-auto px-4 text-center relative z-10"
    >
      <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-primary-foreground mb-5 tracking-tight">
        Ready to Land <span className="text-gradient-accent">Your Next Role?</span>
      </h2>
      <p className="text-primary-foreground/50 max-w-lg mx-auto mb-10 text-lg">
        Browse reviewed job listings, build an ATS-ready CV, and learn with the Ready-to-Work Academy.
      </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link to="/jobs" className="w-full sm:w-auto">
          <Button size="lg" className="w-full bg-gradient-accent text-secondary-foreground font-semibold px-8 rounded-xl h-12 shadow-glow-accent hover:shadow-glow-accent sm:w-auto">
            Explore Jobs <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
        <Link to="/academy" className="w-full sm:w-auto">
          <Button size="lg" variant="outline" className="w-full border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground rounded-xl h-12 sm:w-auto">
            Start Learning
          </Button>
        </Link>
      </div>
    </motion.div>
  </section>
);

export default CTASection;
