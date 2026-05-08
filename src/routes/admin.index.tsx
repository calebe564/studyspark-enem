import { createFileRoute } from "@tanstack/react-router";
import { TrendingUp, TrendingDown, Users, DollarSign, Activity, Sparkles, ArrowUpRight, Zap, BookOpen, Trophy } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
});

const KPIS = [
  { label: "MRR", value: "R$ 487.230", trend: 12.4, icon: DollarSign, color: "from-emerald-400 to-cyan-500" },
  { label: "Usuários ativos", value: "82.421", trend: 8.1, icon: Users, color: "from-fuchsia-500 to-violet-500" },
  { label: "Taxa de conversão", value: "4.82%", trend: 1.3, icon: Activity, color: "from-amber-400 to-orange-500" },
  { label: "Engajamento IA", value: "61.7%", trend: -2.1, icon: Sparkles, color: "from-cyan-400 to-blue-500" },
];

function AdminDashboard() {
  const [bars, setBars] = useState<number[]>(Array(14).fill(0));
  useEffect(() => {
    const target = [42, 58, 71, 65, 80, 92, 76, 88, 95, 102, 88, 110, 124, 118];
    let frame = 0;
    const id = setInterval(() => {
      frame++;
      setBars(target.map((t) => (frame >= 30 ? t : Math.round(t * (frame / 30)))));
      if (frame >= 30) clearInterval(id);
    }, 30);
    return () => clearInterval(id);
  }, []);
  const max = Math.max(...bars, 1);

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-[10px] tracking-[0.3em] text-fuchsia-400 font-bold mb-2">VISÃO GERAL · TEMPO REAL</div>
          <h1 className="font-display text-3xl font-black">Boa noite, Admin.</h1>
          <p className="text-white/40 text-sm mt-1">Tudo operando. Aqui está o que aconteceu nas últimas 24h.</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Sistemas operacionais
          </div>
        </div>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {KPIS.map((k) => (
          <div key={k.label} className="relative rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-5 overflow-hidden group">
            <div className={`absolute -top-12 -right-12 w-32 h-32 rounded-full bg-gradient-to-br ${k.color} opacity-20 blur-2xl group-hover:opacity-40 transition`} />
            <div className="relative flex items-start justify-between mb-4">
              <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${k.color} grid place-items-center`}>
                <k.icon className="w-4 h-4 text-white" />
              </div>
              <div className={`flex items-center gap-0.5 text-[11px] font-bold ${k.trend >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {k.trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {k.trend >= 0 ? "+" : ""}{k.trend}%
              </div>
            </div>
            <div className="font-display text-2xl font-black tracking-tight">{k.value}</div>
            <div className="text-[11px] text-white/40 mt-0.5">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Chart + side */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-6">
          <div className="flex items-end justify-between mb-6">
            <div>
              <div className="font-display font-black text-lg">Receita · últimos 14 dias</div>
              <div className="text-xs text-white/40">Total bruto: R$ 138.420 (+18.4% vs. período anterior)</div>
            </div>
            <div className="flex items-center gap-1 text-[10px]">
              {["7D","14D","30D","90D"].map((p, i) => (
                <button key={p} className={`px-2.5 py-1 rounded-md ${i===1 ? "bg-white/[0.08] text-white" : "text-white/40 hover:text-white"}`}>{p}</button>
              ))}
            </div>
          </div>
          <div className="h-48 flex items-end gap-1.5">
            {bars.map((v, i) => (
              <div key={i} className="flex-1 flex flex-col items-center justify-end h-full">
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-fuchsia-500/80 via-violet-500/80 to-cyan-400/80 transition-all duration-500 hover:opacity-100"
                  style={{ height: `${(v / max) * 100}%`, minHeight: 4 }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-6">
          <div className="font-display font-black text-lg mb-4">Saúde da plataforma</div>
          {[
            { l: "API latência", v: "84ms", color: "emerald" },
            { l: "Edge functions", v: "ok", color: "emerald" },
            { l: "Fila de IA", v: "12 jobs", color: "amber" },
            { l: "Erros (1h)", v: "0", color: "emerald" },
          ].map((s) => (
            <div key={s.l} className="flex items-center justify-between py-2.5 border-b border-white/5 last:border-0">
              <div className="flex items-center gap-2 text-sm text-white/70">
                <span className={`w-1.5 h-1.5 rounded-full ${s.color === "emerald" ? "bg-emerald-400" : "bg-amber-400"} ${s.color==="emerald"?"animate-pulse":""}`} />
                {s.l}
              </div>
              <div className="text-sm font-mono">{s.v}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Activity feed */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="font-display font-black text-lg">Atividade recente</div>
            <button className="text-[11px] text-white/50 hover:text-white flex items-center gap-1">Ver tudo <ArrowUpRight className="w-3 h-3" /></button>
          </div>
          <div className="space-y-3">
            {[
              { i: Users, t: "Novo upgrade Premium", s: "Mariana S. — R$ 47/mês", c: "fuchsia" },
              { i: Trophy, t: "Aprovação registrada", s: "Lucas P. · UFRJ Medicina", c: "amber" },
              { i: BookOpen, t: "Conteúdo publicado", s: "Aula #218 · Função quadrática", c: "cyan" },
              { i: Zap, t: "Pico de uso de IA", s: "+340% em redações nas últimas 2h", c: "violet" },
            ].map((a, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-lg hover:bg-white/[0.03] transition">
                <div className={`w-8 h-8 rounded-lg bg-${a.c}-500/15 border border-${a.c}-500/30 grid place-items-center shrink-0`}>
                  <a.i className={`w-4 h-4 text-${a.c}-400`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium">{a.t}</div>
                  <div className="text-xs text-white/40">{a.s}</div>
                </div>
                <div className="text-[10px] text-white/30">há {i + 2}min</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-6">
          <div className="font-display font-black text-lg mb-4">Top métricas da semana</div>
          {[
            { l: "Tempo médio de estudo", v: "1h 47min", p: 78 },
            { l: "Taxa de retenção D7", v: "64%", p: 64 },
            { l: "Conclusão de simulados", v: "82%", p: 82 },
            { l: "NPS dos alunos", v: "9.1", p: 91 },
          ].map((m) => (
            <div key={m.l} className="mb-4 last:mb-0">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-white/60">{m.l}</span>
                <span className="font-bold">{m.v}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 transition-all duration-1000" style={{ width: `${m.p}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
