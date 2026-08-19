import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Wallet, Banknote } from "lucide-react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherCard } from "@/components/teacher/TeacherCard";
import { TeacherKpi } from "@/components/teacher/TeacherKpi";
import { getTeacherFinance, requestPayout } from "@/lib/teacher-finance.functions";

export const Route = createFileRoute("/dashboard-professor/financeiro")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Financeiro · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <Finance />
      </TeacherLayout>
    </RoleGuard>
  );
}

const brl = (c: number) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Finance() {
  const fetchFinance = useServerFn(getTeacherFinance);
  const payout = useServerFn(requestPayout);
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["teacher-finance"],
    queryFn: () => fetchFinance(),
    staleTime: 30_000,
  });

  const mut = useMutation({
    mutationFn: (cents: number) => payout({ data: { amount_cents: cents, method: "pix" } }),
    onSuccess: () => {
      toast.success("Saque solicitado");
      setAmount("");
      qc.invalidateQueries({ queryKey: ["teacher-finance"] });
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao solicitar saque"),
  });

  const submit = () => {
    const cents = Math.round(Number(amount.replace(",", ".")) * 100);
    if (!Number.isFinite(cents) || cents < 1000) {
      toast.error("Valor mínimo de saque: R$ 10,00");
      return;
    }
    if (cents > (data?.availableCents ?? 0)) {
      toast.error("Valor acima do saldo disponível");
      return;
    }
    mut.mutate(cents);
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-emerald-300">
          <Wallet className="w-4 h-4" /> Monetização · Financeiro
        </div>
        <h1 className="text-2xl md:text-3xl font-bold">Financeiro</h1>
        <p className="text-white/60 text-sm">
          Receita, comissões, saldo disponível e histórico de saques.
        </p>
      </header>

      {isLoading ? (
        <div className="text-white/50 text-sm">Carregando dados financeiros…</div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <TeacherKpi icon={Wallet} label="Receita total" value={brl(data?.totalRevenueCents ?? 0)} accent="emerald" />
            <TeacherKpi icon={Wallet} label="Receita do mês" value={brl(data?.monthRevenueCents ?? 0)} accent="cyan" />
            <TeacherKpi icon={Banknote} label="Saldo disponível" value={brl(data?.availableCents ?? 0)} accent="violet" />
            <TeacherKpi icon={Banknote} label="Comissões da plataforma" value={brl(data?.platformFeeCents ?? 0)} accent="amber" />
          </div>

          <TeacherCard glow="none" className="p-4">
            <div className="text-sm font-medium mb-3">Receita - últimos 30 dias</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.timeseries ?? []}>
                  <defs>
                    <linearGradient id="fin" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34d399" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "rgba(255,255,255,.4)" }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "rgba(255,255,255,.4)" }} tickLine={false} axisLine={false} width={40} />
                  <Tooltip
                    formatter={(v: number) => brl(v)}
                    contentStyle={{ background: "#0B1410", border: "1px solid rgba(255,255,255,.1)", borderRadius: 8, fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="revenue_cents" stroke="#34d399" fill="url(#fin)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </TeacherCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <TeacherCard glow="emerald" className="p-4 space-y-3">
              <div className="text-sm font-medium">Solicitar saque</div>
              <p className="text-xs text-white/50">
                Disponível: <strong className="text-white/80">{brl(data?.availableCents ?? 0)}</strong> ·
                Em processamento: {brl(data?.pendingPayoutCents ?? 0)} · Já pago: {brl(data?.paidOutCents ?? 0)}
              </p>
              <div className="flex gap-2">
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Valor em R$"
                  inputMode="decimal"
                  className="flex-1 h-10 px-3 rounded-lg bg-white/[0.04] border border-white/10 text-sm placeholder:text-white/30 focus:outline-none focus:border-emerald-400/40"
                />
                <button
                  onClick={submit}
                  disabled={mut.isPending}
                  className="h-10 px-4 rounded-lg bg-emerald-400/15 border border-emerald-400/30 text-emerald-200 text-sm disabled:opacity-40"
                >
                  Solicitar
                </button>
              </div>

              <div className="pt-2 space-y-1.5">
                {(data?.payouts ?? []).length === 0 ? (
                  <div className="text-xs text-white/40">Nenhum saque solicitado.</div>
                ) : (
                  (data?.payouts ?? []).map((p) => (
                    <div key={p.id} className="flex items-center justify-between text-xs text-white/60">
                      <span>{new Date(p.created_at).toLocaleDateString("pt-BR")}</span>
                      <span className="tabular-nums">{brl(p.amount_cents)}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10">{p.status}</span>
                    </div>
                  ))
                )}
              </div>
            </TeacherCard>

            <TeacherCard glow="none" className="p-4">
              <div className="text-sm font-medium mb-3">Histórico de vendas</div>
              {(data?.sales ?? []).length === 0 ? (
                <div className="text-xs text-white/40">Nenhuma venda registrada.</div>
              ) : (
                <div className="space-y-1.5 max-h-72 overflow-y-auto">
                  {(data?.sales ?? []).map((s) => (
                    <div key={s.id} className="flex items-center justify-between text-xs text-white/65">
                      <span className="truncate max-w-[45%]">{s.course_title ?? "Curso"}</span>
                      <span>{new Date(s.created_at).toLocaleDateString("pt-BR")}</span>
                      <span className="tabular-nums">{brl(s.net_cents)}</span>
                    </div>
                  ))}
                </div>
              )}
            </TeacherCard>
          </div>
        </>
      )}
    </div>
  );
}
