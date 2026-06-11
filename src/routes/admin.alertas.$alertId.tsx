import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getPremiumAlertDetail,
  acknowledgePremiumAlert,
} from "@/lib/premium-alerts.functions";
import { createPremiumBlock } from "@/lib/premium-blocks.functions";
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  ShieldOff,
  Network,
  User as UserIcon,
  Clock,
} from "lucide-react";

export const Route = createFileRoute("/admin/alertas/$alertId")({
  component: AlertDetailPage,
  head: () => ({
    meta: [
      { title: "Detalhe do alerta · Admin · Norta Academy" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  errorComponent: ({ error }) => (
    <div className="p-6 text-rose-300">
      Erro ao carregar alerta: {(error as Error).message}
    </div>
  ),
  notFoundComponent: () => (
    <div className="p-6 text-white/70">Alerta não encontrado.</div>
  ),
});

function fmtTime(iso: string) {
  return new Date(iso).toLocaleString("pt-BR");
}

function fmtAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return "agora";
  if (m < 60) return `${m} min atrás`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h atrás`;
  return `${Math.floor(h / 24)} d atrás`;
}

function AlertDetailPage() {
  const { alertId } = Route.useParams();
  const detail = useServerFn(getPremiumAlertDetail);
  const ack = useServerFn(acknowledgePremiumAlert);
  const block = useServerFn(createPremiumBlock);
  const qc = useQueryClient();
  const [limit, setLimit] = useState(200);
  const [ttl, setTtl] = useState(60);

  const { data, isLoading, refetch, isFetching, error } = useQuery({
    queryKey: ["premium-alert-detail", alertId, limit],
    queryFn: () => detail({ data: { id: alertId, limit } }),
  });

  const ackMut = useMutation({
    mutationFn: () => ack({ data: { id: alertId } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["premium-alert-detail", alertId] });
      qc.invalidateQueries({ queryKey: ["premium-alerts"] });
    },
  });

  const blockMut = useMutation({
    mutationFn: () => {
      if (!data) throw new Error("alerta não carregado");
      const a = data.alert;
      return block({
        data: {
          keyType: a.alert_type === "ip_spike" ? "ip" : "resource",
          key: a.alert_key,
          ttlMinutes: ttl,
          reason: `manual_block: pico ${a.alert_type} (${a.denied_count} negadas em ${a.window_minutes} min)`,
          alertId: a.id,
        },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["premium-blocks"] });
    },
  });

  if (isLoading) {
    return <div className="p-6 text-white/60">Carregando alerta…</div>;
  }
  if (error || !data) {
    return (
      <div className="p-6 text-rose-300">
        Erro ao carregar alerta: {(error as Error)?.message ?? "desconhecido"}
      </div>
    );
  }

  const { alert, logs, totals, top, window: win } = data;
  const isResource = alert.alert_type === "resource_spike";

  return (
    <div className="p-6 max-w-6xl">
      <div className="mb-4">
        <Link
          to="/admin/alertas"
          className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Voltar para alertas
        </Link>
      </div>

      <header className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-amber-400" /> Detalhe do alerta
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span
              className={`text-[10px] font-bold px-2 py-1 rounded-full ${
                isResource
                  ? "bg-rose-500/15 text-rose-300"
                  : "bg-violet-500/15 text-violet-300"
              }`}
            >
              {isResource ? "RECURSO" : "IP"}
            </span>
            <code className="text-xs px-2 py-1 rounded bg-white/5 border border-white/10 font-mono">
              {alert.alert_key}
            </code>
            <span className="text-xs text-white/50 inline-flex items-center gap-1">
              <Clock className="w-3 h-3" /> {fmtTime(alert.created_at)} · {fmtAgo(alert.created_at)}
            </span>
            {alert.acknowledged_at ? (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" /> reconhecido
              </span>
            ) : (
              <span className="text-xs text-amber-300">em aberto</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 text-xs px-3 py-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} /> Atualizar
          </button>
          {!alert.acknowledged_at && (
            <button
              onClick={() => ackMut.mutate()}
              disabled={ackMut.isPending}
              className="text-xs px-3 py-2 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              Reconhecer alerta
            </button>
          )}
        </div>
      </header>

      {/* Mitigation action */}
      <div className="mb-6 rounded-xl border border-rose-500/20 bg-rose-500/[0.04] p-4 flex flex-wrap items-center gap-3">
        <ShieldOff className="w-5 h-5 text-rose-300" />
        <div className="text-sm">
          <div className="font-semibold text-rose-200">Bloquear agora</div>
          <div className="text-xs text-white/60">
            Cria uma mitigação manual para {isResource ? "este recurso" : "este IP"} pelo tempo escolhido.
            Tentativas futuras serão negadas com motivo {isResource ? "blocked_resource" : "blocked_ip"}.
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <select
            value={ttl}
            onChange={(e) => setTtl(Number(e.target.value))}
            className="text-xs px-2 py-1.5 rounded-lg bg-white/5 border border-white/10"
          >
            {[15, 30, 60, 120, 240, 720, 1440].map((n) => (
              <option key={n} value={n} className="bg-slate-900">
                {n >= 60 ? `${n / 60}h` : `${n} min`}
              </option>
            ))}
          </select>
          <button
            onClick={() => blockMut.mutate()}
            disabled={blockMut.isPending || blockMut.isSuccess}
            className="text-xs px-3 py-2 rounded-lg bg-rose-500/20 text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
          >
            {blockMut.isSuccess ? "Bloqueio criado ✓" : blockMut.isPending ? "Bloqueando…" : "Bloquear agora"}
          </button>
        </div>
        {blockMut.error ? (
          <div className="basis-full text-xs text-rose-300">
            Erro: {(blockMut.error as Error).message}
          </div>
        ) : null}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        <Stat label="Negadas (janela)" value={totals.denied} tone="amber" />
        <Stat label="No alerta" value={alert.denied_count} tone="rose" />
        <Stat label="Usuários únicos" value={totals.unique_users} tone="violet" />
        <Stat label="IPs únicos" value={totals.unique_ips} tone="slate" />
        <Stat label="Anônimos" value={totals.anonymous} tone="slate" />
      </div>

      <div className="text-xs text-white/50 mb-4">
        Janela analisada: <code className="font-mono">{fmtTime(win.since)}</code> →{" "}
        <code className="font-mono">{fmtTime(win.until)}</code> · gatilho ≥ {alert.threshold} em{" "}
        {alert.window_minutes} min
      </div>

      {/* Top breakdowns */}
      <div className="grid md:grid-cols-2 gap-4 mb-6">
        <TopList
          icon={<ShieldAlert className="w-3.5 h-3.5" />}
          title={isResource ? "Motivos de negação" : "Recursos atingidos"}
          rows={isResource ? top.by_reason : top.by_resource}
        />
        <TopList
          icon={<Network className="w-3.5 h-3.5" />}
          title={isResource ? "IPs envolvidos" : "Motivos de negação"}
          rows={isResource ? top.by_ip : top.by_reason}
        />
        <TopList
          icon={<UserIcon className="w-3.5 h-3.5" />}
          title="Usuários mais bloqueados"
          rows={top.by_user.map((r) => ({
            key: r.key === "anon" ? "anônimo" : r.key.slice(0, 8) + "…",
            count: r.count,
          }))}
        />
        {isResource ? null : (
          <TopList
            icon={<ShieldAlert className="w-3.5 h-3.5" />}
            title="Recursos atingidos"
            rows={top.by_resource}
          />
        )}
      </div>

      {/* Logs table */}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-semibold text-white/80">
          Tentativas negadas ({logs.length})
        </h2>
        <select
          value={limit}
          onChange={(e) => setLimit(Number(e.target.value))}
          className="text-xs px-2 py-1.5 rounded-lg bg-white/5 border border-white/10"
        >
          {[100, 200, 300, 500].map((n) => (
            <option key={n} value={n} className="bg-slate-900">
              limite {n}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-left text-xs uppercase tracking-wide text-white/50">
            <tr>
              <th className="px-3 py-2">Quando</th>
              <th className="px-3 py-2">Usuário</th>
              <th className="px-3 py-2">Recurso</th>
              <th className="px-3 py-2">IP</th>
              <th className="px-3 py-2">Motivo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {logs.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-white/50">
                  Nenhum log encontrado para a janela.
                </td>
              </tr>
            )}
            {logs.map((l) => {
              const ip =
                l.metadata && typeof l.metadata === "object"
                  ? (l.metadata.ip as string | undefined)
                  : undefined;
              return (
                <tr key={l.id} className="hover:bg-white/5 align-top">
                  <td className="px-3 py-2 text-xs text-white/60 whitespace-nowrap">
                    {fmtTime(l.created_at)}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {l.user_id ? (
                      <div>
                        <div className="font-mono text-[11px] text-white/80">
                          {l.user_id.slice(0, 8)}…
                        </div>
                        {l.display_name && (
                          <div className="text-white/50">{l.display_name}</div>
                        )}
                      </div>
                    ) : (
                      <span className="text-white/40">anônimo</span>
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-white/80">{l.resource}</td>
                  <td className="px-3 py-2 font-mono text-xs text-white/70">{ip ?? "—"}</td>
                  <td className="px-3 py-2 text-xs text-rose-200">{l.reason ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({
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
      <div className="text-[10px] uppercase tracking-wider opacity-80">{label}</div>
      <div className="text-xl font-bold mt-1">{value}</div>
    </div>
  );
}

function TopList({
  title,
  icon,
  rows,
}: {
  title: string;
  icon: React.ReactNode;
  rows: { key: string; count: number }[];
}) {
  const max = rows[0]?.count ?? 1;
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-center gap-2 text-xs text-white/60 uppercase tracking-wider mb-3">
        {icon} {title}
      </div>
      {rows.length === 0 ? (
        <div className="text-xs text-white/40">Sem dados</div>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.key} className="text-xs">
              <div className="flex items-center justify-between gap-3 mb-1">
                <code className="font-mono text-white/80 truncate">{r.key}</code>
                <span className="text-white/60 tabular-nums">{r.count}</span>
              </div>
              <div className="h-1 rounded-full bg-white/5 overflow-hidden">
                <div
                  className="h-full bg-amber-400/70"
                  style={{ width: `${Math.max(4, (r.count / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
