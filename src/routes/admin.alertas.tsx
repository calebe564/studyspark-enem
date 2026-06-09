import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  listPremiumAlerts,
  acknowledgePremiumAlert,
  type PremiumAlertRow,
} from "@/lib/premium-alerts.functions";
import {
  listPremiumBlocks,
  revokePremiumBlock,
  extendPremiumBlock,
  type PremiumBlockRow,
} from "@/lib/premium-blocks.functions";
import { AlertTriangle, CheckCircle2, RefreshCw, Filter, ShieldOff, Plus } from "lucide-react";

export const Route = createFileRoute("/admin/alertas")({
  component: AlertsPage,
  head: () => ({
    meta: [
      { title: "Alertas · Admin · Norta" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function fmtAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return "agora";
  if (m < 60) return `${m} min atrás`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h atrás`;
  return `${Math.floor(h / 24)} d atrás`;
}

function AlertsPage() {
  const list = useServerFn(listPremiumAlerts);
  const ack = useServerFn(acknowledgePremiumAlert);
  const qc = useQueryClient();

  const [alertType, setAlertType] = useState<"all" | "resource_spike" | "ip_spike">("all");
  const [onlyUnack, setOnlyUnack] = useState(true);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["premium-alerts", alertType, onlyUnack],
    queryFn: () => list({ data: { alertType, onlyUnacknowledged: onlyUnack, limit: 200 } }),
  });

  const ackMut = useMutation({
    mutationFn: (id: string) => ack({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["premium-alerts"] }),
  });

  const rows = (data?.rows ?? []) as PremiumAlertRow[];
  const stats = useMemo(() => {
    const open = rows.filter((r) => !r.acknowledged_at);
    return {
      total: rows.length,
      open: open.length,
      resource: open.filter((r) => r.alert_type === "resource_spike").length,
      ip: open.filter((r) => r.alert_type === "ip_spike").length,
    };
  }, [rows]);

  return (
    <div className="p-6 max-w-6xl">
      <header className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-amber-400" /> Alertas de segurança Premium
          </h1>
          <p className="text-sm text-white/60 mt-1">
            Picos de tentativas <span className="text-rose-300">negadas</span> agrupados por recurso ou IP.
            Detector roda a cada 5 min sobre os últimos 10 min.
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 text-xs px-3 py-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} /> Atualizar
        </button>
      </header>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatCard label="Em aberto" value={stats.open} tone="amber" />
        <StatCard label="Recursos" value={stats.resource} tone="rose" />
        <StatCard label="IPs" value={stats.ip} tone="violet" />
        <StatCard label="Total na lista" value={stats.total} tone="slate" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Filter className="w-4 h-4 text-white/40" />
        {(["all", "resource_spike", "ip_spike"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setAlertType(t)}
            className={`text-xs px-3 py-1.5 rounded-full border transition ${
              alertType === t
                ? "bg-white/15 border-white/30 text-white"
                : "bg-white/5 border-white/10 text-white/60 hover:text-white"
            }`}
          >
            {t === "all" ? "Todos" : t === "resource_spike" ? "Por recurso" : "Por IP"}
          </button>
        ))}
        <label className="ml-2 inline-flex items-center gap-2 text-xs text-white/70">
          <input
            type="checkbox"
            checked={onlyUnack}
            onChange={(e) => setOnlyUnack(e.target.checked)}
            className="accent-amber-400"
          />
          Só não reconhecidos
        </label>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-left text-xs uppercase tracking-wide text-white/50">
            <tr>
              <th className="px-3 py-2">Tipo</th>
              <th className="px-3 py-2">Chave</th>
              <th className="px-3 py-2 text-right">Negadas</th>
              <th className="px-3 py-2 text-right">Usuários</th>
              <th className="px-3 py-2">Janela</th>
              <th className="px-3 py-2">Disparado</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {isLoading && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-white/50">Carregando…</td>
              </tr>
            )}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-white/50">
                  Nenhum alerta no filtro atual. Sistema saudável.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-white/5">
                <td className="px-3 py-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-1 rounded-full ${
                      r.alert_type === "resource_spike"
                        ? "bg-rose-500/15 text-rose-300"
                        : "bg-violet-500/15 text-violet-300"
                    }`}
                  >
                    {r.alert_type === "resource_spike" ? "RECURSO" : "IP"}
                  </span>
                </td>
                <td className="px-3 py-2 font-mono text-xs">{r.alert_key}</td>
                <td className="px-3 py-2 text-right font-bold text-amber-300">{r.denied_count}</td>
                <td className="px-3 py-2 text-right">{r.unique_users}</td>
                <td className="px-3 py-2 text-xs text-white/60">{r.window_minutes} min · ≥{r.threshold}</td>
                <td className="px-3 py-2 text-xs text-white/60">{fmtAgo(r.created_at)}</td>
                <td className="px-3 py-2">
                  {r.acknowledged_at ? (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" /> reconhecido
                    </span>
                  ) : (
                    <span className="text-xs text-amber-300">em aberto</span>
                  )}
                </td>
                <td className="px-3 py-2 text-right">
                  <div className="inline-flex items-center gap-2">
                    <Link
                      to="/admin/alertas/$alertId"
                      params={{ alertId: r.id }}
                      className="text-xs px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/80 hover:bg-white/10"
                    >
                      Detalhes
                    </Link>
                    {!r.acknowledged_at && (
                      <button
                        onClick={() => ackMut.mutate(r.id)}
                        disabled={ackMut.isPending}
                        className="text-xs px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                      >
                        Reconhecer
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "amber" | "rose" | "violet" | "slate";
}) {
  const map = {
    amber: "from-amber-500/20 to-amber-500/0 border-amber-500/30 text-amber-200",
    rose: "from-rose-500/20 to-rose-500/0 border-rose-500/30 text-rose-200",
    violet: "from-violet-500/20 to-violet-500/0 border-violet-500/30 text-violet-200",
    slate: "from-white/10 to-white/0 border-white/15 text-white/80",
  } as const;
  return (
    <div className={`rounded-xl border bg-gradient-to-br p-4 ${map[tone]}`}>
      <div className="text-xs uppercase tracking-wider opacity-80">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}
