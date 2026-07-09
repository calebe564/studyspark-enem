import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  DollarSign, TrendingUp, Users, UserMinus, Receipt,
  FileSpreadsheet, FileText, Wallet, Activity, RefreshCw, BadgePercent,
} from "lucide-react";
import { toast } from "sonner";
import { getFinancialReport, type FinancialReport } from "@/lib/financial.functions";

export const Route = createFileRoute("/super-admin/financeiro")({
  component: FinanceiroPage,
});

const PIE_COLORS = ["#2E3EE8", "#a855f7", "#38BDF8", "#f59e0b", "#ef4444", "#10b981", "#94a3b8"];

const fmtBRL = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);
const fmtBRLcents = (cents: number) => fmtBRL(cents / 100);
const fmtInt = (n: number) => new Intl.NumberFormat("pt-BR").format(n);

function FinanceiroPage() {
  const fetchReport = useServerFn(getFinancialReport);
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["sa-financial-report"],
    queryFn: () => fetchReport(),
    refetchInterval: 60_000,
  });

  const report = data as FinancialReport | undefined;

  const onExportXlsx = async () => {
    if (!report) return;
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();

      const kpis = [
        ["Métrica", "Valor"],
        ["Gerado em", new Date(report.generatedAt).toLocaleString("pt-BR")],
        ["Receita diária", fmtBRLcents(report.kpis.dayCents)],
        ["Receita semanal", fmtBRLcents(report.kpis.weekCents)],
        ["Receita mensal", fmtBRLcents(report.kpis.monthCents)],
        ["Receita anual", fmtBRLcents(report.kpis.yearCents)],
        ["MRR", fmtBRLcents(report.kpis.mrrCents)],
        ["Ticket médio (ARPU)", fmtBRLcents(report.kpis.arpuCents)],
        ["LTV", fmtBRLcents(report.kpis.ltvCents)],
        ["Assinaturas ativas", report.kpis.activeSubs],
        ["Cancelamentos (30d)", report.kpis.canceledSubs30d],
        ["Churn mensal (%)", report.kpis.churnRatePct],
        ["Reembolsos (30d)", report.kpis.refunds30d],
        ["Valor reembolsado (30d)", fmtBRLcents(report.kpis.refundedCents30d)],
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(kpis), "KPIs");

      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(report.series.revenueDaily.map((r) => ({ Dia: r.d, "Receita (R$)": r.v }))),
        "Receita diária"
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(report.series.revenueMonthly.map((r) => ({ Mês: r.m, "Receita (R$)": r.v }))),
        "Receita mensal"
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(report.series.revenueByPlan.map((r) => ({ Plano: r.plan, "MRR (R$)": r.v }))),
        "MRR por plano"
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(report.series.subscriptionsByStatus),
        "Assinaturas"
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          report.recentTransactions.map((t) => ({
            ID: t.id,
            Email: t.user_email,
            Plano: t.plan,
            Status: t.status,
            "Valor (R$)": t.amount,
            Data: new Date(t.created_at).toLocaleString("pt-BR"),
          }))
        ),
        "Transações recentes"
      );

      const stamp = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `relatorio-financeiro-${stamp}.xlsx`);
      toast.success("Excel exportado.");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const onExportPdf = async () => {
    if (!report) return;
    try {
      const { default: jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();

      // Header
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageW, 80, "F");
      doc.setTextColor(255);
      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.text("Relatório Financeiro", 40, 36);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(`PROVAZ Enterprise · gerado em ${new Date(report.generatedAt).toLocaleString("pt-BR")}`, 40, 56);

      doc.setTextColor(0);
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Indicadores principais", 40, 110);

      autoTable(doc, {
        startY: 122,
        head: [["Indicador", "Valor"]],
        body: [
          ["Receita diária", fmtBRLcents(report.kpis.dayCents)],
          ["Receita semanal", fmtBRLcents(report.kpis.weekCents)],
          ["Receita mensal", fmtBRLcents(report.kpis.monthCents)],
          ["Receita anual", fmtBRLcents(report.kpis.yearCents)],
          ["MRR", fmtBRLcents(report.kpis.mrrCents)],
          ["Ticket médio (ARPU)", fmtBRLcents(report.kpis.arpuCents)],
          ["LTV estimado", fmtBRLcents(report.kpis.ltvCents)],
          ["Assinaturas ativas", String(report.kpis.activeSubs)],
          ["Cancelamentos (30d)", String(report.kpis.canceledSubs30d)],
          ["Churn mensal", `${report.kpis.churnRatePct}%`],
          ["Reembolsos (30d)", String(report.kpis.refunds30d)],
          ["Valor reembolsado (30d)", fmtBRLcents(report.kpis.refundedCents30d)],
        ],
        styles: { fontSize: 9, cellPadding: 6 },
        headStyles: { fillColor: [99, 102, 241], textColor: 255 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });

      let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Receita mensal (12 meses)", 40, y);
      autoTable(doc, {
        startY: y + 8,
        head: [["Mês", "Receita (R$)"]],
        body: report.series.revenueMonthly.map((r) => [r.m, r.v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })]),
        styles: { fontSize: 9, cellPadding: 5 },
        headStyles: { fillColor: [99, 102, 241], textColor: 255 },
      });

      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
      if (y > 700) { doc.addPage(); y = 60; }
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Transações recentes", 40, y);
      autoTable(doc, {
        startY: y + 8,
        head: [["Data", "Email", "Plano", "Status", "Valor"]],
        body: report.recentTransactions.map((t) => [
          new Date(t.created_at).toLocaleDateString("pt-BR"),
          t.user_email ?? "—",
          t.plan ?? "—",
          t.status,
          fmtBRL(t.amount),
        ]),
        styles: { fontSize: 8, cellPadding: 4 },
        headStyles: { fillColor: [99, 102, 241], textColor: 255 },
      });

      // Footer — PROVAZ brand line
      const pages = doc.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setDrawColor(230, 232, 238);
        doc.line(40, doc.internal.pageSize.getHeight() - 40, pageW - 40, doc.internal.pageSize.getHeight() - 40);
        doc.setFontSize(8);
        doc.setTextColor(120);
        doc.text("PROVAZ · Direção para a Aprovação · Confidencial", 40, doc.internal.pageSize.getHeight() - 24);
        doc.text(`Página ${i} de ${pages}`, pageW - 40, doc.internal.pageSize.getHeight() - 24, { align: "right" });
      }

      const stamp = new Date().toISOString().slice(0, 10);
      doc.save(`relatorio-financeiro-${stamp}.pdf`);
      toast.success("PDF exportado.");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10.5px] tracking-[0.2em] uppercase font-bold text-[var(--sa-primary-hover)] mb-1">Operação · Financeiro</div>
          <h1 className="text-2xl font-bold text-[var(--sa-text)]">Painel financeiro</h1>
          <p className="text-[13px] text-[var(--sa-text-soft)] mt-1">Receita, MRR, LTV, churn e exportações executivas.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => refetch()} className="sa-btn sa-btn-ghost" disabled={isFetching}>
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} /> Atualizar
          </button>
          <button onClick={onExportXlsx} disabled={!report} className="sa-btn sa-btn-secondary">
            <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
          </button>
          <button onClick={onExportPdf} disabled={!report} className="sa-btn sa-btn-primary">
            <FileText className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </div>

      {isLoading || !report ? (
        <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-card-bg)] p-12 text-center text-[12px] text-[var(--sa-text-soft)]">
          Carregando dados financeiros…
        </div>
      ) : (
        <>
          {/* KPI grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
            <KpiCard label="Receita do dia" value={fmtBRLcents(report.kpis.dayCents)} icon={<DollarSign className="w-4 h-4" />} tone="primary" />
            <KpiCard label="Semana (7d)" value={fmtBRLcents(report.kpis.weekCents)} icon={<DollarSign className="w-4 h-4" />} />
            <KpiCard label="Mês atual" value={fmtBRLcents(report.kpis.monthCents)} icon={<DollarSign className="w-4 h-4" />} tone="emerald" />
            <KpiCard label="Ano (365d)" value={fmtBRLcents(report.kpis.yearCents)} icon={<DollarSign className="w-4 h-4" />} />
            <KpiCard label="MRR" value={fmtBRLcents(report.kpis.mrrCents)} icon={<Activity className="w-4 h-4" />} tone="violet" />
            <KpiCard label="Ticket médio (ARPU)" value={fmtBRLcents(report.kpis.arpuCents)} icon={<Wallet className="w-4 h-4" />} />
            <KpiCard label="LTV estimado" value={fmtBRLcents(report.kpis.ltvCents)} icon={<TrendingUp className="w-4 h-4" />} tone="emerald" />
            <KpiCard label="Assinaturas ativas" value={fmtInt(report.kpis.activeSubs)} icon={<Users className="w-4 h-4" />} />
            <KpiCard label="Cancelamentos (30d)" value={fmtInt(report.kpis.canceledSubs30d)} icon={<UserMinus className="w-4 h-4" />} tone="rose" />
            <KpiCard
              label="Reembolsos (30d)"
              value={`${report.kpis.refunds30d} · ${fmtBRLcents(report.kpis.refundedCents30d)}`}
              icon={<Receipt className="w-4 h-4" />}
              tone="amber"
            />
          </div>

          {/* Charts row 1 */}
          <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4">
            <ChartCard
              title="Receita diária (30 dias)"
              subtitle="Soma de novas assinaturas por dia"
              right={<MiniBadge label={`Total: ${fmtBRL(report.series.revenueDaily.reduce((a, b) => a + b.v, 0))}`} />}
            >
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={report.series.revenueDaily} margin={{ top: 5, right: 10, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2E3EE8" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="#2E3EE8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="d" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `R$ ${v}`} />
                  <Tooltip content={<TooltipBox formatter={(v) => fmtBRL(v as number)} />} />
                  <Area type="monotone" dataKey="v" stroke="#2E3EE8" strokeWidth={2} fill="url(#revArea)" />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Assinaturas por status">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={report.series.subscriptionsByStatus}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {report.series.subscriptionsByStatus.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<TooltipBox />} />
                  <Legend wrapperStyle={{ fontSize: 11, color: "#cbd5e1" }} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          {/* Charts row 2 */}
          <div className="grid lg:grid-cols-2 gap-4">
            <ChartCard title="Receita mensal (12 meses)" right={<MiniBadge label="Histórico" />}>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={report.series.revenueMonthly} margin={{ top: 5, right: 10, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="m" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `R$ ${v}`} />
                  <Tooltip content={<TooltipBox formatter={(v) => fmtBRL(v as number)} />} />
                  <Bar dataKey="v" radius={[6, 6, 0, 0]} fill="#a855f7" />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="MRR por plano">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart layout="vertical" data={report.series.revenueByPlan} margin={{ top: 5, right: 16, left: 30, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.04)" />
                  <XAxis type="number" stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `R$ ${v}`} />
                  <YAxis type="category" dataKey="plan" stroke="#94a3b8" fontSize={11} width={110} />
                  <Tooltip content={<TooltipBox formatter={(v) => fmtBRL(v as number)} />} />
                  <Bar dataKey="v" radius={[0, 6, 6, 0]} fill="#38BDF8" />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          {/* Recent transactions table */}
          <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-card-bg)] overflow-hidden">
            <div className="px-5 py-3 border-b border-[var(--sa-border)] flex items-center justify-between">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--sa-text)]">
                <Receipt className="w-4 h-4 text-[var(--sa-primary-hover)]" /> Transações recentes
              </div>
              <span className="text-[10.5px] text-[var(--sa-text-faint)]">{report.recentTransactions.length} registros</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="bg-white/[0.02] text-[10px] uppercase tracking-wider text-[var(--sa-text-faint)]">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold">Data</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Cliente</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Plano</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {report.recentTransactions.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-6 text-center text-[var(--sa-text-soft)]">Sem transações recentes.</td></tr>
                  ) : (
                    report.recentTransactions.map((t) => (
                      <tr key={t.id} className="border-t border-[var(--sa-border)] hover:bg-white/[0.02]">
                        <td className="px-4 py-2.5 text-[var(--sa-text-soft)]">{new Date(t.created_at).toLocaleDateString("pt-BR")}</td>
                        <td className="px-4 py-2.5 text-[var(--sa-text)] truncate max-w-[280px]">{t.user_email ?? "—"}</td>
                        <td className="px-4 py-2.5 text-[var(--sa-text-soft)]">{t.plan ?? "—"}</td>
                        <td className="px-4 py-2.5"><StatusPill status={t.status} /></td>
                        <td className="px-4 py-2.5 text-right font-semibold text-[var(--sa-text)] tabular-nums">{fmtBRL(t.amount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footnote */}
          <div className="text-[11px] text-[var(--sa-text-faint)] flex items-center gap-2">
            <BadgePercent className="w-3 h-3" />
            Reembolsos estimados a partir de cancelamentos nos últimos 30 dias quando integração de pagamentos não fornece dados detalhados.
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================
function KpiCard({ label, value, icon, tone = "default" }: {
  label: string; value: string | number; icon: React.ReactNode;
  tone?: "default" | "primary" | "emerald" | "rose" | "amber" | "violet";
}) {
  const toneCls = useMemo(() => ({
    default: "text-[var(--sa-text)] bg-white/[0.04]",
    primary: "text-[var(--sa-primary-hover)] bg-[var(--sa-primary)]/15",
    emerald: "text-emerald-300 bg-emerald-400/10",
    rose: "text-rose-300 bg-rose-400/10",
    amber: "text-amber-300 bg-amber-400/10",
    violet: "text-violet-300 bg-violet-400/10",
  }[tone]), [tone]);
  return (
    <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-card-bg)] p-4">
      <div className="flex items-center justify-between">
        <div className="text-[10.5px] uppercase tracking-wider font-bold text-[var(--sa-text-faint)]">{label}</div>
        <div className={`w-7 h-7 rounded-lg grid place-items-center ${toneCls}`}>{icon}</div>
      </div>
      <div className="mt-2 text-[18px] font-bold text-[var(--sa-text)] tabular-nums truncate">{value}</div>
    </div>
  );
}

function ChartCard({ title, subtitle, right, children }: {
  title: string; subtitle?: string; right?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-card-bg)] p-4">
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="text-[12.5px] font-semibold text-[var(--sa-text)]">{title}</div>
          {subtitle && <div className="text-[10.5px] text-[var(--sa-text-faint)] mt-0.5">{subtitle}</div>}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

function MiniBadge({ label }: { label: string }) {
  return (
    <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded bg-white/[0.04] text-[var(--sa-text-soft)] border border-[var(--sa-border)]">
      {label}
    </span>
  );
}

function TooltipBox({ active, payload, label, formatter }: {
  active?: boolean; payload?: Array<{ name: string; value: number; color?: string }>;
  label?: string | number; formatter?: (v: number | string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-bg)] px-3 py-2 shadow-xl text-[11.5px]">
      {label !== undefined && <div className="text-[var(--sa-text-faint)] mb-1">{label}</div>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          {p.color && <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />}
          <span className="text-[var(--sa-text-soft)]">{p.name}:</span>
          <span className="text-[var(--sa-text)] font-semibold tabular-nums">{formatter ? formatter(p.value) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: "bg-emerald-400/10 text-emerald-300 border-emerald-400/30",
    trialing: "bg-sky-400/10 text-sky-300 border-sky-400/30",
    past_due: "bg-amber-400/10 text-amber-300 border-amber-400/30",
    canceled: "bg-rose-400/10 text-rose-300 border-rose-400/30",
    inactive: "bg-slate-400/10 text-slate-300 border-slate-400/30",
  };
  const cls = map[status] ?? "bg-white/5 text-white/70 border-white/10";
  return <span className={`text-[9.5px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded border ${cls}`}>{status}</span>;
}
