import jsPDFImport from "jspdf";
import mployLogoUrl from "@/assets/mploy-logo.png";
import kenyaCoatOfArmsUrl from "@/assets/partner-kenya-seal.png";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const jsPDF: any = (jsPDFImport as any)?.default ?? jsPDFImport;

export interface CertificateData {
  recipientName: string;
  courseTitle: string;
  code: string;
  issuedAt: string;
  sample?: boolean;
}

export const verifyUrl = (code: string) =>
  `https://www.go-mploy.com/verify/${encodeURIComponent(code)}`;

const NAVY: [number, number, number] = [11, 31, 58];
const TEAL: [number, number, number] = [13, 110, 104];
const GOLD: [number, number, number] = [176, 132, 46];
const INK: [number, number, number] = [35, 38, 44];

async function imageDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * Formal portrait A4 certificate in the classic presentation style:
 * M-Ploy logo + Kenyan coat of arms (decorative national motif) at the top,
 * centred serif hierarchy, dual signatories, M-Ploy stamp/seal, unique code
 * and QR verification. Issued by M-Ploy Skills Academy — not a government
 * document.
 */
export async function generateCertificatePdf(cert: CertificateData): Promise<any> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = 210, H = 297, C = W / 2;

  // Ivory ground with a faint guilloche-style lattice
  doc.setFillColor(253, 251, 244); doc.rect(0, 0, W, H, "F");
  doc.setDrawColor(226, 238, 234); doc.setLineWidth(0.16);
  for (let x = -H; x < W + H; x += 8) { doc.line(x, 0, x + H, H); doc.line(x + H, 0, x, H); }

  // Formal triple border with corner ornaments
  doc.setDrawColor(...NAVY); doc.setLineWidth(1.5); doc.rect(7, 7, W - 14, H - 14);
  doc.setDrawColor(...GOLD); doc.setLineWidth(0.55); doc.rect(9.6, 9.6, W - 19.2, H - 19.2);
  doc.setDrawColor(...TEAL); doc.setLineWidth(0.3); doc.rect(11.4, 11.4, W - 22.8, H - 22.8);
  const corner = (x: number, y: number, sx: number, sy: number) => {
    doc.setDrawColor(...GOLD); doc.setLineWidth(0.8);
    doc.line(x, y + 13 * sy, x, y); doc.line(x, y, x + 13 * sx, y);
    doc.setFillColor(...GOLD); doc.circle(x + 4.6 * sx, y + 4.6 * sy, 1.15, "F");
    doc.setDrawColor(...TEAL); doc.setLineWidth(0.35);
    doc.line(x + 2.4 * sx, y + 10.5 * sy, x + 2.4 * sx, y + 2.4 * sy);
    doc.line(x + 2.4 * sx, y + 2.4 * sy, x + 10.5 * sx, y + 2.4 * sy);
  };
  corner(15, 15, 1, 1); corner(W - 15, 15, -1, 1);
  corner(15, H - 15, 1, -1); corner(W - 15, H - 15, -1, -1);

  // Kenyan flag ribbon under the top border (black / red / green with gold)
  const ribbonY = 67.5, ribbonW = 62, ribbonX = C - ribbonW / 2;
  doc.setFillColor(20, 20, 20); doc.rect(ribbonX, ribbonY, ribbonW / 3, 1.5, "F");
  doc.setFillColor(178, 34, 52); doc.rect(ribbonX + ribbonW / 3, ribbonY, ribbonW / 3, 1.5, "F");
  doc.setFillColor(0, 107, 63); doc.rect(ribbonX + (2 * ribbonW) / 3, ribbonY, ribbonW / 3, 1.5, "F");
  doc.setFillColor(...GOLD); doc.rect(ribbonX, ribbonY + 1.5, ribbonW, 0.45, "F");

  // Logos: M-Ploy left, Kenyan coat of arms right, seal medallion centre
  const [logo, arms] = await Promise.all([imageDataUrl(mployLogoUrl), imageDataUrl(kenyaCoatOfArmsUrl)]);
  // Matching white plaques for the two logos
  const plaque = (x: number) => {
    doc.setFillColor(255, 255, 255); doc.setDrawColor(...GOLD); doc.setLineWidth(0.45);
    doc.roundedRect(x, 16.5, 42, 29, 2, 2, "FD");
  };
  plaque(18); plaque(W - 60);
  if (logo) {
    // Source logo has wide white padding: clip-zoom to the mark itself.
    doc.saveGraphicsState();
    doc.setDrawColor(255, 255, 255); doc.setLineWidth(0.01);
    doc.rect(19, 17.5, 40, 27); doc.clip(); doc.discardPath();
    doc.addImage(logo, "PNG", 4, 9, 70, 38.2);
    doc.restoreGraphicsState();
  }
  if (arms) doc.addImage(arms, "PNG", W - 53, 18, 28, 26.4);
  // Canva-template medallion: gold coin, graduation cap, laurel wreath
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.72 - i * 0.11) * side + (side < 0 ? Math.PI : 0);
      const lx = C + Math.cos(a) * 15.2, ly = 31 + Math.sin(a) * 15.2;
      doc.setFillColor(176, 132, 46);
      doc.ellipse(lx, ly, 2.6, 1.05, "F");
    }
  }
  doc.setFillColor(212, 175, 55); doc.circle(C, 31, 12.6, "F");
  doc.setFillColor(232, 201, 106); doc.circle(C, 31, 11.2, "F");
  doc.setFillColor(201, 162, 39); doc.circle(C, 31, 9.4, "F");
  doc.setDrawColor(146, 110, 32); doc.setLineWidth(0.5); doc.circle(C, 31, 12.6);
  doc.setLineWidth(0.3); doc.circle(C, 31, 10.2);
  // Graduation cap
  doc.setFillColor(...NAVY);
  doc.triangle(C - 7.5, 28.6, C + 7.5, 28.6, C, 25.4, "F");
  doc.triangle(C - 7.5, 28.6, C + 7.5, 28.6, C, 31.4, "F");
  doc.rect(C - 3.6, 30.2, 7.2, 3.4, "F");
  doc.setDrawColor(...GOLD); doc.setLineWidth(0.55); doc.line(C + 6.8, 28.8, C + 6.8, 33.6);
  doc.setFillColor(...GOLD); doc.circle(C + 6.8, 34.2, 0.85, "F");
  doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(4.6);
  doc.text("M-PLOY ACADEMY", C, 38.6, { align: "center" });

  // Presentation hierarchy (mirrors the classic formal layout)
  doc.setTextColor(...NAVY); doc.setFont("times", "bolditalic"); doc.setFontSize(21);
  doc.text("M-PLOY SKILLS ACADEMY", C, 58, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(110, 110, 110);
  doc.text("Employability Platform  •  Nairobi, Kenya  •  go-mploy.com", C, 64, { align: "center" });

  doc.setFont("times", "italic"); doc.setFontSize(13); doc.setTextColor(...INK);
  doc.text("Presents this", C, 78, { align: "center" });

  doc.setFont("times", "bold"); doc.setFontSize(30); doc.setTextColor(...NAVY);
  doc.text("Certificate of Completion", C, 94, { align: "center" });
  doc.setDrawColor(...GOLD); doc.setLineWidth(0.7); doc.line(C - 34, 99, C + 34, 99);
  doc.setFillColor(...GOLD);
  doc.triangle(C, 97.4, C - 1.8, 99, C, 100.6, "F");
  doc.triangle(C, 97.4, C + 1.8, 99, C, 100.6, "F");

  doc.setFont("times", "italic"); doc.setFontSize(12.5); doc.setTextColor(...INK);
  doc.text("To", C, 110, { align: "center" });

  // Recipient name, large script-style serif, auto-shrunk to fit
  let nameSize = 38;
  doc.setFont("times", "bolditalic");
  while (nameSize > 20) {
    doc.setFontSize(nameSize);
    if (doc.getTextWidth(cert.recipientName) <= W - 44) break;
    nameSize -= 2;
  }
  doc.setTextColor(...TEAL);
  doc.text(cert.recipientName, C, 128, { align: "center" });
  doc.setDrawColor(...GOLD); doc.setLineWidth(0.4); doc.line(C - 52, 133, C + 52, 133);

  const date = new Date(cert.issuedAt).toLocaleDateString("en-KE", {
    day: "numeric", month: "long", year: "numeric",
  });
  doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(...INK);
  const body =
    "For successfully completing the full professional training curriculum of the " +
    `${cert.courseTitle} — all 36 lessons across 8 courses on the Premium programme.`;
  doc.text(doc.splitTextToSize(body, W - 46), C, 145, { align: "center", lineHeightFactor: 1.45 });
  doc.setFont("times", "italic"); doc.setFontSize(10.5); doc.setTextColor(90, 90, 90);
  const focus =
    "Focused on: Career Readiness, CV & Interview Mastery, Workplace Skills, " +
    "and Digital Employability.";
  doc.text(doc.splitTextToSize(focus, W - 52), C, 167, { align: "center", lineHeightFactor: 1.4 });

  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(80, 80, 80);
  doc.text(`Awarded in Nairobi, Kenya, on ${date}`, C, 181, { align: "center" });

  // Stamp / seal, centre
  const cy = 206;
  doc.saveGraphicsState();
  doc.setGState(new doc.GState({ opacity: 0.92 }));
  // Embossed gold seal (Canva template)
  doc.setFillColor(201, 162, 39); doc.circle(C, cy, 19, "F");
  doc.setFillColor(226, 192, 92); doc.circle(C, cy, 17.4, "F");
  doc.setFillColor(240, 216, 138); doc.circle(C, cy, 13.2, "F");
  doc.setDrawColor(146, 110, 32); doc.setLineWidth(0.7); doc.circle(C, cy, 19);
  doc.setLineWidth(0.4); doc.circle(C, cy, 15.8);
  doc.setLineWidth(0.3); doc.circle(C, cy, 12.6);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    doc.setFillColor(...GOLD);
    doc.circle(C + Math.cos(a) * 14.5, cy + Math.sin(a) * 14.5, 0.45, "F");
  }
  doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(11);
  doc.text("M-PLOY", C, cy - 3.4, { align: "center" });
  doc.setFontSize(6); doc.text("SKILLS ACADEMY", C, cy + 0.8, { align: "center" });
  doc.setFontSize(6.2); doc.text("★ VERIFIED ★", C, cy + 5, { align: "center" });
  doc.setFontSize(5.4); doc.text("NAIROBI • KENYA", C, cy + 9, { align: "center" });
  doc.restoreGraphicsState();

  // Dual signatories, as on the reference certificate
  const sig = (x: number, name: string, title: string, org: string) => {
    doc.setFont("times", "italic"); doc.setFontSize(19); doc.setTextColor(...NAVY);
    doc.text(name, x, 236, { align: "center" });
    doc.setDrawColor(...INK); doc.setLineWidth(0.45); doc.line(x - 31, 240, x + 31, 240);
    doc.setFont("times", "bold"); doc.setFontSize(11.5); doc.setTextColor(...NAVY);
    doc.text(name, x, 246.5, { align: "center" });
    doc.setFont("times", "normal"); doc.setFontSize(10); doc.setTextColor(...TEAL);
    doc.text(title, x, 251.5, { align: "center" });
    doc.setFontSize(9); doc.setTextColor(100, 100, 100);
    doc.text(org, x, 256, { align: "center" });
  };
  sig(52, "Cavin Apodo", "Founder & Chief Executive Officer", "M-Ploy");
  sig(W - 52, "Brian Olela", "Chief Technology Officer", "M-Ploy");

  // Certificate number, verification + QR
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...NAVY);
  doc.text(`Certificate No. ${cert.code}`, C, 268, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(7.8); doc.setTextColor(105, 105, 105);
  doc.text(
    `Verify authenticity at go-mploy.com/verify/${cert.code}  •  Stop Searching. Start Getting Hired.`,
    C, 273, { align: "center" },
  );
  try {
    const res = await fetch(
      `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(verifyUrl(cert.code))}`,
    );
    if (res.ok) {
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader(); r.onload = () => resolve(r.result as string); r.onerror = reject; r.readAsDataURL(blob);
      });
      doc.addImage(dataUrl, "PNG", W - 35, 252, 18, 18);
      doc.setFontSize(5.8); doc.setTextColor(120, 120, 120);
      doc.text("Scan to verify", W - 26, 273.5, { align: "center" });
    }
  } catch { /* verification code printed on certificate */ }

  if (cert.sample) {
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.15 }));
    doc.setTextColor(220, 38, 38); doc.setFont("helvetica", "bold"); doc.setFontSize(52);
    doc.text("SAMPLE", C, 160, { align: "center", angle: 24 });
    doc.restoreGraphicsState();
  }
  return doc;
}

export async function downloadCertificate(cert: CertificateData) {
  const doc = await generateCertificatePdf(cert);
  doc.save(`M-Ploy-Academy-Certificate-${cert.code}.pdf`);
}
