import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft, User, BookOpen, GraduationCap, History, BarChart3,
  MessageSquare, DollarSign, Award, Flame, Clock, Send,
} from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherCard } from "@/components/teacher/TeacherCard";
import { getCrmStudent, sendCrmMessage } from "@/lib/teacher-crm.functions";

export const Route = createFileRoute("/dashboard-professor/alunos/$id")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Perfil do aluno · PROVAZ" },
      { name: "description", content: "Perfil completo do aluno: cursos, notas, histórico, gráficos, mensagens, financeiro e certificados." },
      { property: "og:title", content: "Perfil do aluno · PROVAZ" },
      { property: "og:description", content: "Visão 360º do aluno no CRM do professor." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <Detail />
      </TeacherLayout>
    </RoleGuard>
  );
}

const TABS = [
  { id: "perfil", label: "Perfil", icon: User },
  { id: "cursos", label: "Cursos", icon: BookOpen },
  { id: "notas", label: "Notas", icon: GraduationCap },
  { id: "historico", label: "Histórico", icon: History },
  { id: "graficos", label: "Gráficos", icon: BarChart3 },
  { id: "mensagens", label: "Mensagens", icon: MessageSquare },
  { id: "financeiro", label: "Financeiro", icon: DollarSign },
  { id: "certificados", label: "Certificados", icon: Award },
] as const;

const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dt = (v?: string | null) => (v ? new Date(v).toLocaleDateString("pt-BR") : "—");
const dtt = (v?: string | null) => (v ? new Date(v).toLocaleString("pt-BR") : "—");

function Detail() {
  const { id } = Route.useParams();
  const get = useServerFn(getCrmStudent);
  const send = useServerFn(sendCrmMessage);
  const qc = useQueryClient();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("perfil");
  const [msg, setMsg] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["crm-student", id],
    queryFn: () => get({ data: { studentId: id } }),
  });

  const sendMut = useMutation({
    mutationFn: (body: string) => send({ data: { studentId: id, body } }),
    onSuccess: () => {
      setMsg("");
      toast.success("Mensagem enviada");
      qc.invalidateQueries({ queryKey: ["crm-student", id] });
    },
    onError: () => toast.error("Não foi possível enviar a mensagem"),
  });

  if (isLoading) return <div className="p-10 text-center text-white/50 text-sm">Carregando perfil…</div>;
  if (error || !data)
    return (
      <div className="p-10 text-center text-white/60 text-sm space-y-3">
        <p>Não foi possível carregar este aluno.</p>
        <Link to="/dashboard-professor/alunos" className="text-emerald-300">Voltar para alunos</Link>
      </div>
    );

  const p = data.profile;
  const s = data.summary;

  return (
    <div className="p-4 md:p-6 space-y-5">
      <Link to="/dashboard-professor/alunos" className="inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white">
        <ArrowLeft className="w-4 h-4" /> Alunos
      </Link>

      <TeacherCard glow="none" className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 grid place-items-center text-xl font-bold text-black overflow-hidden">
            {p.avatar_url ? (
              <img src={p.avatar_url} alt={`Foto de ${p.display_name ?? "aluno"}`} className="w-full h-full object-cover" />
            ) : (
              (p.display_name?.[0] ?? "A").toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl md:text-2xl font-bold truncate">{p.display_name ?? "Aluno"}</h1>
            <p className="text-white/50 text-sm truncate">{p.email ?? "email indisponível"}</p>
            <p className="text-white/40 text-xs mt-0.5">
              {data.subscription?.plan ?? "free"} · {data.subscription?.status ?? "sem assinatura"} · desde {dt(p.created_at)}
            </p>
          </div>
          <div className="ml-auto grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <Stat label="Sequência" value={`${data.progress?.streak_days ?? 0}`} icon={<Flame className="w-3.5 h-3.5 text-amber-300" />} />
            <Stat label="Tempo" value={`${Math.round(s.minutes_studied / 60)}h`} icon={<Clock className="w-3.5 h-3.5 text-white/40" />} />
            <Stat label="Redações" value={`${s.essays_sent}`} />
            <Stat label="Média" value={s.avg_score != null ? `${s.avg_score}` : "—"} />
          </div>
        </div>
      </TeacherCard>

      <div className="flex gap-1 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-sm whitespace-nowrap border transition-colors ${
              tab === t.id
                ? "bg-emerald-400/10 border-emerald-400/40 text-emerald-200"
                : "bg-white/[0.03] border-white/10 text-white/60 hover:text-white"
            }`}
          >
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>

      <TeacherCard glow="none" className="p-5">
        {tab === "perfil" && (
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <Info label="Nome" value={p.display_name ?? "—"} />
            <Info label="Email" value={p.email ?? "—"} />
            <Info label="Plano" value={`${data.subscription?.plan ?? "free"} (${data.subscription?.status ?? "—"})`} />
            <Info label="Renovação" value={dt(data.subscription?.current_period_end)} />
            <Info label="Turmas" value={data.classes.map((c: any) => c.name).join(", ") || "—"} />
            <Info label="Cursos" value={data.courses.map((c: any) => c.title).join(", ") || "—"} />
            <Info label="Nível / XP" value={`${data.progress?.level ?? 1} · ${data.progress?.xp_total ?? 0} XP`} />
            <Info label="Último acesso" value={dt(data.progress?.last_xp_date)} />
            <Info label="Frequência registrada" value={`${data.attendance.length} sessões`} />
            <Info label="Avaliações deixadas" value={`${data.reviews.length}`} />
          </div>
        )}

        {tab === "cursos" && (
          <Table
            head={["Curso", "Matéria", "Nível", "Aulas", "Status"]}
            rows={data.courses.map((c: any) => [c.title, c.subject ?? "—", c.level ?? "—", c.total_lessons ?? 0, c.status])}
            empty="Nenhum curso vinculado às turmas deste aluno."
          />
        )}

        {tab === "notas" && (
          <div className="space-y-6">
            <Section title="Redações">
              <Table
                head={["Enviada", "Status", "C1", "C2", "C3", "C4", "C5", "Total"]}
                rows={data.essays.map((e: any) => [
                  dt(e.submitted_at), e.status, e.c1_score ?? "—", e.c2_score ?? "—", e.c3_score ?? "—",
                  e.c4_score ?? "—", e.c5_score ?? "—", e.total_score ?? "—",
                ])}
                empty="Nenhuma redação enviada para você."
              />
            </Section>
            <Section title="Simulados disponíveis">
              <Table
                head={["Simulado", "Status", "Nota mínima", "Criado"]}
                rows={data.exams.map((e: any) => [e.title, e.status, e.passing_score ?? "—", dt(e.created_at)])}
                empty="Nenhum simulado criado."
              />
            </Section>
          </div>
        )}

        {tab === "historico" && (
          <div className="space-y-6">
            <Section title="Atividade recente (XP)">
              <Table
                head={["Data", "Origem", "Área", "XP"]}
                rows={data.events.slice(0, 40).map((e: any) => [dtt(e.created_at), e.source, e.area ?? "—", e.xp])}
                empty="Sem atividade registrada."
              />
            </Section>
            <Section title="Tarefas de estudo">
              <Table
                head={["Data", "Área", "Tópico", "Tipo", "Status", "Min"]}
                rows={data.tasks.slice(0, 30).map((t: any) => [
                  dt(t.scheduled_date), t.area ?? "—", t.topic ?? "—", t.kind ?? "—", t.status, t.duration_minutes ?? 0,
                ])}
                empty="Sem tarefas registradas."
              />
            </Section>
            <Section title="Frequência">
              <Table
                head={["Data", "Status"]}
                rows={data.attendance.map((a: any) => [dt(a.session_date), a.status])}
                empty="Sem registros de presença."
              />
            </Section>
          </div>
        )}

        {tab === "graficos" && (
          <div className="space-y-6">
            <Section title="XP nos últimos 30 dias">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.xpSeries}>
                    <defs>
                      <linearGradient id="xpGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34d399" stopOpacity={0.6} />
                        <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="date" tickFormatter={(v: string) => v.slice(5)} stroke="rgba(255,255,255,0.4)" fontSize={11} />
                    <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} />
                    <Tooltip
                      contentStyle={{ background: "#0b1220", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }}
                    />
                    <Area type="monotone" dataKey="xp" stroke="#34d399" fill="url(#xpGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Section>
            <Section title="Evolução das redações">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={[...data.essays]
                      .filter((e: any) => typeof e.total_score === "number")
                      .reverse()
                      .map((e: any, i: number) => ({ n: `#${i + 1}`, nota: e.total_score }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="n" stroke="rgba(255,255,255,0.4)" fontSize={11} />
                    <YAxis domain={[0, 1000]} stroke="rgba(255,255,255,0.4)" fontSize={11} />
                    <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }} />
                    <Area type="monotone" dataKey="nota" stroke="#22d3ee" fill="rgba(34,211,238,0.15)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Section>
          </div>
        )}

        {tab === "mensagens" && (
          <div className="space-y-4">
            <div className="max-h-[380px] overflow-y-auto space-y-2 pr-1">
              {data.messages.length === 0 ? (
                <p className="text-white/50 text-sm">Nenhuma mensagem ainda. Envie a primeira.</p>
              ) : (
                data.messages.map((m: any) => (
                  <div
                    key={m.id}
                    className={`max-w-[75%] rounded-xl px-3 py-2 text-sm ${
                      m.sender_id === id
                        ? "bg-white/[0.05] border border-white/10"
                        : "ml-auto bg-emerald-400/10 border border-emerald-400/30"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.body}</p>
                    <span className="block text-[10px] text-white/40 mt-1">{dtt(m.created_at)}</span>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (msg.trim()) sendMut.mutate(msg.trim());
              }}
              className="flex gap-2"
            >
              <input
                value={msg}
                onChange={(e) => setMsg(e.target.value)}
                placeholder="Escreva uma mensagem para o aluno…"
                className="flex-1 h-10 px-3 rounded-lg bg-white/[0.04] border border-white/10 text-sm placeholder:text-white/30 focus:outline-none focus:border-emerald-400/40"
              />
              <button
                type="submit"
                disabled={sendMut.isPending || !msg.trim()}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg bg-emerald-400/15 border border-emerald-400/40 text-emerald-200 text-sm disabled:opacity-40"
              >
                <Send className="w-4 h-4" /> Enviar
              </button>
            </form>
          </div>
        )}

        {tab === "financeiro" && (
          <div className="space-y-4">
            <p className="text-sm text-white/60">
              Receita líquida gerada por este aluno: <strong className="text-white">{brl(s.revenue_cents)}</strong>
            </p>
            <Table
              head={["Data", "Bruto", "Desconto", "Líquido", "Status"]}
              rows={data.sales.map((x: any) => [
                dt(x.created_at), brl(x.gross_cents ?? 0), brl(x.discount_cents ?? 0), brl(x.net_cents ?? 0), x.status,
              ])}
              empty="Nenhuma compra registrada."
            />
          </div>
        )}

        {tab === "certificados" && (
          <Table
            head={["Curso", "Nota", "Código", "Status", "Concluído"]}
            rows={data.certificates.map((c: any) => [
              c.course_title, c.final_score ?? "—", c.verification_code, c.status, dt(c.completed_at),
            ])}
            empty="Nenhum certificado emitido para este aluno."
          />
        )}
      </TeacherCard>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="px-3 py-2 rounded-lg bg-white/[0.03] border border-white/10">
      <div className="text-[10px] uppercase tracking-wider text-white/40">{label}</div>
      <div className="flex items-center justify-center gap-1 font-semibold tabular-nums">{icon}{value}</div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-white/40">{label}</div>
      <div className="text-white/85">{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h2 className="text-sm font-semibold text-white/80">{title}</h2>
      {children}
    </div>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: (string | number)[][]; empty: string }) {
  if (!rows.length) return <p className="text-white/50 text-sm">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-white/40 border-b border-white/5">
            {head.map((h) => (
              <th key={h} className="px-3 py-2">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-white/5 last:border-0">
              {r.map((c, j) => (
                <td key={j} className="px-3 py-2 text-white/75">{String(c)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
