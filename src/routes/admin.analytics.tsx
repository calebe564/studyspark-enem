import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  BarChart3, GraduationCap, PenLine, FileText, Crown, Sparkles,
  Loader2, AlertTriangle, ArrowDown,
} from "lucide-react";
import {
  getFunnelOverview,
  type FunnelContextSummary,
  type FunnelContext,
  type FunnelStepName,
} from "@/lib/funnel.functions";

export const Route = createFileRoute("/admin/analytics")({
  component: AdminAnalytics,
});

const STEP_LABELS: Record<FunnelStepName, string> = {
  landing_view: "Landing",
  diagnostic_started: "Diagnóstico iniciado",
  diagnostic_completed: "Diagnóstico concluído",
  premium_block_viewed: "Bloqueio Premium visto",
  checkout_started: "Checkout iniciado",
  checkout_completed: "Pagamento confirmado",
};

const CONTEXT_META: Record<FunnelContext, { label: string; icon: typeof GraduationCap; color: string }> = {
  aulas: { label: "Aulas", icon: GraduationCap, color: "text-sky-500" },
  redacao: { label: "Redação", icon: PenLine, color: "text-fuchsia-500" },
  simulados: { label: "Simulados", icon: FileText, color: "text-emerald-500" },
  premium: { label: "Premium", icon: Crown, color: "text-amber-500" },
  geral: { label: "Geral", icon: Sparkles, color: "text-primary" },
};

const RANGES = [
  { label: "7d", value: 7 },
  { label: "30d", value: 30 },
  { label: "90d", value: 90 },
];

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

function AdminAnalytics() {
  const fetchOverview = useServerFn(getFunnelOverview);
  const [rangeDays, setRangeDays] = useState(30);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["admin", "funnel", rangeDays],
    queryFn: () => fetchOverview({ data: { rangeDays } }),
  });

  const featuredContexts: FunnelContext[] = ["aulas", "redacao", "simulados"];

  const totals = useMemo(() => {
    if (!data) return null;
    const acc: Record<FunnelStepName, number> = {
      landing_view: 0, diagnostic_started: 0, diagnostic_completed: 0,
      premium_block_viewed: 0, checkout_started: 0, checkout_completed: 0,
    };
    for (const c of data.contexts) {
      for (const s of Object.keys(acc) as FunnelStepName[]) acc[s] += c.counts[s];
    }
    const start = acc.landing_view || acc.diagnostic_started;
    const overall = start > 0 ? acc.checkout_completed / start : 0;
    return { counts: acc, overall };
  }, [data]);

  return (
    <div className="space-y-6">
      <header className="flex items-start sm:items-center justify-between gap-4 flex-col sm:flex-row">
        <div>
          <Badge variant="outline" className="mb-2">Inteligência da plataforma</Badge>
          <h1 className="font-display text-2xl md:text-3xl font-bold flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-primary" /> Funil de conversão
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Landing → Diagnóstico → Bloqueio Premium → Checkout → Sucesso, segmentado por contexto.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {RANGES.map((r) => (
            <Button
              key={r.value}
              size="sm"
              variant={rangeDays === r.value ? "default" : "outline"}
              onClick={() => setRangeDays(r.value)}
            >
              {r.label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : "Atualizar"}
          </Button>
        </div>
      </header>

      {isLoading && (
        <Card className="p-10 flex items-center justify-center text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Carregando funil…
        </Card>
      )}

      {isError && (
        <Card className="p-6 border-destructive/40 bg-destructive/5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-destructive shrink-0" />
          <div>
            <div className="font-semibold">Não foi possível carregar o funil</div>
            <div className="text-sm text-muted-foreground">
              {error instanceof Error ? error.message : "Tente novamente em instantes."}
            </div>
          </div>
        </Card>
      )}

      {data && totals && (
        <>
          {/* KPIs globais */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KPI label="Landing" value={totals.counts.landing_view} />
            <KPI label="Diagnóstico" value={totals.counts.diagnostic_completed} />
            <KPI label="Checkout iniciado" value={totals.counts.checkout_started} />
            <KPI
              label="Conversão global"
              value={pct(totals.overall)}
              accent
            />
          </div>

          {/* Funil por contexto destacado */}
          <div className="grid lg:grid-cols-3 gap-4">
            {featuredContexts.map((ctx) => {
              const summary = data.contexts.find((c) => c.context === ctx);
              if (!summary) return null;
              return <FunnelCard key={ctx} summary={summary} steps={data.steps} />;
            })}
          </div>

          {/* Demais contextos */}
          <div>
            <h2 className="text-sm font-semibold text-muted-foreground mb-2">Outros contextos</h2>
            <div className="grid md:grid-cols-2 gap-4">
              {data.contexts
                .filter((c) => !featuredContexts.includes(c.context))
                .map((c) => (
                  <FunnelCard key={c.context} summary={c} steps={data.steps} compact />
                ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function KPI({ label, value, accent }: { label: string; value: number | string; accent?: boolean }) {
  return (
    <Card className={`p-4 ${accent ? "border-primary/40 bg-primary/5" : ""}`}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-2xl font-bold mt-1 ${accent ? "text-primary" : ""}`}>{value}</div>
    </Card>
  );
}

function FunnelCard({
  summary,
  steps,
  compact,
}: {
  summary: FunnelContextSummary;
  steps: FunnelStepName[];
  compact?: boolean;
}) {
  const meta = CONTEXT_META[summary.context];
  const Icon = meta.icon;
  const top = summary.counts[steps[0]] || summary.counts.diagnostic_started || 0;

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center">
            <Icon className={`w-5 h-5 ${meta.color}`} />
          </div>
          <div>
            <div className="font-semibold">{meta.label}</div>
            <div className="text-xs text-muted-foreground">
              Conversão global: <span className="font-medium text-foreground">{pct(summary.overall)}</span>
            </div>
          </div>
        </div>
      </div>

      <ul className="space-y-2.5">
        {steps.map((s, idx) => {
          const count = summary.counts[s];
          const share = top > 0 ? count / top : 0;
          const rate = summary.rates[s];
          return (
            <li key={s}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="flex items-center gap-1.5">
                  {idx > 0 && <ArrowDown className="w-3 h-3 text-muted-foreground" />}
                  <span className="font-medium">{STEP_LABELS[s]}</span>
                </span>
                <span className="tabular-nums">
                  <span className="font-semibold">{count}</span>
                  {idx > 0 && rate !== undefined && (
                    <span className={`ml-2 text-[11px] ${rate >= 0.5 ? "text-emerald-500" : rate >= 0.2 ? "text-amber-500" : "text-muted-foreground"}`}>
                      {pct(rate)}
                    </span>
                  )}
                </span>
              </div>
              <Progress value={share * 100} className={compact ? "h-1" : "h-1.5"} />
            </li>
          );
        })}
      </ul>

      {summary.failures > 0 && (
        <div className="mt-4 pt-3 border-t border-border/60">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium text-destructive">Falhas de checkout</span>
            <span className="tabular-nums">
              <span className="font-semibold">{summary.failures}</span>
              <span className="ml-2 text-[11px] text-destructive">{pct(summary.failureRate)}</span>
            </span>
          </div>
          <ul className="space-y-1 text-[11px] text-muted-foreground">
            {Object.entries(summary.failuresByReason)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 4)
              .map(([reason, n]) => (
                <li key={reason} className="flex justify-between">
                  <span>{reason}</span>
                  <span className="tabular-nums font-medium text-foreground">{n}</span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
