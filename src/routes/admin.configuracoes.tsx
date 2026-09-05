import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getPremiumAlertSettings,
  updatePremiumAlertSettings,
  type PremiumAlertSettings,
} from "@/lib/premium-alert-settings.functions";
import { Settings, Save, RefreshCw, AlertTriangle, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { AccountDangerZone } from "@/components/AccountDangerZone";

export const Route = createFileRoute("/admin/configuracoes")({
  component: SettingsPage,
  head: () => ({
    meta: [
      { title: "Configurações · Admin · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type FormState = Omit<PremiumAlertSettings, "updated_by" | "updated_at">;

const FIELDS: Array<{
  key: keyof FormState;
  label: string;
  hint: string;
  min: number;
  max: number;
  suffix: string;
  group: "detection" | "escalation";
}> = [
  { key: "window_minutes", label: "Janela de detecção", hint: "Período analisado a cada execução do detector.", min: 1, max: 240, suffix: "min", group: "detection" },
  { key: "cooldown_minutes", label: "Cooldown entre alertas", hint: "Evita disparar o mesmo alerta repetidamente.", min: 1, max: 1440, suffix: "min", group: "detection" },
  { key: "resource_threshold", label: "Threshold por recurso", hint: "Quantas tentativas negadas no mesmo recurso disparam alerta.", min: 1, max: 10000, suffix: "tent.", group: "detection" },
  { key: "ip_threshold", label: "Threshold por IP", hint: "Quantas tentativas negadas do mesmo IP disparam alerta.", min: 1, max: 10000, suffix: "tent.", group: "detection" },
  { key: "escalation_alerts", label: "Alertas para escalar", hint: "Nº de alertas seguidos antes de bloquear automaticamente.", min: 1, max: 100, suffix: "alertas", group: "escalation" },
  { key: "escalation_window_min", label: "Janela de escalonamento", hint: "Período usado para contar alertas que disparam mitigação.", min: 1, max: 1440, suffix: "min", group: "escalation" },
  { key: "auto_block_ttl_min_ip", label: "TTL bloqueio (IP)", hint: "Duração do bloqueio automático aplicado a um IP.", min: 1, max: 10080, suffix: "min", group: "escalation" },
  { key: "auto_block_ttl_min_resource", label: "TTL bloqueio (recurso)", hint: "Duração do bloqueio automático aplicado a um recurso.", min: 1, max: 10080, suffix: "min", group: "escalation" },
];

function SettingsPage() {
  const load = useServerFn(getPremiumAlertSettings);
  const update = useServerFn(updatePremiumAlertSettings);
  const qc = useQueryClient();

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["premium-alert-settings"],
    queryFn: () => load({ data: undefined }),
  });

  const [form, setForm] = useState<FormState | null>(null);

  useEffect(() => {
    if (data?.settings && !form) {
      const s = data.settings;
      setForm({
        window_minutes: s.window_minutes,
        cooldown_minutes: s.cooldown_minutes,
        resource_threshold: s.resource_threshold,
        ip_threshold: s.ip_threshold,
        escalation_alerts: s.escalation_alerts,
        escalation_window_min: s.escalation_window_min,
        auto_block_ttl_min_ip: s.auto_block_ttl_min_ip,
        auto_block_ttl_min_resource: s.auto_block_ttl_min_resource,
      });
    }
  }, [data, form]);

  const mut = useMutation({
    mutationFn: (payload: FormState) => update({ data: payload }),
    onSuccess: () => {
      toast.success("Configurações salvas");
      qc.invalidateQueries({ queryKey: ["premium-alert-settings"] });
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : "Falha ao salvar";
      toast.error(msg);
    },
  });

  const setField = (k: keyof FormState, v: number) => {
    setForm((prev) => (prev ? { ...prev, [k]: v } : prev));
  };

  const resetForm = () => {
    if (!data?.settings) return;
    const s = data.settings;
    setForm({
      window_minutes: s.window_minutes,
      cooldown_minutes: s.cooldown_minutes,
      resource_threshold: s.resource_threshold,
      ip_threshold: s.ip_threshold,
      escalation_alerts: s.escalation_alerts,
      escalation_window_min: s.escalation_window_min,
      auto_block_ttl_min_ip: s.auto_block_ttl_min_ip,
      auto_block_ttl_min_resource: s.auto_block_ttl_min_resource,
    });
  };

  const groups = [
    { id: "detection" as const, title: "Detecção de picos", icon: AlertTriangle, accent: "text-amber-400" },
    { id: "escalation" as const, title: "Mitigação automática", icon: ShieldOff, accent: "text-rose-400" },
  ];

  return (
    <div className="p-6 max-w-4xl">
      <header className="flex items-start justify-between mb-6">
        <div>
          <div className="text-[10px] tracking-[0.3em] text-fuchsia-400 font-bold mb-2">
            CONFIGURAÇÕES
          </div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <Settings className="w-6 h-6 text-fuchsia-400" /> Alertas Premium
          </h1>
          <p className="text-sm text-white/60 mt-1 max-w-2xl">
            Ajuste thresholds, janela de detecção, cooldown e regras de mitigação
            automática. As alterações entram em vigor na próxima execução do detector
            (a cada ~5 min).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="h-9 px-3 rounded-lg border border-white/10 bg-white/[0.03] text-xs hover:bg-white/10 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} /> Recarregar
          </button>
          <Link
            to="/admin/alertas"
            className="h-9 px-3 rounded-lg border border-white/10 bg-white/[0.03] text-xs hover:bg-white/10 flex items-center"
          >
            Ver alertas
          </Link>
        </div>
      </header>

      {isLoading || !form ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-white/50 text-sm">
          Carregando…
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => {
            const Icon = g.icon;
            const fields = FIELDS.filter((f) => f.group === g.id);
            return (
              <section
                key={g.id}
                className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-6"
              >
                <div className="flex items-center gap-2 mb-4">
                  <Icon className={`w-4 h-4 ${g.accent}`} />
                  <h2 className="font-display font-bold text-base">{g.title}</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {fields.map((f) => (
                    <label key={f.key} className="block">
                      <div className="text-xs font-semibold text-white/80 mb-1">{f.label}</div>
                      <div className="relative">
                        <input
                          type="number"
                          min={f.min}
                          max={f.max}
                          value={form[f.key]}
                          onChange={(e) =>
                            setField(f.key, Math.max(f.min, Math.min(f.max, Number(e.target.value) || f.min)))
                          }
                          className="w-full h-10 pl-3 pr-14 rounded-lg bg-black/30 border border-white/10 text-sm focus:outline-none focus:border-fuchsia-400/60"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/40 uppercase tracking-wider">
                          {f.suffix}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/40 mt-1 leading-snug">{f.hint}</p>
                    </label>
                  ))}
                </div>
              </section>
            );
          })}

          <footer className="flex items-center justify-between gap-3 pt-2">
            <div className="text-[11px] text-white/40">
              {data?.settings.updated_at
                ? `Última atualização: ${new Date(data.settings.updated_at).toLocaleString("pt-BR")}`
                : "Configurações padrão"}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={resetForm}
                disabled={mut.isPending}
                className="h-10 px-4 rounded-lg border border-white/10 bg-white/[0.03] text-xs hover:bg-white/10 disabled:opacity-50"
              >
                Descartar
              </button>
              <button
                onClick={() => form && mut.mutate(form)}
                disabled={mut.isPending}
                className="h-10 px-4 rounded-lg bg-fuchsia-500 hover:bg-fuchsia-400 text-black text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {mut.isPending ? "Salvando…" : "Salvar configurações"}
              </button>
            </div>
          </footer>

          <AccountDangerZone />
        </div>
      )}
    </div>
  );
}
