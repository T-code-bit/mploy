import jsPDFImport from "jspdf";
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
const TEAL: [number, number, number] = [15, 118, 110];
const GOLD: [number, number, number] = [198, 154, 62];

/** Premium landscape A4 certificate: navy/teal/gold, M-Ploy stamp seal,
 *  Founder & CEO electronic signature, unique code + QR verification. */
export async function generateCertificatePdf(cert: CertificateData): Promise<any> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = 297, H = 210;
  doc.setFillColor(253, 251, 246); doc.rect(0, 0, W, H, "F");
  doc.setFillColor(...NAVY); doc.rect(0, 0, W, 16, "F"); doc.rect(0, H - 12, W, 12, "F");
  doc.setDrawColor(...GOLD); doc.setLineWidth(1.1); doc.rect(8, 8, W - 16, H - 16);
  doc.setLineWidth(0.35); doc.setDrawColor(...TEAL); doc.rect(10.5, 10.5, W - 21, H - 21);

  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  doc.text("M-PLOY", 16, 10.5);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8);
  doc.text("Employability Platform  •  go-mploy.com  •  Nairobi, Kenya", 42, 10.5);
  doc.setFontSize(7.5); doc.text(`Certificate No. ${cert.code}`, W - 16, 10.5, { align: "right" });

  doc.setTextColor(...TEAL); doc.setFont("helvetica", "bold"); doc.setFontSize(11);
  doc.text("M-PLOY SKILLS ACADEMY", W / 2, 38, { align: "center" });
  doc.setTextColor(...NAVY); doc.setFont("times", "bold"); doc.setFontSize(34);
  doc.text("Certificate of Completion", W / 2, 54, { align: "center" });
  doc.setDrawColor(...GOLD); doc.setLineWidth(0.8); doc.line(W / 2 - 32, 59, W / 2 + 32, 59);

  doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(80, 80, 80);
  doc.text("This is to certify that", W / 2, 70, { align: "center" });
  doc.setFont("times", "bolditalic"); doc.setFontSize(30); doc.setTextColor(...NAVY);
  doc.text(cert.recipientName, W / 2, 86, { align: "center" });
  doc.setDrawColor(...TEAL); doc.setLineWidth(0.4); doc.line(W / 2 - 55, 90, W / 2 + 55, 90);

  doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(60, 60, 60);
  doc.text("has successfully completed all 36 lessons across 8 courses of the", W / 2, 100, { align: "center" });
  doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(...TEAL);
  doc.text(cert.courseTitle, W / 2, 109, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(90, 90, 90);
  const date = new Date(cert.issuedAt).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" });
  doc.text(`Awarded on ${date}  •  Verified at go-mploy.com/verify/${cert.code}`, W / 2, 118, { align: "center" });

  // Signatures: Cavin Apodo (Founder & CEO, approving signatory) + Brian Olela (CTO)
  const sig = (x: number, name: string, title: string) => {
    doc.setFont("times", "italic"); doc.setFontSize(20); doc.setTextColor(...NAVY);
    doc.text(name, x, 152, { align: "center" });
    doc.setDrawColor(...GOLD); doc.setLineWidth(0.5); doc.line(x - 30, 156, x + 30, 156);
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(40, 40, 40);
    doc.text(name, x, 162, { align: "center" });
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(100, 100, 100);
    doc.text(title, x, 167, { align: "center" });
  };
  sig(62, "Cavin Apodo", "Founder & CEO, M-Ploy");
  sig(W - 62, "Brian Olela", "Chief Technology Officer, M-Ploy");

  // Stamp / seal
  const cx = W / 2, cy = 152;
  doc.setDrawColor(...TEAL); doc.setLineWidth(1.4); doc.circle(cx, cy, 19);
  doc.setLineWidth(0.5); doc.setDrawColor(...GOLD); doc.circle(cx, cy, 16.5);
  doc.setTextColor(...TEAL); doc.setFont("helvetica", "bold"); doc.setFontSize(11);
  doc.text("M-PLOY", cx, cy - 4, { align: "center" });
  doc.setFontSize(6.5); doc.text("SKILLS ACADEMY", cx, cy + 0.5, { align: "center" });
  doc.setFontSize(6); doc.text("★ VERIFIED ★", cx, cy + 5, { align: "center" });
  doc.setFontSize(5.5); doc.text("NAIROBI • KENYA", cx, cy + 9.5, { align: "center" });

  // QR to verification page (best-effort; code text always present)
  try {
    const res = await fetch(`https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(verifyUrl(cert.code))}`);
    if (res.ok) {
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader(); r.onload = () => resolve(r.result as string); r.onerror = reject; r.readAsDataURL(blob);
      });
      doc.addImage(dataUrl, "PNG", W - 38, 24, 24, 24);
      doc.setFontSize(6); doc.setTextColor(110, 110, 110);
      doc.text("Scan to verify", W - 26, 51, { align: "center" });
    }
  } catch { /* verification code printed on certificate */ }

  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "normal"); doc.setFontSize(7.5);
  doc.text("M-Ploy  •  Stop Searching. Start Getting Hired.  •  This certificate is verifiable online using its certificate number.", W / 2, H - 4.5, { align: "center" });

  if (cert.sample) {
    doc.setTextColor(220, 38, 38); doc.setFont("helvetica", "bold"); doc.setFontSize(44);
    doc.saveGraphicsState();
    // @ts-expect-error GState opacity
    doc.setGState(new doc.GState({ opacity: 0.16 }));
    doc.text("SAMPLE", W / 2, 112, { align: "center", angle: 18 });
    doc.restoreGraphicsState();
  }
  return doc;
}

export async function downloadCertificate(cert: CertificateData) {
  const doc = await generateCertificatePdf(cert);
  doc.save(`M-Ploy-Academy-Certificate-${cert.code}.pdf`);
}
