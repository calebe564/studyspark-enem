import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listSecurityAudit,
  getSecurityAuditOverview,
  type AuditLogRow,
} from "@/lib/security-audit.functions";
import {
  Shield, Search, RefreshCw, Filter, Download, CheckCircle2,
  AlertTriangle, XCircle, Activity, LogIn, ShieldCheck, Edit3,
  ThumbsUp, Ban, CreditCard,
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  CartesianGrid, BarChart, Bar, Cell,
} from "recharts";

export const Route = createFileRoute("/super-admin/seguranca")({
  component: SecurityAuditPage,
  head: () => ({
    meta: [
      { title: "Segurança & Auditoria · Norta" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

const CATEGORIES = [
  { value: "", label: "Todas categorias", icon: Activity },
  { value: "auth", label: "Login de usuário", icon: LogIn },
  { value: "admin_auth", label: "Login de admin", icon: ShieldCheck },
  { value: "change", label: "Alterações", icon: Edit3 },
  { value: "approval", label: "Aprovações", icon: ThumbsUp },
  { value: "cancellation", label: "Cancelamentos", icon: Ban },
  { value: "payment", label: "Pagamentos", icon: CreditCard },
] as const;

const CATEGORY_COLOR: Record<string, string> = {
  auth: "#60a5fa",
  admin_auth: "#a78bfa",
  change: "#fbbf24",
  approval: "#34d399",
  cancellation: "#f87171",
  payment: "#22d3ee",
  other: "#94a3b8",
};

function SecurityAuditPage() {
  const list = useServerFn(listSecurityAudit);
  const overview = useServerFn(getSecurityAuditOverview);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [userId, setUserId] = useState("");

  const filters = { search, category, status, from, to, userId };

  const logsQuery = useQuery({
    queryKey: ["sa-audit-logs", filters],
    queryFn: () =>
      list({
        data: {
          search: search || undefined,
          category: category || undefined,
          status: status || undefined,
          from: from ? new Date(from).toISOString() : undefined,
          to: to ? new Date(to + "T23:59:59").toISOString() : undefined,
          userId: userId || undefined,
          limit: 300,
        },
      }),
  });

  const overviewQuery = useQuery({
    queryKey: ["sa-audit-overview"],
    queryFn: () => overview({ data: undefined as never }),
  });

  const rows = logsQuery.data ?? [];
  const ov = overviewQuery.data;

  const kpis = useMemo(() => {
    const total = ov?.total ?? 0;
    const failures = ov?.failures ?? 0;
    const success = total - failures;
    const successRate = total > 0 ? Math.round((success / total) * 1000) / 10 : 100;
    return { total, failures, success, successRate };
  }, [ov]);

  const exportCsv = () => {
    const headers = [
      "Data", "Categoria", "Ação", "Usuário", "Email", "Papel", "Alvo",
      "Status", "Descrição", "IP",
    ];
    const lines = rows.map((r) =>
      [
        r.created_at, r.category, r.action_type, r.user_id ?? "",
        r.actor_email ?? "", r.actor_role ?? "",
        `${r.target_type ?? ""}:${r.target_id ?? ""}`,
        r.status, (r.description ?? "").replace(/"/g, '""'),
        r.ip_address ?? "",
      ]
        .map((v) => `"${String(v)}"`)
        .join(","),
    );
    const blob = new Blob([headers.join(",") + "\n" + lines.join("\n")], {
      type: "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[var(--sa-text-faint)] font-bold">
            <Shield className="w-3.5 h-3.5" /> Auditoria
          </div>
          <h1 className="text-2xl font-bold text-[var(--sa-text)] mt-1">
            Segurança & Logs de Auditoria
          </h1>
          <p className="text-[13px] text-[var(--sa-text-soft)] mt-1">
            Trilha completa de logins, alterações, aprovações, cancelamentos e pagamentos.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              logsQuery.refetch();
              overviewQuery.refetch();
            }}
            className="sa-btn sa-btn-ghost"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Atualizar
          </button>
          <button onClick={exportCsv} className="sa-btn sa-btn-secondary">
            <Download className="w-3.5 h-3.5" /> Exportar CSV
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi icon={Activity} label="Eventos (30d)" value={kpis.total.toLocaleString("pt-BR")} tone="blue" />
        <Kpi icon={CheckCircle2} label="Sucessos" value={kpis.success.toLocaleString("pt-BR")} tone="green" />
        <Kpi icon={AlertTriangle} label="Falhas / alertas" value={kpis.failures.toLocaleString("pt-BR")} tone="amber" />
        <Kpi icon={ShieldCheck} label="Taxa de sucesso" value={`${kpis.successRate}%`} tone="violet" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardTitle>Volume diário</CardTitle>
          <div className="h-56">
            <ResponsiveContainer>
              <AreaChart data={ov?.daily ?? []}>
                <defs>
                  <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#60a5fa" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid #1e293b" }} />
                <Area type="monotone" dataKey="value" stroke="#60a5fa" fill="url(#g1)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardTitle>Por categoria</CardTitle>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={ov?.byCategory ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid #1e293b" }} />
                <Bar dataKey="value">
                  {(ov?.byCategory ?? []).map((c) => (
                    <Cell key={c.name} fill={CATEGORY_COLOR[c.name] ?? "#94a3b8"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="sa-card p-4">
        <div className="flex items-center gap-2 mb-3 text-[12px] font-semibold text-[var(--sa-text)]">
          <Filter className="w-3.5 h-3.5" /> Filtros avançados
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-6 gap-2">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--sa-text-faint)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar email, ação, alvo…"
              className="sa-input pl-8 w-full"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="sa-input"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="sa-input"
          >
            <option value="">Qualquer status</option>
            <option value="success">Sucesso</option>
            <option value="failure">Falha</option>
            <option value="warning">Alerta</option>
          </select>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="sa-input"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="sa-input"
          />
        </div>
        <div className="mt-2">
          <input
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="Filtrar por user_id (UUID)"
            className="sa-input w-full md:max-w-md"
          />
        </div>
      </div>

      <div className="sa-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--sa-border)] flex items-center justify-between">
          <div className="text-[12px] font-semibold text-[var(--sa-text)]">
            Trilha de auditoria
            <span className="ml-2 text-[11px] font-normal text-[var(--sa-text-soft)]">
              {rows.length.toLocaleString("pt-BR")} registros
            </span>
          </div>
          {logsQuery.isFetching && (
            <span className="text-[11px] text-[var(--sa-text-faint)]">Carregando…</span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-white/[0.02] text-[10px] uppercase tracking-wider text-[var(--sa-text-faint)]">
              <tr>
                <th className="text-left px-4 py-2.5">Quando</th>
                <th className="text-left px-3 py-2.5">Categoria</th>
                <th className="text-left px-3 py-2.5">Ação</th>
                <th className="text-left px-3 py-2.5">Ator</th>
                <th className="text-left px-3 py-2.5">Alvo</th>
                <th className="text-left px-3 py-2.5">Status</th>
                <th className="text-left px-3 py-2.5">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--sa-border)]">
              {rows.map((r) => <Row key={r.id} r={r} />)}
              {!rows.length && !logsQuery.isLoading && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-[var(--sa-text-soft)]">
                    Nenhum evento encontrado com os filtros atuais.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Row({ r }: { r: AuditLogRow }) {
  const color = CATEGORY_COLOR[r.category] ?? "#94a3b8";
  const StatusIcon =
    r.status === "success" ? CheckCircle2 : r.status === "warning" ? AlertTriangle : XCircle;
  const statusColor =
    r.status === "success"
      ? "text-emerald-400"
      : r.status === "warning"
        ? "text-amber-400"
        : "text-rose-400";
  return (
    <tr className="hover:bg-white/[0.02]">
      <td className="px-4 py-2.5 whitespace-nowrap text-[var(--sa-text-soft)]">
        {new Date(r.created_at).toLocaleString("pt-BR")}
      </td>
      <td className="px-3 py-2.5">
        <span
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10.5px] font-semibold"
          style={{ background: `${color}1a`, color, border: `1px solid ${color}40` }}
        >
          {r.category}
        </span>
      </td>
      <td className="px-3 py-2.5 font-mono text-[11.5px] text-[var(--sa-text)]">{r.action_type}</td>
      <td className="px-3 py-2.5">
        <div className="text-[var(--sa-text)]">{r.actor_email ?? "—"}</div>
        <div className="text-[10.5px] text-[var(--sa-text-faint)]">{r.actor_role ?? "anon"}</div>
      </td>
      <td className="px-3 py-2.5 text-[var(--sa-text-soft)]">
        {r.target_type ? `${r.target_type}:${r.target_id ?? ""}` : (r.description ?? "—")}
      </td>
      <td className={`px-3 py-2.5 ${statusColor}`}>
        <StatusIcon className="w-3.5 h-3.5 inline mr-1" />
        {r.status}
      </td>
      <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--sa-text-faint)]">
        {r.ip_address ?? "—"}
      </td>
    </tr>
  );
}

function Kpi({
  icon: Icon, label, value, tone,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
  tone: "blue" | "green" | "amber" | "violet";
}) {
  const colors: Record<string, string> = {
    blue: "from-blue-500/20 to-blue-500/0 text-blue-300 border-blue-500/30",
    green: "from-emerald-500/20 to-emerald-500/0 text-emerald-300 border-emerald-500/30",
    amber: "from-amber-500/20 to-amber-500/0 text-amber-300 border-amber-500/30",
    violet: "from-violet-500/20 to-violet-500/0 text-violet-300 border-violet-500/30",
  };
  return (
    <div className={`sa-card p-4 bg-gradient-to-br ${colors[tone]} border`}>
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] uppercase tracking-wider font-bold opacity-80">{label}</span>
        <Icon className="w-4 h-4 opacity-80" />
      </div>
      <div className="text-2xl font-bold text-[var(--sa-text)] mt-2">{value}</div>
    </div>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`sa-card p-4 ${className}`}>{children}</div>;
}

function CardTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] uppercase tracking-[0.18em] font-bold text-[var(--sa-text-faint)] mb-3">
      {children}
    </div>
  );
}
