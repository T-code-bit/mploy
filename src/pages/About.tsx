import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { motion } from "framer-motion";
import { ShieldCheck, Globe, Users, Target, Heart, Zap } from "lucide-react";
import aboutTeamImg from "@/assets/about-team.jpg";
import teamCavin from "@/assets/team-cavin.jpg";
import teamPhinnaline from "@/assets/team-phinnaline.jpg";
import teamBrian from "@/assets/team-brian.jpg";
import ContactDevelopers from "@/components/app/ContactDevelopers";
import usePageTitle from "@/hooks/usePageTitle";

const values = [
  { icon: ShieldCheck, title: "Trust & Verification", description: "Listings are reviewed before publishing and verified ones carry a badge, so you can check before you apply. We also teach scam-spotting in the Academy." },
  { icon: Globe, title: "Kenya First", description: "Built in Nairobi for Kenyan job seekers and employers, with pricing and payments that work locally." },
  { icon: Users, title: "Community First", description: "We build for the job seeker: clear listings, honest pricing and tools that show their working." },
  { icon: Target, title: "Results-Driven", description: "We measure ourselves on applications tracked, lessons completed and listings reviewed — and we publish only numbers we can evidence." },
  { icon: Heart, title: "Empowerment", description: "We believe everyone deserves access to quality career tools, regardless of background or location." },
  { icon: Zap, title: "Innovation", description: "Practical tools — ATS CV scoring, application tracking and self-paced lessons — improved from user feedback." },
];

const team = [
  { name: "Cavin Apodo", role: "Founder & CEO", bio: "Founder & CEO of M-Ploy, leading the mission to connect Kenyan talent with reviewed career opportunities.", image: teamCavin },
  { name: "Phinnaline Achieng", role: "Product Manager", bio: "Product leader shaping every M-Ploy experience — from job discovery to CV building — with a relentless focus on the user.", image: teamPhinnaline },
  { name: "Brian O. Olela", role: "Chief Technology Officer & Lead Software Engineer", bio: "Architect of the M-Ploy platform, building the systems behind job listings, CV tools and the Academy.", image: teamBrian },
];

const About = () => {
  usePageTitle("About Us", { description: "M-Ploy is a Kenyan career platform founded in Nairobi by Cavin Apodo, Founder & CEO of M-Ploy: reviewed job listings, ATS CV tools and the Ready-to-Work Academy.", path: "/about" });
  return (
    <div className="min-h-screen bg-background">
    <Navbar />
    <div className="pt-8 pb-16">
      <div className="container mx-auto px-4">
        {/* Hero */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/8 mb-5">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">About M-Ploy</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-foreground tracking-tight mb-5">
            The Trusted Bridge Between <span className="text-gradient-primary">Talent & Opportunity</span>
          </h1>
          <p className="text-muted-foreground text-lg leading-relaxed">
            Founded in Nairobi in 2026, M-Ploy was born from a simple frustration: Kenyan job seekers deserved better. Too many fake listings, too many rejection black holes, too little support. We built the platform we wished existed — reviewed job listings, ATS-optimized CVs, and employability training, all in one place.
          </p>
        </motion.div>

        {/* Team Image Banner */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="max-w-5xl mx-auto mb-20 rounded-3xl overflow-hidden shadow-xl border border-border"
        >
          <img
            src={aboutTeamImg}
            alt="M-Ploy team collaborating in a modern Nairobi office"
            className="w-full h-[300px] sm:h-[400px] object-cover"
            loading="lazy"
          />
        </motion.div>

        {/* Mission */}
        <div className="grid md:grid-cols-2 gap-8 mb-20 max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="bg-card rounded-2xl border border-border p-8 shadow-card">
            <h3 className="font-display text-2xl font-bold text-card-foreground mb-3">Our Mission</h3>
            <p className="text-muted-foreground leading-relaxed">
              To widen career access by giving every job seeker — from fresh graduates to seasoned professionals — reviewed opportunities, practical tools, and skills that employers ask for.
            </p>
          </motion.div>
          <motion.div initial={{ opacity: 0, x: 20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="bg-card rounded-2xl border border-border p-8 shadow-card">
            <h3 className="font-display text-2xl font-bold text-card-foreground mb-3">Our Vision</h3>
            <p className="text-muted-foreground leading-relaxed">
              A Kenya where talent is matched to opportunity based on skill and potential — not connections or luck — and where hiring is transparent for both sides.
            </p>
          </motion.div>
        </div>

        {/* Values */}
        <div className="mb-20">
          <h2 className="font-display text-3xl font-bold text-foreground text-center mb-10 tracking-tight">What We Stand For</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 max-w-5xl mx-auto">
            {values.map((v, i) => (
              <motion.div key={v.title} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} className="bg-card rounded-2xl border border-border p-6 shadow-card hover:shadow-lg transition-all hover:-translate-y-0.5">
                <div className="inline-flex p-3 rounded-xl bg-primary/10 text-primary mb-4">
                  <v.icon className="h-5 w-5" />
                </div>
                <h4 className="font-display font-semibold text-card-foreground mb-2">{v.title}</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">{v.description}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Target Market */}
        <div className="mb-20">
          <h2 className="font-display text-3xl font-bold text-foreground text-center mb-10 tracking-tight">Who We Serve</h2>
          <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            <motion.div initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="bg-card rounded-2xl border border-border p-8 shadow-card">
              <h3 className="font-display text-xl font-bold text-card-foreground mb-4">Primary Market</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary" />University & TVET graduates</li>
                <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Young professionals</li>
                <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Entry-level job seekers</li>
                <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Career changers</li>
              </ul>
            </motion.div>
            <motion.div initial={{ opacity: 0, x: 20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="bg-card rounded-2xl border border-border p-8 shadow-card">
              <h3 className="font-display text-xl font-bold text-card-foreground mb-4">Secondary Market</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-secondary" />Employers & recruitment agencies</li>
                <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-secondary" />SMEs seeking affordable recruitment</li>
                <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-secondary" />Organizations seeking trained entry-level talent</li>
              </ul>
            </motion.div>
          </div>
        </div>

        {/* Institutional Partnerships */}
        <div className="mb-20">
          <h2 className="font-display text-3xl font-bold text-foreground text-center mb-4 tracking-tight">Partner With Us</h2>
          <p className="text-muted-foreground text-center max-w-2xl mx-auto mb-10">We welcome partnership enquiries from institutions that want to offer the Academy to graduating students or support youth employment. Talk to us about what a partnership could look like.</p>
          <div className="grid sm:grid-cols-3 gap-5 max-w-4xl mx-auto">
            {[
              { title: "Universities & TVETs", desc: "Employability training for graduating student programs." },
              { title: "Training Institutions", desc: "Platform access to supplement career development curricula." },
              { title: "NGOs & Development Orgs", desc: "Youth employment and workforce readiness initiatives." },
            ].map((p, i) => (
              <motion.div key={p.title} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} className="bg-card rounded-2xl border border-border p-6 shadow-card text-center hover:shadow-lg transition-all hover:-translate-y-0.5">
                <h4 className="font-display font-semibold text-card-foreground mb-2">{p.title}</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">{p.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Team */}
        <div className="mb-20">
          <h2 className="font-display text-3xl font-bold text-foreground text-center mb-10 tracking-tight">Meet the Team</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {team.map((t, i) => (
              <motion.div key={t.name} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} className="bg-card rounded-2xl border border-border p-6 shadow-card text-center hover:shadow-lg transition-all hover:-translate-y-0.5">
                <div className="h-28 w-28 rounded-2xl overflow-hidden mx-auto mb-4 ring-2 ring-primary/20 shadow-md">
                  <img src={t.image} alt={t.name} className="w-full h-full object-cover" loading="lazy" />
                </div>
                <h4 className="font-display font-semibold text-card-foreground">{t.name}</h4>
                <p className="text-xs text-primary font-semibold mb-2">{t.role}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{t.bio}</p>
              </motion.div>
            ))}
          </div>
        </div>

        <p className="mb-20 text-center text-sm text-muted-foreground">
          Platform technology led by Brian Olela, CTO, through{" "}
          <a href="https://tribaltechnexus.co.ke" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
            Tribal Tech Nexus
          </a>
          .
        </p>

        <div className="max-w-2xl mx-auto mb-20"><ContactDevelopers /></div>

        {/* Stats */}
        <div className="bg-hero rounded-3xl p-10 max-w-4xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              { value: "8", label: "Academy Courses" },
              { value: "Reviewed", label: "Listings checked before publishing" },
              { value: "Nairobi", label: "Founded & based in Kenya" },
              { value: "ATS", label: "CV score reports" },
            ].map((s) => (
              <div key={s.label}>
                <p className="font-display text-3xl font-bold text-primary-foreground">{s.value}</p>
                <p className="text-xs text-primary-foreground/50 mt-1">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
    <Footer />
  </div>
  );
};

export default About;
