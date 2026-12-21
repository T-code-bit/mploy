import { Phone, Mail, Clock, Code2 } from "lucide-react";
import {
  CTO_NAME, CTO_ROLE, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_TEL,
  CONTACT_WHATSAPP_URL, CONTACT_EMAIL, CONTACT_EMAIL_URL, CONTACT_HOURS,
} from "@/lib/contact";
import SocialLinks from "@/components/SocialLinks";

/** "Contact the developers" card — quick inquiries straight to the CTO. */
const ContactDevelopers = ({ className = "" }: { className?: string }) => (
  <section aria-label="Contact the developers" className={`bg-background rounded-3xl border border-border p-5 shadow-sm ${className}`}>
    <div className="flex items-start gap-3">
      <span className="h-11 w-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
        <Code2 className="h-6 w-6" />
      </span>
      <div className="min-w-0">
        <h2 className="font-display font-bold text-foreground">Contact the developers</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Quick inquiry about the app or website? Talk to {CTO_NAME}, our {CTO_ROLE}.
        </p>
        <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" /> {CONTACT_HOURS} · Nairobi, Kenya
        </p>
      </div>
    </div>
    <div className="grid grid-cols-3 gap-2 mt-4">
      <a href={CONTACT_PHONE_TEL} className="flex flex-col items-center gap-1 rounded-2xl bg-primary text-primary-foreground py-3 px-1 text-xs font-semibold active:scale-[0.98] transition-transform">
        <Phone className="h-5 w-5" /> Call
        <span className="font-normal opacity-90 text-[11px]">{CONTACT_PHONE_DISPLAY}</span>
      </a>
      <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-1 rounded-2xl bg-[#25D366] text-white py-3 px-1 text-xs font-semibold active:scale-[0.98] transition-transform">
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true"><path d="M12 0C5.373 0 0 5.373 0 12c0 2.127.557 4.207 1.613 6.038L0 24l6.123-1.605A11.944 11.944 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm5.867 16.9c-.247.693-1.434 1.324-1.958 1.375-.502.05-1.13.24-3.793-.79-3.2-1.273-5.232-4.537-5.39-4.742-.158-.205-1.288-1.714-1.288-3.27 0-1.557.816-2.324 1.106-2.642.29-.318.633-.397.844-.397h.606c.195 0 .456-.073.714.544.263.633.897 2.19.976 2.35.079.158.132.343.026.553-.105.21-.158.343-.316.528-.158.185-.332.412-.474.553-.158.158-.323.332-.14.65.184.317.817 1.35 1.754 2.187 1.205 1.075 2.22 1.41 2.537 1.568.317.158.5.132.685-.079.184-.21.79-.923.999-1.24.21-.316.422-.263.713-.158.29.105 1.845.87 2.163 1.029.317.158.528.237.606.37.079.132.079.766-.168 1.459z"/></svg>
        WhatsApp
        <span className="font-normal opacity-90 text-[11px]">Chat now</span>
      </a>
      <a href={CONTACT_EMAIL_URL} className="flex flex-col items-center gap-1 rounded-2xl border border-border text-foreground py-3 px-1 text-xs font-semibold active:scale-[0.98] transition-transform">
        <Mail className="h-5 w-5 text-primary" /> Email
        <span className="font-normal text-muted-foreground text-[11px] break-all text-center">{CONTACT_EMAIL}</span>
      </a>
    </div>
    <SocialLinks className="mt-4" />
  </section>
);

export default ContactDevelopers;
