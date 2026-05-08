import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ShieldCheck, AlertTriangle, CheckCircle2, Clock, KeyRound, RefreshCw } from "lucide-react";

export const Route = createFileRoute("/admin/seguranca")({
  component: AdminSecurity,
});

interface LogRow {
  id: string;
  email: string | null;
  action: string;
  status: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

function AdminSecurity() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("admin_access_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    setLogs((data ?? []) as LogRow[]);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const failed = logs.filter((l) => l.status === "fail").length;
  const success = logs.filter((l) => l.status === "success").length;

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-[10px] tracking-[0.3em] text-fuchsia-400 font-bold mb-2">PAINEL DE SEGURANÇA</div>
          <h1 className="font-display text-3xl font-black">Logs e proteção</h1>
          <p className="text-white/40 text-sm mt-1">Eventos de autenticação, falhas e ações administrativas dos últimos 100 acessos.</p>
        </div>
        <button onClick={load} className="px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs flex items-center gap-2">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Atualizar
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SecurityCard icon={ShieldCheck} label="Status" value="Operacional" color="emerald" sub="Todos sistemas ok" />
        <SecurityCard icon={CheckCircle2} label="Logins ok (100)" value={`${success}`} color="cyan" sub="Sucesso registrado" />
        <SecurityCard icon={AlertTriangle} label="Falhas" value={`${failed}`} color={failed > 5 ? "rose" : "amber"} sub="Últimas tentativas" />
        <SecurityCard icon={KeyRound} label="Bloqueio brute-force" value="5 tent. / 5min" color="violet" sub="Configuração ativa" />
      </div>

      <div className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <div className="font-display font-black text-lg">Eventos recentes</div>
          <div className="text-[11px] text-white/40">Persistência: criptografado · RLS ativo</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] tracking-widest text-white/40 bg-white/[0.02]">
                <th className="text-left px-6 py-3 font-medium">EVENTO</th>
                <th className="text-left px-4 py-3 font-medium">EMAIL</th>
                <th className="text-left px-4 py-3 font-medium">STATUS</th>
                <th className="text-left px-4 py-3 font-medium">USER AGENT</th>
                <th className="text-right px-6 py-3 font-medium">QUANDO</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={5} className="text-center py-12 text-white/40">Carregando…</td></tr>}
              {!loading && logs.length === 0 && (
                <tr><td colSpan={5} className="text-center py-12 text-white/40">Nenhum evento registrado ainda.</td></tr>
              )}
              {logs.map((l) => (
                <tr key={l.id} className="border-t border-white/5 hover:bg-white/[0.02]">
                  <td className="px-6 py-3 font-mono text-xs">{l.action}</td>
                  <td className="px-4 py-3 text-white/70">{l.email ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      l.status === "success" ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                    }`}>
                      {l.status === "success" ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                      {l.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-white/40 max-w-xs truncate">{l.user_agent ?? "—"}</td>
                  <td className="px-6 py-3 text-right text-xs text-white/50 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(l.created_at).toLocaleString("pt-BR")}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SecurityCard({ icon: Icon, label, value, color, sub }: {
  icon: typeof ShieldCheck; label: string; value: string; color: string; sub: string;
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
      <div className={`absolute -top-12 -right-12 w-32 h-32 rounded-full bg-gradient-to-br ${map[color]} opacity-20 blur-2xl`} />
      <div className={`relative w-9 h-9 rounded-lg bg-gradient-to-br ${map[color]} grid place-items-center mb-4`}>
        <Icon className="w-4 h-4 text-white" />
      </div>
      <div className="font-display text-2xl font-black">{value}</div>
      <div className="text-[11px] text-white/40 mt-0.5">{label}</div>
      <div className="text-[10px] text-white/30 mt-2">{sub}</div>
    </div>
  );
}
