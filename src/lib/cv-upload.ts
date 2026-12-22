// Extract text from an uploaded CV (PDF / DOCX / TXT) in the browser.
// Parsers are lazy-loaded so they never weigh down first paint.

export const CV_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

export function isSupportedCvFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith(".pdf") ||
    name.endsWith(".docx") ||
    name.endsWith(".txt") ||
    file.type === "application/pdf" ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  );
}

export async function extractCvText(file: File): Promise<string> {
  if (file.size > CV_UPLOAD_MAX_BYTES) {
    throw new Error("File is too large — max 5MB.");
  }
  const name = file.name.toLowerCase();
  let text = "";
  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const pdfjs = await import("pdfjs-dist");
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const buf = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: buf }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= Math.min(pdf.numPages, 10); i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      pages.push(
        content.items
          .map((item: any) => ("str" in item ? item.str : ""))
          .join(" "),
      );
    }
    text = pages.join("\n");
  } else if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    const buf = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buf });
    text = result.value;
  } else if (name.endsWith(".txt")) {
    text = await file.text();
  } else {
    throw new Error("Upload a PDF, DOCX or TXT CV file.");
  }
  const cleaned = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (cleaned.length < 200) {
    throw new Error(
      "Could not read enough text from that file. Scanned/image PDFs won't work — try a DOCX or a PDF with selectable text.",
    );
  }
  return cleaned.slice(0, 30000);
}
