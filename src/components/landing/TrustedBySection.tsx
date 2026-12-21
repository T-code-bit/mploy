import { motion } from "framer-motion";
import btlLogo from "@/assets/partner-btl.png";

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
          Founded by Be The Leader (BTL)
        </p>
        <p className="text-sm text-muted-foreground">
          M-Ploy was founded by Cavin Apodo, CEO at Be The Leader (BTL).
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="flex flex-col items-center gap-3 p-3 sm:p-6 rounded-2xl hover:bg-muted/50 transition-all duration-300 group max-w-sm mx-auto"
      >
        <div className="aspect-square w-full max-w-[180px] sm:max-w-[220px] flex items-center justify-center">
          <img
            src={btlLogo}
            alt="BTL (Be The Leader) logo"
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        </div>
        <p className="text-xs font-semibold text-muted-foreground text-center leading-tight group-hover:text-foreground transition-colors">
          BTL (Be The Leader)
        </p>
      </motion.div>
    </div>
  </section>
);

export default TrustedBySection;
