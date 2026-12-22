import { useState } from "react";
import { Share2, Copy, Check, QrCode } from "lucide-react";
import { toast } from "sonner";
import { shareContent } from "@/lib/notifications";

export const APP_DOWNLOAD_LINK = "https://www.go-mploy.com/download";
export const qrUrl = (data: string, size = 220) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(data)}`;

/** Share the app: native share sheet, copy link, WhatsApp, and a scannable QR. */
const ShareApp = ({ compact = false }: { compact?: boolean }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(APP_DOWNLOAD_LINK);
      setCopied(true);
      toast.success("Download link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copy failed — the link is go-mploy.com/download");
    }
  };
  return (
    <div className={compact ? "" : "rounded-3xl bg-background border border-border p-5 shadow-sm"}>
      <div className="flex items-center gap-4">
        <img
          src={qrUrl(APP_DOWNLOAD_LINK)}
          alt="QR code linking to go-mploy.com/download — scan to install the M-Ploy App"
          width={96} height={96} loading="lazy"
          className="h-24 w-24 rounded-2xl border border-border bg-white p-1 shrink-0"
        />
        <div className="min-w-0">
          <p className="font-display font-bold text-foreground flex items-center gap-1.5">
            <QrCode className="h-4 w-4 text-primary" /> Scan to install
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed mt-1">
            Point another phone&apos;s camera at this code, or share the link below.
            Works on Android, iPhone, Windows and Mac.
          </p>
          <p className="text-xs font-semibold text-primary mt-1.5 break-all">{APP_DOWNLOAD_LINK}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2.5 mt-4">
        <button type="button"
          onClick={() => void shareContent("M-Ploy App", "Verified jobs, CV builder, Academy, Kids and Marketplace — get the M-Ploy App:", APP_DOWNLOAD_LINK).then((ok) => ok && toast.success("Thanks for sharing"))}
          className="rounded-2xl bg-primary text-primary-foreground py-3 text-sm font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform">
          <Share2 className="h-4 w-4" /> Share
        </button>
        <button type="button" onClick={() => void copy()}
          className="rounded-2xl border border-border py-3 text-sm font-semibold text-foreground inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform">
          {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy link"}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`Get the M-Ploy App — verified jobs, CV builder and Academy: ${APP_DOWNLOAD_LINK}`)}`}
          target="_blank" rel="noreferrer"
          className="rounded-2xl bg-[#25D366] text-white py-3 text-sm font-semibold inline-flex items-center justify-center active:scale-[0.98] transition-transform">
          WhatsApp
        </a>
      </div>
    </div>
  );
};

export default ShareApp;
