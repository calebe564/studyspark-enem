import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  Globe,
  Monitor,
  Download,
  X,
  FileJson,
  Info,
} from "lucide-react";

export const Route = createFileRoute("/admin/seguranca")({
  component: AdminSecurity,
});

interface LogRow {
  id: string;
  user_id: string | null;
  email: string | null;
  action: string;
  status: string;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown> | null;
  reason: string | null;
  created_at: string;
}

const PAGE_SIZE = 25;

function AdminSecurity() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [selectedLog, setSelectedLog] = useState<LogRow | null>(null);

  // filtros
  const [statusFilter, setStatusFilter] = useState<"all" | "success" | "fail">("all");
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [emailQuery, setEmailQuery] = useState("");
  const [from, setFrom] = useState<string>(""); // YYYY-MM-DD
  const [to, setTo] = useState<string>("");
  const [page, setPage] = useState(0);

  // ações conhecidas para o select (carregadas a partir de uma query distinta)
  const [actions, setActions] = useState<string[]>([]);

  async function loadActions() {
    const { data } = await supabase
      .from("admin_access_logs")
      .select("action")
      .limit(500);
    const uniq = Array.from(new Set((data ?? []).map((r) => r.action))).sort();
    setActions(uniq);
  }

  async function load() {
    setLoading(true);
    let q = supabase
      .from("admin_access_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });

    if (statusFilter !== "all") q = q.eq("status", statusFilter);
    if (actionFilter !== "all") q = q.eq("action", actionFilter);
    if (emailQuery.trim()) q = q.ilike("email", `%${emailQuery.trim()}%`);
    if (from) q = q.gte("created_at", new Date(from).toISOString());
    if (to) {
      // inclui o dia inteiro
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      q = q.lte("created_at", end.toISOString());
    }

    const start = page * PAGE_SIZE;
    q = q.range(start, start + PAGE_SIZE - 1);

    const { data, count } = await q;
    setLogs((data ?? []) as LogRow[]);
    setTotal(count ?? 0);
    setLoading(false);
  }

  function csvEscape(v: unknown): string {
    if (v === null || v === undefined) return "";
    const s = typeof v === "string" ? v : typeof v === "object" ? JSON.stringify(v) : String(v);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const buildQuery = () => {
        let q = supabase
          .from("admin_access_logs")
          .select("*")
          .order("created_at", { ascending: false });
        if (statusFilter !== "all") q = q.eq("status", statusFilter);
        if (actionFilter !== "all") q = q.eq("action", actionFilter);
        if (emailQuery.trim()) q = q.ilike("email", `%${emailQuery.trim()}%`);
        if (from) q = q.gte("created_at", new Date(from).toISOString());
        if (to) {
          const end = new Date(to);
          end.setHours(23, 59, 59, 999);
          q = q.lte("created_at", end.toISOString());
        }
        return q;
      };

      // paginate in chunks of 1000 to bypass default row limit
      const all: LogRow[] = [];
      const CHUNK = 1000;
      let offset = 0;
      while (true) {
        const { data, error } = await buildQuery().range(offset, offset + CHUNK - 1);
        if (error) throw error;
        const rows = (data ?? []) as LogRow[];
        all.push(...rows);
        if (rows.length < CHUNK) break;
        offset += CHUNK;
        if (offset > 50000) break; // safety cap
      }

      const headers = [
        "id",
        "created_at",
        "action",
        "status",
        "email",
        "user_id",
        "ip_address",
        "user_agent",
        "metadata",
      ];
      const lines = [headers.join(",")];
      for (const r of all) {
        lines.push(
          [
            r.id,
            r.created_at,
            r.action,
            r.status,
            r.email,
            r.user_id,
            r.ip_address,
            r.user_agent,
            r.metadata,
          ]
            .map(csvEscape)
            .join(","),
        );
      }
      const csv = "\ufeff" + lines.join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      a.download = `admin-logs_${stamp}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  useEffect(() => {
    loadActions();
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, actionFilter, emailQuery, from, to, page]);

  const failed = logs.filter((l) => l.status === "fail").length;
  const success = logs.filter((l) => l.status === "success").length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const showingFrom = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const showingTo = Math.min(total, (page + 1) * PAGE_SIZE);

  function resetFilters() {
    setStatusFilter("all");
    setActionFilter("all");
    setEmailQuery("");
    setFrom("");
    setTo("");
    setPage(0);
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-[10px] tracking-[0.3em] text-fuchsia-400 font-bold mb-2">
            PAINEL DE SEGURANÇA
          </div>
          <h1 className="font-display text-3xl font-black">Logs e proteção</h1>
          <p className="text-white/40 text-sm mt-1">
            Auditoria completa de eventos administrativos com IP, user-agent e metadata.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            disabled={exporting || loading}
            className="px-3 py-2 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/30 text-fuchsia-200 text-xs flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Exportar logs filtrados como CSV"
          >
            <Download className={`w-3.5 h-3.5 ${exporting ? "animate-pulse" : ""}`} />
            {exporting ? "Exportando…" : "Exportar CSV"}
          </button>
          <button
            onClick={load}
            className="px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs flex items-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Atualizar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SecurityCard icon={ShieldCheck} label="Status" value="Operacional" color="emerald" sub="Todos sistemas ok" />
        <SecurityCard
          icon={CheckCircle2}
          label={`Sucesso (página)`}
          value={`${success}`}
          color="cyan"
          sub={`Total filtrado: ${total}`}
        />
        <SecurityCard
          icon={AlertTriangle}
          label="Falhas (página)"
          value={`${failed}`}
          color={failed > 5 ? "rose" : "amber"}
          sub="Últimas tentativas"
        />
        <SecurityCard icon={KeyRound} label="CSRF + RLS" value="Ativo" color="violet" sub="Endpoint protegido" />
      </div>

      {/* Filtros */}
      <div className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              value={emailQuery}
              onChange={(e) => {
                setPage(0);
                setEmailQuery(e.target.value);
              }}
              placeholder="email contém…"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-black/30 border border-white/10 text-sm focus:border-fuchsia-500/50 outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(0);
              setStatusFilter(e.target.value as typeof statusFilter);
            }}
            className="px-3 py-2 rounded-lg bg-black/30 border border-white/10 text-sm outline-none"
          >
            <option value="all">Todos status</option>
            <option value="success">Sucesso</option>
            <option value="fail">Falha</option>
          </select>
          <select
            value={actionFilter}
            onChange={(e) => {
              setPage(0);
              setActionFilter(e.target.value);
            }}
            className="px-3 py-2 rounded-lg bg-black/30 border border-white/10 text-sm outline-none"
          >
            <option value="all">Todas ações</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setPage(0);
              setFrom(e.target.value);
            }}
            className="px-3 py-2 rounded-lg bg-black/30 border border-white/10 text-sm outline-none"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setPage(0);
                setTo(e.target.value);
              }}
              className="flex-1 px-3 py-2 rounded-lg bg-black/30 border border-white/10 text-sm outline-none"
            />
            <button
              onClick={resetFilters}
              className="px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs"
            >
              Limpar
            </button>
          </div>
        </div>
      </div>

      {/* Tabela */}
      <div className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <div className="font-display font-black text-lg">Eventos</div>
          <div className="text-[11px] text-white/40">
            {showingFrom}–{showingTo} de {total} · página {page + 1}/{totalPages}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] tracking-widest text-white/40 bg-white/[0.02]">
                <th className="text-left px-6 py-3 font-medium">EVENTO</th>
                <th className="text-left px-4 py-3 font-medium">EMAIL</th>
                <th className="text-left px-4 py-3 font-medium">STATUS</th>
                <th className="text-left px-4 py-3 font-medium">IP</th>
                <th className="text-left px-4 py-3 font-medium">USER AGENT</th>
                <th className="text-right px-6 py-3 font-medium">QUANDO</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-white/40">
                    Carregando…
                  </td>
                </tr>
              )}
              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-white/40">
                    Nenhum evento encontrado para os filtros atuais.
                  </td>
                </tr>
              )}
              {logs.map((l) => {
                const isOpen = expanded === l.id;
                return (
                  <FragmentRow
                    key={l.id}
                    log={l}
                    isOpen={isOpen}
                    onToggle={() => setExpanded(isOpen ? null : l.id)}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
        {/* Paginação */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-white/5">
          <button
            disabled={page === 0 || loading}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Anterior
          </button>
          <div className="text-[11px] text-white/40">
            {showingFrom}–{showingTo} de {total}
          </div>
          <button
            disabled={page + 1 >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Próxima <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function FragmentRow({
  log: l,
  isOpen,
  onToggle,
}: {
  log: LogRow;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const meta = useMemo(() => {
    if (!l.metadata) return null;
    try {
      return JSON.stringify(l.metadata, null, 2);
    } catch {
      return String(l.metadata);
    }
  }, [l.metadata]);

  return (
    <>
      <tr
        onClick={onToggle}
        className="border-t border-white/5 hover:bg-white/[0.02] cursor-pointer"
      >
        <td className="px-6 py-3 font-mono text-xs">{l.action}</td>
        <td className="px-4 py-3 text-white/70">{l.email ?? "—"}</td>
        <td className="px-4 py-3">
          <span
            className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold ${
              l.status === "success"
                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
            }`}
          >
            {l.status === "success" ? (
              <CheckCircle2 className="w-3 h-3" />
            ) : (
              <AlertTriangle className="w-3 h-3" />
            )}
            {l.status}
          </span>
        </td>
        <td className="px-4 py-3 text-xs text-white/60 font-mono">{l.ip_address ?? "—"}</td>
        <td className="px-4 py-3 text-xs text-white/40 max-w-xs truncate" title={l.user_agent ?? ""}>
          {l.user_agent ?? "—"}
        </td>
        <td className="px-6 py-3 text-right text-xs text-white/50 whitespace-nowrap">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" /> {new Date(l.created_at).toLocaleString("pt-BR")}
          </span>
        </td>
      </tr>
      {isOpen && (
        <tr className="bg-black/30 border-t border-white/5">
          <td colSpan={6} className="px-6 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-white/40 mb-1 flex items-center gap-1">
                  <Globe className="w-3 h-3" /> Endereço IP
                </div>
                <div className="font-mono text-white/80">{l.ip_address ?? "não capturado"}</div>
              </div>
              <div>
                <div className="text-white/40 mb-1 flex items-center gap-1">
                  <Monitor className="w-3 h-3" /> User Agent
                </div>
                <div className="font-mono text-white/80 break-all">
                  {l.user_agent ?? "não capturado"}
                </div>
              </div>
              <div className="md:col-span-2">
                <div className="text-white/40 mb-1">User ID</div>
                <div className="font-mono text-white/80">{l.user_id ?? "—"}</div>
              </div>
              {meta && (
                <div className="md:col-span-2">
                  <div className="text-white/40 mb-1">Metadata</div>
                  <pre className="bg-black/40 border border-white/10 rounded-lg p-3 text-[11px] text-white/80 overflow-x-auto">
                    {meta}
                  </pre>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function SecurityCard({
  icon: Icon,
  label,
  value,
  color,
  sub,
}: {
  icon: typeof ShieldCheck;
  label: string;
  value: string;
  color: string;
  sub: string;
}) {
  const map: Record<string, string> = {
    emerald: "from-emerald-400 to-cyan-500",
    cyan: "from-cyan-400 to-blue-500",
    amber: "from-amber-400 to-orange-500",
    rose: "from-rose-500 to-pink-500",
    violet: "from-fuchsia-500 to-violet-500",
  };
  return (
    <div className="relative rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-5 overflow-hidden">
      <div
        className={`absolute -top-12 -right-12 w-32 h-32 rounded-full bg-gradient-to-br ${map[color]} opacity-20 blur-2xl`}
      />
      <div
        className={`relative w-9 h-9 rounded-lg bg-gradient-to-br ${map[color]} grid place-items-center mb-4`}
      >
        <Icon className="w-4 h-4 text-white" />
      </div>
      <div className="font-display text-2xl font-black">{value}</div>
      <div className="text-[11px] text-white/40 mt-0.5">{label}</div>
      <div className="text-[10px] text-white/30 mt-2">{sub}</div>
    </div>
  );
}
