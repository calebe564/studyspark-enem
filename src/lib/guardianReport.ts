import { jsPDF } from "jspdf";

export type Period = "semanal" | "mensal" | "trimestral";

export interface ReportStudent {
  name: string;
  grade: string;
  frequency: number;
  performance: number;
  performanceTrend: number;
  hours: number;
  hoursTrend: number;
  streak: number;
  weeklyGoal: number;
  weeklyDone: number;
  target: number;
  subjects: { name: string; score: number; trend: number; max?: number }[];
  weekly: number[];
  simulados: { id: string; name: string; date: string; score: number; change: number }[];
}

const PERIOD_META: Record<Period, { label: string; days: number; multiplier: number; title: string }> = {
  semanal: { label: "Semanal", days: 7, multiplier: 1, title: "Relatório Semanal" },
  mensal: { label: "Mensal", days: 30, multiplier: 4.3, title: "Relatório Mensal" },
  trimestral: { label: "Trimestral", days: 90, multiplier: 13, title: "Boletim Trimestral" },
};

function formatPeriodRange(period: Period) {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - PERIOD_META[period].days);
  const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  return `${fmt(start)} — ${fmt(end)}`;
}

export function generateGuardianReport(student: ReportStudent, period: Period) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 40;
  const meta = PERIOD_META[period];
  const range = formatPeriodRange(period);

  // Brand header — PROVAZ identity
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, W, 90, "F");
  // Accent bar: Royal Blue (PROVAZ)
  doc.setFillColor(46, 62, 232);
  doc.rect(0, 88, W, 4, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("PROVAZ", M, 40);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(200, 200, 210);
  doc.text("Painel do Responsável · Identidade PROVAZ.", M, 58);

  doc.setFontSize(9);
  // Zuri Orange (#F26B2A)
  doc.setTextColor(242, 107, 42);
  doc.text(meta.title.toUpperCase(), W - M, 40, { align: "right" });
  doc.setTextColor(220, 220, 230);
  doc.text(range, W - M, 58, { align: "right" });
  doc.text(`Emitido em ${new Date().toLocaleDateString("pt-BR")}`, W - M, 72, { align: "right" });

  // Student card
  let y = 120;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(student.name, M, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(110, 110, 120);
  doc.text(student.grade, M, y + 16);

  y += 40;

  // KPI grid
  const kpis = [
    { label: "Frequência", value: `${student.frequency}%`, sub: `Últimos ${meta.days} dias` },
    { label: "Pontuação TRI", value: `${student.performance}`, sub: `${student.performanceTrend >= 0 ? "+" : ""}${student.performanceTrend} pts` },
    { label: "Horas estudadas", value: `${Math.round(student.hours * meta.multiplier)}h`, sub: `${student.hoursTrend >= 0 ? "+" : ""}${student.hoursTrend}h vs. anterior` },
    { label: "Streak", value: `${student.streak} dias`, sub: student.streak >= 7 ? "Constância exemplar" : "Em construção" },
  ];
  const cardW = (W - M * 2 - 12 * 3) / 4;
  kpis.forEach((k, i) => {
    const x = M + i * (cardW + 12);
    doc.setDrawColor(225, 228, 235);
    doc.setFillColor(250, 251, 253);
    doc.roundedRect(x, y, cardW, 70, 8, 8, "FD");
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 130);
    doc.text(k.label.toUpperCase(), x + 12, y + 18);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text(k.value, x + 12, y + 42);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110, 110, 120);
    doc.text(k.sub, x + 12, y + 58);
  });

  y += 90;

  // Section: Goals
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Metas do período", M, y);
  y += 16;

  const goalDone = Math.round(student.weeklyDone * meta.multiplier);
  const goalTotal = Math.round(student.weeklyGoal * meta.multiplier);
  const pct = Math.min(100, Math.round((goalDone / goalTotal) * 100));
  doc.setFillColor(238, 240, 245);
  doc.roundedRect(M, y, W - M * 2, 14, 7, 7, "F");
  // Progress fill: PROVAZ Royal Blue
  doc.setFillColor(46, 62, 232);
  doc.roundedRect(M, y, ((W - M * 2) * pct) / 100, 14, 7, 7, "F");
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 90);
  doc.text(`Questões: ${goalDone} / ${goalTotal} (${pct}%)`, M, y + 30);
  doc.text(`Meta de pontuação: ${student.target}`, W - M, y + 30, { align: "right" });
  y += 50;

  // Section: Subjects
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Desempenho por área", M, y);
  y += 18;
  student.subjects.forEach((s) => {
    const max = s.max ?? 100;
    const ratio = Math.min(1, s.score / max);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(40, 40, 50);
    doc.text(s.name, M, y);
    const trendStr = `${s.trend >= 0 ? "+" : ""}${s.trend}`;
    doc.setTextColor(s.trend >= 0 ? 16 : 200, s.trend >= 0 ? 160 : 60, s.trend >= 0 ? 100 : 60);
    doc.text(trendStr, W - M - 60, y);
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.text(`${s.score}${s.max ? `/${s.max}` : ""}`, W - M, y, { align: "right" });

    doc.setFillColor(238, 240, 245);
    doc.roundedRect(M, y + 6, W - M * 2, 8, 4, 4, "F");
    // Subject fill: PROVAZ Violet (#5B2AE8)
    doc.setFillColor(91, 42, 232);
    doc.roundedRect(M, y + 6, (W - M * 2) * ratio, 8, 4, 4, "F");
    y += 26;
  });

  y += 8;

  // Section: Simulados
  if (y > H - 220) { doc.addPage(); y = M; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Histórico de simulados", M, y);
  y += 18;

  doc.setFillColor(245, 247, 250);
  doc.rect(M, y - 12, W - M * 2, 22, "F");
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 110);
  doc.text("SIMULADO", M + 8, y + 2);
  doc.text("DATA", M + 280, y + 2);
  doc.text("PONTUAÇÃO", M + 360, y + 2);
  doc.text("VARIAÇÃO", W - M - 8, y + 2, { align: "right" });
  y += 18;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  student.simulados.forEach((sim) => {
    doc.setTextColor(30, 30, 40);
    doc.text(sim.name, M + 8, y);
    doc.text(sim.date, M + 280, y);
    doc.setFont("helvetica", "bold");
    doc.text(`${sim.score}`, M + 360, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(sim.change >= 0 ? 16 : 200, sim.change >= 0 ? 160 : 60, sim.change >= 0 ? 100 : 60);
    doc.text(`${sim.change >= 0 ? "+" : ""}${sim.change}`, W - M - 8, y, { align: "right" });
    doc.setDrawColor(235, 237, 242);
    doc.line(M, y + 6, W - M, y + 6);
    y += 20;
  });

  y += 14;

  // Activity bar chart
  if (y > H - 180) { doc.addPage(); y = M; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Atividade da última semana (horas/dia)", M, y);
  y += 14;
  const days = ["S", "T", "Q", "Q", "S", "S", "D"];
  const maxH = Math.max(...student.weekly, 1);
  const chartW = W - M * 2;
  const barW = chartW / 7 - 8;
  const chartTop = y;
  const chartH = 90;
  doc.setDrawColor(230, 232, 238);
  doc.line(M, chartTop + chartH, W - M, chartTop + chartH);
  student.weekly.forEach((h, i) => {
    const bx = M + i * (barW + 8) + 4;
    const bh = (h / maxH) * (chartH - 10);
    // Chart bars: PROVAZ Violet (#5B2AE8)
    doc.setFillColor(91, 42, 232);
    doc.roundedRect(bx, chartTop + chartH - bh, barW, bh, 3, 3, "F");
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 130);
    doc.text(days[i], bx + barW / 2, chartTop + chartH + 12, { align: "center" });
    doc.setTextColor(60, 60, 70);
    doc.text(`${h}h`, bx + barW / 2, chartTop + chartH - bh - 4, { align: "center" });
  });
  y = chartTop + chartH + 28;

  // Insights
  if (y > H - 140) { doc.addPage(); y = M; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Análise e recomendações", M, y);
  y += 16;
  const insights: string[] = [];
  if (student.frequency < 70) insights.push(`• Frequência de ${student.frequency}% está abaixo do ideal (>= 80%). Reforce a rotina diária.`);
  else insights.push(`• Frequência de ${student.frequency}% dentro do esperado.`);
  if (student.performanceTrend >= 0) insights.push(`• Pontuação em alta (+${student.performanceTrend} pts). Manter o ritmo.`);
  else insights.push(`• Queda de ${Math.abs(student.performanceTrend)} pts no último simulado. Revisar pontos fracos.`);
  if (student.streak >= 7) insights.push(`• Streak de ${student.streak} dias — constância exemplar.`);
  if (pct < 60) insights.push(`• Meta de questões em risco (${pct}%). Sugerir blocos de 30 min/dia.`);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(50, 50, 60);
  insights.forEach((t) => {
    const lines = doc.splitTextToSize(t, W - M * 2);
    doc.text(lines, M, y);
    y += lines.length * 14 + 4;
  });

  // Footer on every page
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(230, 232, 238);
    doc.line(M, H - 40, W - M, H - 40);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(130, 130, 140);
    doc.text("PROVAZ · Direção para a Aprovação.", M, H - 24);
    doc.text(`Página ${p} de ${pages}`, W - M, H - 24, { align: "right" });
  }

  const fileName = `provaz_relatorio_${period}_${student.name.toLowerCase().replace(/\s+/g, "-")}.pdf`;
  doc.save(fileName);
}
