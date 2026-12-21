import { motion } from "framer-motion";
import btlLogo from "@/assets/partner-btl.png";
import kenyaSealLogo from "@/assets/partner-kenya-seal.png";

const TrustedBySection = () => (
  <section className="py-16 bg-card border-y border-border relative overflow-hidden">
    <div className="container mx-auto px-4">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="text-center mb-10"
      >
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-[0.2em] mb-1">
          In Partnership With
        </p>
        <p className="text-sm text-muted-foreground">
          M-Ploy was founded by Cavin Apodo, its Founder & CEO.
        </p>
      </motion.div>

      <div className="flex flex-wrap items-stretch justify-center gap-4 sm:gap-8">
      <motion.a
        href="https://www.president.go.ke/"
        target="_blank"
        rel="noopener noreferrer"
        initial={{ opacity: 0, scale: 0.9 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="flex flex-col items-center gap-3 p-3 sm:p-6 rounded-2xl hover:bg-muted/50 transition-all duration-300 group w-full max-w-[240px] sm:max-w-sm"
      >
        <div className="aspect-square w-full max-w-[180px] sm:max-w-[220px] flex items-center justify-center">
          <img
            src={kenyaSealLogo}
            alt="Republic of Kenya coat of arms"
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
            loading="lazy" decoding="async"
          />
        </div>
        <p className="text-xs font-semibold text-muted-foreground text-center leading-tight group-hover:text-foreground transition-colors">
          Republic of Kenya
        </p>
      </motion.a>
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="flex flex-col items-center gap-3 p-3 sm:p-6 rounded-2xl hover:bg-muted/50 transition-all duration-300 group w-full max-w-[240px] sm:max-w-sm"
      >
        <div className="aspect-square w-full max-w-[180px] sm:max-w-[220px] flex items-center justify-center">
          <img
            src={btlLogo}
            alt="BTL (Be The Leader) logo"
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
            loading="lazy" decoding="async"
          />
        </div>
        <p className="text-xs font-semibold text-muted-foreground text-center leading-tight group-hover:text-foreground transition-colors">
          BTL (Be The Leader)
        </p>
      </motion.div>
      </div>
    </div>
  </section>
);

export default TrustedBySection;
