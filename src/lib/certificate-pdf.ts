import { jsPDF } from "jspdf";

/**
 * PROVAZ Certificate PDF exporter
 * Identidade oficial:
 *  - Royal Blue #2E3EE8
 *  - Violet     #5B2AE8
 *  - Zuri Orange#F26B2A
 * Layout: A4 paisagem, cabeçalho com logo + wordmark, marca d'água central (PROVAZ),
 * moldura dupla, corpo do certificado e rodapé com URL de verificação.
 */

export type CertTier = "bronze" | "prata" | "ouro" | "platina" | "diamante";

export interface CertificatePayload {
  id: string;
  title: string;
  subtitle?: string;
  studentName: string;
  date: string;
  tier: CertTier;
  typeLabel: string;
  score?: string;
  verifyUrl?: string; // ex.: provaz.app/v/<id>
}

const BRAND = {
  royal: [46, 62, 232] as const,      // #2E3EE8
  violet: [91, 42, 232] as const,     // #5B2AE8
  orange: [242, 107, 42] as const,    // #F26B2A
  ink: [12, 16, 34] as const,         // near-black w/ blue undertone
  muted: [110, 116, 139] as const,    // slate-500
  paper: [255, 255, 255] as const,
  soft: [244, 246, 255] as const,
};

const TIER_TINT: Record<CertTier, [number, number, number]> = {
  bronze: [180, 118, 40],
  prata: [148, 163, 184],
  ouro: [217, 165, 32],
  platina: [56, 189, 248],
  diamante: [217, 70, 239],
};

const TIER_LABEL: Record<CertTier, string> = {
  bronze: "Bronze",
  prata: "Prata",
  ouro: "Ouro",
  platina: "Platina",
  diamante: "Diamante",
};

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function exportCertificatePdf(cert: CertificatePayload): Promise<void> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();   // 297
  const H = doc.internal.pageSize.getHeight();  // 210
  const tint = TIER_TINT[cert.tier];

  // ---------- Fundo ----------
  doc.setFillColor(...BRAND.paper);
  doc.rect(0, 0, W, H, "F");

  // Sutil "wash" azul no canto superior esquerdo
  doc.setFillColor(...BRAND.soft);
  doc.rect(0, 0, W, 34, "F");

  // ---------- Moldura dupla ----------
  doc.setDrawColor(...BRAND.royal);
  doc.setLineWidth(1.2);
  doc.rect(8, 8, W - 16, H - 16);
  doc.setDrawColor(...tint);
  doc.setLineWidth(0.3);
  doc.rect(11, 11, W - 22, H - 22);

  // Ornamentos de canto
  const cornerLen = 14;
  doc.setDrawColor(...tint);
  doc.setLineWidth(0.8);
  // top-left
  doc.line(11, 11 + cornerLen, 11, 11);
  doc.line(11, 11, 11 + cornerLen, 11);
  // top-right
  doc.line(W - 11 - cornerLen, 11, W - 11, 11);
  doc.line(W - 11, 11, W - 11, 11 + cornerLen);
  // bottom-left
  doc.line(11, H - 11 - cornerLen, 11, H - 11);
  doc.line(11, H - 11, 11 + cornerLen, H - 11);
  // bottom-right
  doc.line(W - 11 - cornerLen, H - 11, W - 11, H - 11);
  doc.line(W - 11, H - 11 - cornerLen, W - 11, H - 11);

  // Helper: centralização manual (evita o bug do jsPDF onde align:"center"
  // insere espaçamento extra entre glifos em textos com helvetica-bold).
  const centerText = (text: string, y: number, opts?: { maxWidth?: number }) => {
    const w = doc.getTextWidth(text);
    if (opts?.maxWidth && w > opts.maxWidth) {
      doc.text(text, W / 2, y, { align: "center", maxWidth: opts.maxWidth });
      return;
    }
    doc.text(text, W / 2 - w / 2, y);
  };

  // ---------- Marca d'água central ----------
  const docAny = doc as unknown as {
    GState: new (opts: { opacity: number }) => unknown;
    setGState: (gs: unknown) => void;
  };
  docAny.setGState(new docAny.GState({ opacity: 0.06 }));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(140);
  doc.setTextColor(...BRAND.royal);
  centerText("PROVAZ", H / 2 + 18);
  docAny.setGState(new docAny.GState({ opacity: 1 }));

  // ---------- Cabeçalho ----------
  const logo = await loadImageAsDataUrl("/provaz-icon-192.png");
  if (logo) {
    try {
      doc.addImage(logo, "PNG", 18, 16, 16, 16, undefined, "FAST");
    } catch {
      /* ignore */
    }
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...BRAND.royal);
  doc.text("PROVAZ", 38, 24);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...BRAND.muted);
  doc.text("Direção para a Aprovação", 38, 29);

  // Tag do nível no canto superior direito
  const tierText = `${TIER_LABEL[cert.tier].toUpperCase()} · ${cert.typeLabel.toUpperCase()}`;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  const tagW = doc.getTextWidth(tierText) + 10;
  const tagX = W - 18 - tagW;
  doc.setFillColor(...tint);
  doc.roundedRect(tagX, 18, tagW, 8, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  const tagTextW = doc.getTextWidth(tierText);
  doc.text(tierText, tagX + tagW / 2 - tagTextW / 2, 23.5);

  // ---------- Corpo ----------
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...BRAND.muted);
  doc.setCharSpace(2);
  centerText("CERTIFICADO DE", 62);
  doc.setCharSpace(0);

  // Título principal
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...BRAND.ink);
  const title = cert.title;
  doc.setFontSize(title.length > 40 ? 26 : 32);
  centerText(title, 78, { maxWidth: W - 60 });

  if (cert.subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.setTextColor(...BRAND.muted);
    centerText(cert.subtitle, 90, { maxWidth: W - 60 });
  }

  // "Concedido a"
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...BRAND.muted);
  doc.setCharSpace(2);
  centerText("CONCEDIDO A", 108);
  doc.setCharSpace(0);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(28);
  doc.setTextColor(...BRAND.royal);
  centerText(cert.studentName, 122, { maxWidth: W - 60 });

  // Linha decorativa
  doc.setDrawColor(...tint);
  doc.setLineWidth(0.6);
  doc.line(W / 2 - 55, 128, W / 2 + 55, 128);

  // Grid Nível / Data / Resultado
  const gridY = 145;
  const cols = [
    { label: "NÍVEL", value: TIER_LABEL[cert.tier] },
    { label: "DATA", value: cert.date },
    { label: cert.score ? "RESULTADO" : "ID", value: cert.score || `#${cert.id.toUpperCase()}` },
  ];
  const colW = 60;
  const startX = W / 2 - (colW * cols.length) / 2;
  cols.forEach((c, i) => {
    const cx = startX + i * colW + colW / 2;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...BRAND.muted);
    doc.setCharSpace(1.5);
    const lw = doc.getTextWidth(c.label);
    doc.text(c.label, cx - lw / 2, gridY);
    doc.setCharSpace(0);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...BRAND.ink);
    const vw = doc.getTextWidth(c.value);
    doc.text(c.value, cx - vw / 2, gridY + 6);
  });

  // ---------- Rodapé ----------
  const footerY = H - 18;
  doc.setDrawColor(220, 224, 235);
  doc.setLineWidth(0.2);
  doc.line(18, footerY - 4, W - 18, footerY - 4);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...BRAND.muted);
  doc.text("© PROVAZ · Plataforma de preparação para o ENEM", 18, footerY);

  const verify = cert.verifyUrl || `provaz.app/v/${cert.id}`;
  const verifyText = `Verifique em ${verify}`;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...BRAND.royal);
  const verifyW = doc.getTextWidth(verifyText);
  doc.text(verifyText, W - 18 - verifyW, footerY);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(...BRAND.muted);
  const idText = `ID: ${cert.id.toUpperCase()}`;
  const idW = doc.getTextWidth(idText);
  doc.text(idText, W / 2 - idW / 2, footerY);

  // Metadados PDF
  doc.setProperties({
    title: `Certificado PROVAZ - ${cert.title}`,
    subject: `Certificado ${TIER_LABEL[cert.tier]} concedido a ${cert.studentName}`,
    author: "PROVAZ",
    creator: "PROVAZ",
    keywords: `provaz, certificado, ${cert.tier}, ${cert.typeLabel}`,
  });

  const safe = cert.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  doc.save(`provaz_certificado_${safe || cert.id}.pdf`);
}
