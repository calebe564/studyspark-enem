import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "framer-motion";
import {
  AreaChart, Area, PieChart, Pie, Cell, XAxis, YAxis,
  Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import {
  LifeBuoy, Inbox, Clock, CheckCircle2, AlertTriangle, Send,
  ArrowLeftRight, Search, X, MessageSquare, Lock, History, User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  getSupportOverview, listSupportTickets, getSupportTicketDetail,
  replyToTicket, updateTicketStatus, transferTicket, listSupportAgents,
  type SupportTicket,
} from "@/lib/support.functions";

export const Route = createFileRoute("/super-admin/suporte")({
  component: SupportHub,
  head: () => ({ meta: [{ title: "Central de Suporte · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

const PIE = ["#22d3ee", "#8b5cf6", "#f59e0b", "#ef4444"];

function SupportHub() {
  const overviewFn = useServerFn(getSupportOverview);
  const listFn = useServerFn(listSupportTickets);
  const [filters, setFilters] = useState<{ status?: string; priority?: string; q?: string }>({});
  const [openId, setOpenId] = useState<string | null>(null);

  const { data: overview } = useQuery({
    queryKey: ["support-overview"],
    queryFn: () => overviewFn({ data: undefined }),
    refetchInterval: 30_000,
  });
  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ["support-tickets", filters],
    queryFn: () => listFn({ data: filters }),
  });

  const k = overview?.kpis;

  return (
    <div className="sa-root px-4 sm:px-6 py-6 space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-[10px] tracking-[0.22em] uppercase font-bold text-[var(--sa-primary-hover)]">
            Suporte · Atendimento
          </div>
          <h1 className="text-2xl font-bold text-[var(--sa-text)] mt-1 flex items-center gap-2">
            <LifeBuoy className="w-6 h-6" /> Central de Suporte
          </h1>
          <p className="text-[12.5px] text-[var(--sa-text-soft)] max-w-xl mt-1">
            Responda usuários, transfira chamados, encerre tickets e acompanhe o histórico completo de cada atendimento.
          </p>
        </div>
      </header>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        <Kpi label="Total" value={k?.total ?? 0} icon={Inbox} />
        <Kpi label="Abertos" value={k?.abertos ?? 0} icon={Inbox} tone="sky" />
        <Kpi label="Pendentes" value={k?.pendentes ?? 0} icon={Clock} tone="amber" />
        <Kpi label="Resolvidos" value={k?.resolvidos ?? 0} icon={CheckCircle2} tone="emerald" />
        <Kpi label="Urgentes" value={k?.urgentes ?? 0} icon={AlertTriangle} tone="rose" />
        <Kpi label="Resolução média" value={`${k?.avgResolutionHours ?? 0}h`} icon={Clock} />
      </div>

      {/* Charts */}
      {overview && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="sa-card p-4 lg:col-span-2">
            <h3 className="text-[13px] font-semibold text-[var(--sa-text)] mb-3">Chamados — últimos 14 dias</h3>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={overview.series.ticketsDaily}>
                <defs>
                  <linearGradient id="gSup" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="d" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "#0b1020", border: "1px solid #1f2a44", borderRadius: 8 }} />
                <Area type="monotone" dataKey="v" stroke="#6366f1" strokeWidth={2} fill="url(#gSup)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="sa-card p-4">
            <h3 className="text-[13px] font-semibold text-[var(--sa-text)] mb-3">Por prioridade</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={overview.series.byPriority} dataKey="value" nameKey="name" outerRadius={75} innerRadius={42}>
                  {overview.series.byPriority.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
                </Pie>
                <Legend wrapperStyle={{ fontSize: 11, color: "#94a3b8" }} />
                <Tooltip contentStyle={{ background: "#0b1020", border: "1px solid #1f2a44", borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--sa-text-faint)]" />
          <input
            className="sa-input pl-8 w-[260px]"
            placeholder="Buscar por assunto…"
            value={filters.q ?? ""}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value || undefined }))}
          />
        </div>
        <select className="sa-input" value={filters.status ?? ""} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value || undefined }))}>
          <option value="">Todos status</option>
          <option value="aberto">Aberto</option><option value="pendente">Pendente</option>
          <option value="resolvido">Resolvido</option><option value="fechado">Fechado</option>
        </select>
        <select className="sa-input" value={filters.priority ?? ""} onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value || undefined }))}>
          <option value="">Toda prioridade</option>
          <option value="urgente">Urgente</option><option value="alta">Alta</option>
          <option value="normal">Normal</option><option value="baixa">Baixa</option>
        </select>
      </div>

      {/* Table */}
      <div className="sa-card overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead className="text-[10.5px] uppercase tracking-wider text-[var(--sa-text-faint)]">
            <tr>
              <Th>Assunto</Th><Th>Usuário</Th><Th>Status</Th><Th>Prioridade</Th>
              <Th>Atribuído</Th><Th>Última atividade</Th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="py-6 text-center text-[var(--sa-text-faint)]">Carregando…</td></tr>}
            {!isLoading && tickets.map((t) => (
              <tr key={t.id} onClick={() => setOpenId(t.id)} className="border-t border-[var(--sa-border)] hover:bg-white/[0.03] cursor-pointer">
                <Td className="font-semibold text-[var(--sa-text)]">{t.subject}
                  <div className="text-[11px] text-[var(--sa-text-faint)] font-normal">{t.category}</div>
                </Td>
                <Td className="text-[var(--sa-text-soft)]">
                  <div>{t.user_name ?? "—"}</div>
                  <div className="text-[11px] text-[var(--sa-text-faint)]">{t.user_email ?? t.user_id.slice(0, 8)}</div>
                </Td>
                <Td><StatusPill status={t.status} /></Td>
                <Td><PriorityPill p={t.priority} /></Td>
                <Td className="text-[11px] text-[var(--sa-text-soft)]">{t.assignee_email ?? "—"}</Td>
                <Td className="text-[11px] text-[var(--sa-text-faint)]">{new Date(t.last_activity_at).toLocaleString("pt-BR")}</Td>
              </tr>
            ))}
            {!isLoading && tickets.length === 0 && (
              <tr><td colSpan={6} className="py-10 text-center text-[var(--sa-text-faint)]">Nenhum chamado encontrado.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {openId && <TicketDrawer id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}

/* ============================== Drawer ============================== */

function TicketDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const detailFn = useServerFn(getSupportTicketDetail);
  const agentsFn = useServerFn(listSupportAgents);
  const replyFn = useServerFn(replyToTicket);
  const statusFn = useServerFn(updateTicketStatus);
  const transferFn = useServerFn(transferTicket);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["support-detail", id],
    queryFn: () => detailFn({ data: { id } }),
  });
  const { data: agents = [] } = useQuery({
    queryKey: ["support-agents"],
    queryFn: () => agentsFn({ data: undefined }),
  });

  const [reply, setReply] = useState("");
  const [internal, setInternal] = useState(false);

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["support-detail", id] });
    qc.invalidateQueries({ queryKey: ["support-tickets"] });
    qc.invalidateQueries({ queryKey: ["support-overview"] });
  };

  const sendReply = useMutation({
    mutationFn: () => replyFn({ data: { ticket_id: id, body: reply, visibility: internal ? "internal" : "public" } }),
    onSuccess: () => { setReply(""); toast.success(internal ? "Nota interna salva" : "Resposta enviada"); invalidateAll(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const changeStatus = useMutation({
    mutationFn: (status: SupportTicket["status"]) => statusFn({ data: { id, status } }),
    onSuccess: () => { toast.success("Status atualizado"); invalidateAll(); },
  });
  const reassign = useMutation({
    mutationFn: (assignee_id: string | null) => transferFn({ data: { id, assignee_id } }),
    onSuccess: () => { toast.success("Chamado transferido"); invalidateAll(); },
  });

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <motion.aside
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full overflow-y-auto"
        style={{ background: "var(--sa-bg)", borderLeft: "1px solid var(--sa-border)" }}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-[var(--sa-border)]"
          style={{ background: "color-mix(in oklab, var(--sa-bg) 88%, transparent)", backdropFilter: "blur(10px)" }}>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-[var(--sa-text-faint)] font-semibold">Chamado</div>
            <div className="font-semibold text-[var(--sa-text)] truncate">{data?.ticket.subject ?? "…"}</div>
          </div>
          <button onClick={onClose} className="text-[var(--sa-text-soft)] hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        {isLoading || !data ? (
          <div className="p-6 text-[var(--sa-text-faint)]">Carregando…</div>
        ) : (
          <div className="p-5 space-y-5">
            {/* Meta */}
            <div className="sa-card p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={data.ticket.status} />
                <PriorityPill p={data.ticket.priority} />
                <span className="text-[11px] text-[var(--sa-text-faint)]">#{data.ticket.id.slice(0, 8)}</span>
                <span className="ml-auto text-[11px] text-[var(--sa-text-faint)]">
                  Criado em {new Date(data.ticket.created_at).toLocaleString("pt-BR")}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-[12px]">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[var(--sa-text-faint)] font-semibold mb-0.5">Usuário</div>
                  <div className="text-[var(--sa-text)]">{data.ticket.user_name ?? data.ticket.user_email ?? data.ticket.user_id}</div>
                  <div className="text-[11px] text-[var(--sa-text-soft)]">{data.ticket.user_email}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[var(--sa-text-faint)] font-semibold mb-0.5">Atribuído a</div>
                  <select
                    className="sa-input text-[12px]"
                    value={data.ticket.assigned_to ?? ""}
                    onChange={(e) => reassign.mutate(e.target.value || null)}
                  >
                    <option value="">— Ninguém —</option>
                    {agents.map((a) => <option key={a.id} value={a.id}>{a.email ?? a.id.slice(0, 8)}</option>)}
                  </select>
                </div>
              </div>
              {data.ticket.description && (
                <div className="text-[12.5px] text-[var(--sa-text-soft)] whitespace-pre-wrap border-t border-[var(--sa-border)] pt-3">
                  {data.ticket.description}
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--sa-border)]">
                <ActionBtn onClick={() => changeStatus.mutate("aberto")} disabled={data.ticket.status === "aberto"}>Reabrir</ActionBtn>
                <ActionBtn onClick={() => changeStatus.mutate("pendente")} disabled={data.ticket.status === "pendente"}>Marcar pendente</ActionBtn>
                <ActionBtn onClick={() => changeStatus.mutate("resolvido")} disabled={data.ticket.status === "resolvido"} tone="emerald">Resolver</ActionBtn>
                <ActionBtn onClick={() => changeStatus.mutate("fechado")} disabled={data.ticket.status === "fechado"} tone="rose">Encerrar</ActionBtn>
              </div>
            </div>

            {/* Conversa */}
            <div className="space-y-3">
              <h3 className="text-[12px] uppercase tracking-wider font-semibold text-[var(--sa-text-faint)] flex items-center gap-2">
                <MessageSquare className="w-3.5 h-3.5" /> Conversa
              </h3>
              {data.messages.length === 0 && (
                <div className="text-[12px] text-[var(--sa-text-faint)] italic">Nenhuma mensagem trocada ainda.</div>
              )}
              {data.messages.map((m) => {
                const isAgent = m.author_role === "agent";
                const isInternal = m.visibility === "internal";
                return (
                  <div key={m.id} className={`sa-card p-3 ${isInternal ? "border-amber-500/40 bg-amber-500/[0.04]" : ""}`}>
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-semibold ${isAgent ? "text-[var(--sa-primary-hover)]" : "text-[var(--sa-text)]"}`}>
                          {isAgent ? "Agente" : "Usuário"}{m.author_email ? ` · ${m.author_email}` : ""}
                        </span>
                        {isInternal && <span className="inline-flex items-center gap-1 text-amber-300"><Lock className="w-3 h-3" /> Nota interna</span>}
                      </div>
                      <span className="text-[var(--sa-text-faint)]">{new Date(m.created_at).toLocaleString("pt-BR")}</span>
                    </div>
                    <div className="text-[12.5px] text-[var(--sa-text-soft)] whitespace-pre-wrap">{m.body}</div>
                  </div>
                );
              })}
            </div>

            {/* Resposta */}
            <div className="sa-card p-3 space-y-2">
              <textarea
                className="sa-input font-mono"
                rows={4}
                placeholder={internal ? "Adicione uma nota interna (não visível ao usuário)…" : "Responda ao usuário…"}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
              />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-[12px] text-[var(--sa-text-soft)]">
                  <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
                  <Lock className="w-3 h-3" /> Nota interna
                </label>
                <button
                  className="sa-btn sa-btn-primary"
                  disabled={!reply.trim() || sendReply.isPending}
                  onClick={() => sendReply.mutate()}
                >
                  <Send className="w-3.5 h-3.5" /> {sendReply.isPending ? "Enviando…" : "Enviar"}
                </button>
              </div>
            </div>

            {/* Histórico */}
            <div className="space-y-2">
              <h3 className="text-[12px] uppercase tracking-wider font-semibold text-[var(--sa-text-faint)] flex items-center gap-2">
                <History className="w-3.5 h-3.5" /> Histórico de atendimento
              </h3>
              <ol className="relative border-l border-[var(--sa-border)] pl-4 space-y-2">
                {data.events.map((e) => (
                  <li key={e.id} className="text-[11.5px]">
                    <span className="absolute -left-[5px] mt-1 w-2 h-2 rounded-full bg-[var(--sa-primary)]" />
                    <span className="text-[var(--sa-text)] font-semibold">{prettyEvent(e.event_type)}</span>
                    {e.actor_email && <span className="text-[var(--sa-text-soft)]"> · {e.actor_email}</span>}
                    <span className="text-[var(--sa-text-faint)]"> · {new Date(e.created_at).toLocaleString("pt-BR")}</span>
                    {e.detail && Object.keys(e.detail as object).length > 0 && (
                      <div className="text-[11px] text-[var(--sa-text-faint)]">{JSON.stringify(e.detail)}</div>
                    )}
                  </li>
                ))}
                {data.events.length === 0 && (
                  <li className="text-[var(--sa-text-faint)] italic">Sem eventos registrados.</li>
                )}
              </ol>
            </div>
          </div>
        )}
      </motion.aside>
    </div>
  );
}

function prettyEvent(t: string) {
  return ({
    reply: "Resposta enviada",
    status_change: "Status alterado",
    transfer: "Chamado transferido",
    created: "Chamado criado",
  } as Record<string, string>)[t] ?? t;
}

/* ============================== UI atoms ============================== */

function Th({ children }: { children: React.ReactNode }) {
  return <th className="text-left font-semibold py-2 px-3">{children}</th>;
}
function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`py-2.5 px-3 align-middle ${className}`}>{children}</td>;
}
function Kpi({ label, value, icon: Icon, tone }: { label: string; value: number | string; icon: typeof Inbox; tone?: "sky"|"amber"|"emerald"|"rose" }) {
  const toneColor = tone ? ({
    sky: "text-sky-300", amber: "text-amber-300", emerald: "text-emerald-300", rose: "text-rose-300",
  } as Record<string, string>)[tone] : "text-[var(--sa-primary-hover)]";
  return (
    <motion.div whileHover={{ y: -2 }} className="sa-card p-4">
      <Icon className={`w-4 h-4 ${toneColor}`} />
      <div className="text-[11px] uppercase tracking-wider text-[var(--sa-text-soft)] font-semibold mt-2">{label}</div>
      <div className="text-xl font-bold text-[var(--sa-text)] mt-0.5">{value}</div>
    </motion.div>
  );
}
function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    aberto: "bg-sky-500/10 text-sky-300 border-sky-500/30",
    pendente: "bg-amber-500/10 text-amber-300 border-amber-500/30",
    resolvido: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
    fechado: "bg-slate-500/10 text-slate-300 border-slate-500/30",
  };
  return <span className={`inline-block text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md border ${map[status] ?? "bg-white/5 border-white/10"}`}>{status}</span>;
}
function PriorityPill({ p }: { p: string }) {
  const map: Record<string, string> = {
    baixa: "bg-slate-500/10 text-slate-300 border-slate-500/30",
    normal: "bg-indigo-500/10 text-indigo-300 border-indigo-500/30",
    alta: "bg-orange-500/10 text-orange-300 border-orange-500/30",
    urgente: "bg-rose-500/10 text-rose-300 border-rose-500/30",
  };
  return <span className={`inline-block text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md border ${map[p] ?? "bg-white/5 border-white/10"}`}>{p}</span>;
}
function ActionBtn({ children, onClick, disabled, tone }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; tone?: "emerald"|"rose" }) {
  const accent = tone === "emerald"
    ? "border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
    : tone === "rose"
    ? "border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
    : "border-[var(--sa-border)] text-[var(--sa-text-soft)] hover:text-white hover:bg-white/5";
  return (
    <button disabled={disabled} onClick={onClick}
      className={`px-2.5 py-1.5 rounded-md text-[11.5px] border transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 ${accent}`}>
      {children}
    </button>
  );
}
// Imports used only for icon prop typing - keep tree-shake happy
void ArrowLeftRight; void UserIcon;
