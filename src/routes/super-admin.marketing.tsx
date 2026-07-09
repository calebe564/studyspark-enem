import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "framer-motion";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import {
  Megaphone, Tag, Send, Globe, Users, Mail, MessageCircle,
  Plus, Search, Trash2, Play, Pause, CheckCircle2, X, BarChart3,
  TrendingUp, MousePointerClick, Eye, DollarSign,
} from "lucide-react";
import { toast } from "sonner";
import {
  getMarketingOverview,
  listCoupons, upsertCoupon, deleteCoupon,
  listCampaigns, upsertCampaign, setCampaignStatus, deleteCampaign,
  listLandings, upsertLanding, deleteLanding,
  sendCampaignBlast,
  listLeads,
} from "@/lib/marketing.functions";

export const Route = createFileRoute("/super-admin/marketing")({
  component: MarketingHub,
  head: () => ({ meta: [{ title: "Central de Marketing · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

type Tab = "dashboard" | "campanhas" | "cupons" | "landings" | "envios" | "leads";

const TABS: { id: Tab; label: string; icon: typeof Megaphone }[] = [
  { id: "dashboard",  label: "Dashboard",     icon: BarChart3 },
  { id: "campanhas",  label: "Campanhas",     icon: Megaphone },
  { id: "cupons",     label: "Cupons",        icon: Tag },
  { id: "landings",   label: "Landing pages", icon: Globe },
  { id: "envios",     label: "Envios",        icon: Send },
  { id: "leads",      label: "Leads",         icon: Users },
];

const BRL = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const PIE_COLORS = ["#6366f1", "#8b5cf6", "#22d3ee", "#f59e0b", "#ec4899"];

function MarketingHub() {
  const [tab, setTab] = useState<Tab>("dashboard");

  return (
    <div className="sa-root px-4 sm:px-6 py-6 space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-[10px] tracking-[0.22em] uppercase font-bold text-[var(--sa-primary-hover)]">
            Marketing · Performance
          </div>
          <h1 className="text-2xl font-bold text-[var(--sa-text)] mt-1">Central de Marketing</h1>
          <p className="text-[12.5px] text-[var(--sa-text-soft)] max-w-xl mt-1">
            Cupons, campanhas, landing pages, envios e leads — métricas de receita, abertura, clique e conversão em um só lugar.
          </p>
        </div>
      </header>

      <nav className="flex flex-wrap gap-1 p-1 rounded-xl border border-[var(--sa-border)] bg-white/[0.02] w-fit">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative flex items-center gap-2 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold transition ${
                active ? "text-white" : "text-[var(--sa-text-soft)] hover:text-white"
              }`}
              style={active ? { background: "var(--sa-gradient)" } : undefined}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </nav>

      <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {tab === "dashboard"  && <DashboardTab />}
        {tab === "campanhas"  && <CampaignsTab />}
        {tab === "cupons"     && <CouponsTab />}
        {tab === "landings"   && <LandingsTab />}
        {tab === "envios"     && <SendTab />}
        {tab === "leads"      && <LeadsTab />}
      </motion.div>
    </div>
  );
}

/* ============================== Dashboard ============================== */

function DashboardTab() {
  const overviewFn = useServerFn(getMarketingOverview);
  const { data, isLoading } = useQuery({
    queryKey: ["marketing-overview"],
    queryFn: () => overviewFn({ data: undefined }),
    refetchInterval: 60_000,
  });

  if (isLoading || !data) return <Skeleton lines={6} />;
  const k = data.kpis;

  const kpis = [
    { label: "Leads gerados", value: k.leads.toLocaleString("pt-BR"), sub: `+${k.leadsNew} nos últimos 30d`, icon: Users },
    { label: "Conversões",    value: k.conversions.toLocaleString("pt-BR"), sub: `${k.conversionRatePct}% taxa`, icon: TrendingUp },
    { label: "Receita campanhas", value: BRL(k.revenueCents / 100), sub: `${k.activeCampaigns} ativas`, icon: DollarSign },
    { label: "Taxa de abertura", value: `${k.openRatePct}%`, sub: `${k.opened.toLocaleString("pt-BR")} aberturas`, icon: Eye },
    { label: "Taxa de clique",   value: `${k.clickRatePct}%`, sub: `${k.clicked.toLocaleString("pt-BR")} cliques`, icon: MousePointerClick },
    { label: "Enviados",         value: k.sent.toLocaleString("pt-BR"), sub: `${k.couponsActive} cupons · ${k.landingsPublished} landings`, icon: Send },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpis.map((kpi) => (
          <motion.div key={kpi.label} whileHover={{ y: -2 }} className="sa-card p-4">
            <div className="flex items-center justify-between mb-2">
              <kpi.icon className="w-4 h-4 text-[var(--sa-primary-hover)]" />
            </div>
            <div className="text-[11px] uppercase tracking-wider text-[var(--sa-text-soft)] font-semibold">{kpi.label}</div>
            <div className="text-xl font-bold text-[var(--sa-text)] mt-1">{kpi.value}</div>
            <div className="text-[10.5px] text-[var(--sa-text-faint)] mt-0.5">{kpi.sub}</div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="sa-card p-4 lg:col-span-2">
          <h3 className="text-[13px] font-semibold text-[var(--sa-text)] mb-3">Leads — últimos 30 dias</h3>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={data.series.leadsDaily}>
              <defs>
                <linearGradient id="gLeads" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.6} />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="d" tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "#0b1020", border: "1px solid #1f2a44", borderRadius: 8 }} />
              <Area type="monotone" dataKey="v" stroke="#8b5cf6" strokeWidth={2} fill="url(#gLeads)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="sa-card p-4">
          <h3 className="text-[13px] font-semibold text-[var(--sa-text)] mb-3">Mix de canal</h3>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={data.series.channelMix} dataKey="value" nameKey="name" outerRadius={80} innerRadius={45}>
                {data.series.channelMix.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Legend wrapperStyle={{ fontSize: 11, color: "#94a3b8" }} />
              <Tooltip contentStyle={{ background: "#0b1020", border: "1px solid #1f2a44", borderRadius: 8 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="sa-card p-4">
          <h3 className="text-[13px] font-semibold text-[var(--sa-text)] mb-3">Funil de marketing</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.series.funnel}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="stage" tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "#0b1020", border: "1px solid #1f2a44", borderRadius: 8 }} />
              <Bar dataKey="v" fill="#6366f1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="sa-card p-4">
          <h3 className="text-[13px] font-semibold text-[var(--sa-text)] mb-3">Receita por campanha</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.series.revenueByCampaign} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <Tooltip
                formatter={(v: number) => BRL(v)}
                contentStyle={{ background: "#0b1020", border: "1px solid #1f2a44", borderRadius: 8 }}
              />
              <Bar dataKey="v" fill="#22d3ee" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="sa-card p-4">
        <h3 className="text-[13px] font-semibold text-[var(--sa-text)] mb-3">Top campanhas</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="text-[10.5px] uppercase tracking-wider text-[var(--sa-text-faint)]">
              <tr>
                <Th>Campanha</Th><Th>Canal</Th><Th>Status</Th>
                <Th>Enviados</Th><Th>Aberturas</Th><Th>Cliques</Th>
                <Th>Conversões</Th><Th>Receita</Th>
              </tr>
            </thead>
            <tbody>
              {data.topCampaigns.map((c) => (
                <tr key={c.id} className="border-t border-[var(--sa-border)]">
                  <Td className="font-semibold text-[var(--sa-text)]">{c.name}</Td>
                  <Td><ChannelBadge ch={c.channel} /></Td>
                  <Td><StatusPill status={c.status} /></Td>
                  <Td>{c.sent.toLocaleString("pt-BR")}</Td>
                  <Td>{c.opened.toLocaleString("pt-BR")} <span className="text-[var(--sa-text-faint)]">({c.openRate}%)</span></Td>
                  <Td>{c.clicked.toLocaleString("pt-BR")} <span className="text-[var(--sa-text-faint)]">({c.clickRate}%)</span></Td>
                  <Td>{c.converted.toLocaleString("pt-BR")}</Td>
                  <Td className="font-semibold text-emerald-300">{BRL(c.revenue)}</Td>
                </tr>
              ))}
              {data.topCampaigns.length === 0 && (
                <tr><td colSpan={8} className="text-center py-8 text-[var(--sa-text-faint)]">Sem campanhas ainda.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================== Campaigns ============================== */

type Campaign = Awaited<ReturnType<typeof listCampaigns>>[number];

function CampaignsTab() {
  const listFn = useServerFn(listCampaigns);
  const upsertFn = useServerFn(upsertCampaign);
  const statusFn = useServerFn(setCampaignStatus);
  const delFn = useServerFn(deleteCampaign);
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["mk-campaigns"], queryFn: () => listFn({ data: undefined }) });

  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState("");
  const [channelF, setChannelF] = useState("");
  const [editing, setEditing] = useState<Partial<Campaign> | null>(null);

  const filtered = useMemo(() => data.filter((c) => {
    if (q && !c.name.toLowerCase().includes(q.toLowerCase())) return false;
    if (statusF && c.status !== statusF) return false;
    if (channelF && c.channel !== channelF) return false;
    return true;
  }), [data, q, statusF, channelF]);

  const save = useMutation({
    mutationFn: (payload: Partial<Campaign>) => upsertFn({ data: payload as never }),
    onSuccess: () => { toast.success("Campanha salva"); setEditing(null); qc.invalidateQueries({ queryKey: ["mk-campaigns"] }); qc.invalidateQueries({ queryKey: ["marketing-overview"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const setStatus = useMutation({
    mutationFn: (v: { id: string; status: Campaign["status"] }) => statusFn({ data: v }),
    onSuccess: () => { toast.success("Status atualizado"); qc.invalidateQueries({ queryKey: ["mk-campaigns"] }); },
  });
  const del = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: () => { toast.success("Excluído"); qc.invalidateQueries({ queryKey: ["mk-campaigns"] }); },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Buscar por nome…" />
        <Select value={statusF} onChange={setStatusF} options={[["", "Todos status"], ["rascunho","Rascunho"],["agendada","Agendada"],["ativa","Ativa"],["pausada","Pausada"],["concluida","Concluída"]]} />
        <Select value={channelF} onChange={setChannelF} options={[["","Todos canais"],["email","Email"],["whatsapp","WhatsApp"],["landing","Landing"],["multi","Multi"]]} />
        <button className="sa-btn sa-btn-primary ml-auto" onClick={() => setEditing({ name: "", channel: "email", status: "rascunho" })}>
          <Plus className="w-3.5 h-3.5" /> Nova campanha
        </button>
      </div>

      <div className="sa-card overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead className="text-[10.5px] uppercase tracking-wider text-[var(--sa-text-faint)]">
            <tr>
              <Th>Nome</Th><Th>Canal</Th><Th>Status</Th>
              <Th>Enviados</Th><Th>Abertura</Th><Th>Clique</Th><Th>Receita</Th><Th>Ações</Th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={8} className="py-6 text-center text-[var(--sa-text-faint)]">Carregando…</td></tr>}
            {!isLoading && filtered.map((c) => {
              const s = c.sent_count ?? 0;
              const o = c.opened_count ?? 0;
              const cl = c.clicked_count ?? 0;
              return (
                <tr key={c.id} className="border-t border-[var(--sa-border)] hover:bg-white/[0.02]">
                  <Td className="font-semibold text-[var(--sa-text)]">
                    {c.name}
                    {c.description && <div className="text-[11px] text-[var(--sa-text-faint)] font-normal">{c.description}</div>}
                  </Td>
                  <Td><ChannelBadge ch={c.channel} /></Td>
                  <Td><StatusPill status={c.status} /></Td>
                  <Td>{s.toLocaleString("pt-BR")}</Td>
                  <Td>{s ? ((o / s) * 100).toFixed(1) : "0"}%</Td>
                  <Td>{s ? ((cl / s) * 100).toFixed(1) : "0"}%</Td>
                  <Td className="text-emerald-300 font-semibold">{BRL(Number(c.revenue_cents ?? 0) / 100)}</Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      {c.status !== "ativa" && (
                        <IconBtn title="Ativar" onClick={() => setStatus.mutate({ id: c.id, status: "ativa" })}><Play className="w-3.5 h-3.5" /></IconBtn>
                      )}
                      {c.status === "ativa" && (
                        <IconBtn title="Pausar" onClick={() => setStatus.mutate({ id: c.id, status: "pausada" })}><Pause className="w-3.5 h-3.5" /></IconBtn>
                      )}
                      <IconBtn title="Concluir" onClick={() => setStatus.mutate({ id: c.id, status: "concluida" })}><CheckCircle2 className="w-3.5 h-3.5" /></IconBtn>
                      <IconBtn title="Editar" onClick={() => setEditing(c)}>✎</IconBtn>
                      <IconBtn title="Excluir" danger onClick={() => confirm("Excluir campanha?") && del.mutate(c.id)}><Trash2 className="w-3.5 h-3.5" /></IconBtn>
                    </div>
                  </Td>
                </tr>
              );
            })}
            {!isLoading && filtered.length === 0 && (
              <tr><td colSpan={8} className="py-10 text-center text-[var(--sa-text-faint)]">Nenhuma campanha encontrada.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing.id ? "Editar campanha" : "Nova campanha"} onClose={() => setEditing(null)}>
          <CampaignForm initial={editing} onSubmit={(p) => save.mutate(p)} submitting={save.isPending} />
        </Modal>
      )}
    </div>
  );
}

function CampaignForm({ initial, onSubmit, submitting }: { initial: Partial<Campaign>; onSubmit: (p: Partial<Campaign>) => void; submitting: boolean }) {
  const [f, setF] = useState<Partial<Campaign>>(initial);
  const set = <K extends keyof Campaign>(k: K, v: Campaign[K] | null | undefined) => setF((p) => ({ ...p, [k]: v }));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(f); }} className="space-y-3">
      <Field label="Nome"><input className="sa-input" required value={f.name ?? ""} onChange={(e) => set("name", e.target.value)} /></Field>
      <Field label="Descrição"><textarea className="sa-input" rows={2} value={f.description ?? ""} onChange={(e) => set("description", e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Canal">
          <select className="sa-input" value={f.channel ?? "email"} onChange={(e) => set("channel", e.target.value as Campaign["channel"])}>
            <option value="email">Email</option><option value="whatsapp">WhatsApp</option>
            <option value="landing">Landing</option><option value="multi">Multi-canal</option>
          </select>
        </Field>
        <Field label="Status">
          <select className="sa-input" value={f.status ?? "rascunho"} onChange={(e) => set("status", e.target.value as Campaign["status"])}>
            <option value="rascunho">Rascunho</option><option value="agendada">Agendada</option>
            <option value="ativa">Ativa</option><option value="pausada">Pausada</option><option value="concluida">Concluída</option>
          </select>
        </Field>
      </div>
      <Field label="Público-alvo"><input className="sa-input" value={f.audience ?? ""} onChange={(e) => set("audience", e.target.value)} placeholder="Ex.: alunos premium" /></Field>
      <Field label="Assunto"><input className="sa-input" value={f.subject ?? ""} onChange={(e) => set("subject", e.target.value)} /></Field>
      <Field label="Conteúdo"><textarea className="sa-input font-mono" rows={6} value={f.content ?? ""} onChange={(e) => set("content", e.target.value)} /></Field>
      <div className="flex justify-end gap-2 pt-2">
        <button type="submit" disabled={submitting} className="sa-btn sa-btn-primary">{submitting ? "Salvando…" : "Salvar"}</button>
      </div>
    </form>
  );
}

/* =============================== Coupons =============================== */

type Coupon = Awaited<ReturnType<typeof listCoupons>>[number];

function CouponsTab() {
  const listFn = useServerFn(listCoupons);
  const upsertFn = useServerFn(upsertCoupon);
  const delFn = useServerFn(deleteCoupon);
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["mk-coupons"], queryFn: () => listFn({ data: undefined }) });

  const [editing, setEditing] = useState<Partial<Coupon> | null>(null);
  const save = useMutation({
    mutationFn: (p: Partial<Coupon>) => upsertFn({ data: p as never }),
    onSuccess: () => { toast.success("Cupom salvo"); setEditing(null); qc.invalidateQueries({ queryKey: ["mk-coupons"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: () => { toast.success("Excluído"); qc.invalidateQueries({ queryKey: ["mk-coupons"] }); },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button className="sa-btn sa-btn-primary" onClick={() => setEditing({ code: "", discount_type: "percent", discount_value: 10, is_active: true })}>
          <Plus className="w-3.5 h-3.5" /> Novo cupom
        </button>
      </div>
      <div className="sa-card overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead className="text-[10.5px] uppercase tracking-wider text-[var(--sa-text-faint)]">
            <tr><Th>Código</Th><Th>Desconto</Th><Th>Usos</Th><Th>Validade</Th><Th>Status</Th><Th>Ações</Th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="py-6 text-center text-[var(--sa-text-faint)]">Carregando…</td></tr>}
            {data.map((c) => (
              <tr key={c.id} className="border-t border-[var(--sa-border)]">
                <Td><span className="font-mono font-bold text-[var(--sa-text)]">{c.code}</span></Td>
                <Td>{c.discount_type === "percent" ? `${c.discount_value}%` : BRL(Number(c.discount_value))}</Td>
                <Td>{c.used_count}{c.max_uses ? ` / ${c.max_uses}` : ""}</Td>
                <Td className="text-[11px] text-[var(--sa-text-soft)]">{c.valid_until ? new Date(c.valid_until).toLocaleDateString("pt-BR") : "Sem prazo"}</Td>
                <Td>{c.is_active ? <span className="text-emerald-300">Ativo</span> : <span className="text-rose-300">Inativo</span>}</Td>
                <Td>
                  <div className="flex gap-1">
                    <IconBtn onClick={() => setEditing(c)}>✎</IconBtn>
                    <IconBtn danger onClick={() => confirm("Excluir?") && del.mutate(c.id)}><Trash2 className="w-3.5 h-3.5" /></IconBtn>
                  </div>
                </Td>
              </tr>
            ))}
            {!isLoading && data.length === 0 && <tr><td colSpan={6} className="py-10 text-center text-[var(--sa-text-faint)]">Nenhum cupom cadastrado.</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && (
        <Modal title={editing.id ? "Editar cupom" : "Novo cupom"} onClose={() => setEditing(null)}>
          <CouponForm initial={editing} onSubmit={(p) => save.mutate(p)} submitting={save.isPending} />
        </Modal>
      )}
    </div>
  );
}

function CouponForm({ initial, onSubmit, submitting }: { initial: Partial<Coupon>; onSubmit: (p: Partial<Coupon>) => void; submitting: boolean }) {
  const [f, setF] = useState<Partial<Coupon>>(initial);
  const set = <K extends keyof Coupon>(k: K, v: Coupon[K] | null | undefined) => setF((p) => ({ ...p, [k]: v }));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit({ ...f, discount_value: Number(f.discount_value ?? 0) }); }} className="space-y-3">
      <Field label="Código"><input className="sa-input uppercase font-mono" required value={f.code ?? ""} onChange={(e) => set("code", e.target.value.toUpperCase())} /></Field>
      <Field label="Descrição"><input className="sa-input" value={f.description ?? ""} onChange={(e) => set("description", e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tipo">
          <select className="sa-input" value={f.discount_type ?? "percent"} onChange={(e) => set("discount_type", e.target.value as Coupon["discount_type"])}>
            <option value="percent">Percentual (%)</option><option value="fixed">Fixo (R$)</option>
          </select>
        </Field>
        <Field label="Valor"><input type="number" min={0} step="0.01" className="sa-input" required value={Number(f.discount_value ?? 0)} onChange={(e) => set("discount_value", Number(e.target.value))} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Máx. usos (opcional)"><input type="number" min={0} className="sa-input" value={f.max_uses ?? ""} onChange={(e) => set("max_uses", e.target.value ? Number(e.target.value) : null)} /></Field>
        <Field label="Válido até"><input type="date" className="sa-input" value={f.valid_until ? String(f.valid_until).slice(0, 10) : ""} onChange={(e) => set("valid_until", e.target.value ? new Date(e.target.value).toISOString() : null)} /></Field>
      </div>
      <label className="flex items-center gap-2 text-[12.5px] text-[var(--sa-text-soft)]">
        <input type="checkbox" checked={!!f.is_active} onChange={(e) => set("is_active", e.target.checked)} /> Cupom ativo
      </label>
      <div className="flex justify-end"><button disabled={submitting} className="sa-btn sa-btn-primary">{submitting ? "Salvando…" : "Salvar"}</button></div>
    </form>
  );
}

/* ============================ Landing Pages ============================ */

type Landing = Awaited<ReturnType<typeof listLandings>>[number];

function LandingsTab() {
  const listFn = useServerFn(listLandings);
  const upsertFn = useServerFn(upsertLanding);
  const delFn = useServerFn(deleteLanding);
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["mk-landings"], queryFn: () => listFn({ data: undefined }) });

  const [editing, setEditing] = useState<Partial<Landing> | null>(null);
  const save = useMutation({
    mutationFn: (p: Partial<Landing>) => upsertFn({ data: p as never }),
    onSuccess: () => { toast.success("Landing salva"); setEditing(null); qc.invalidateQueries({ queryKey: ["mk-landings"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: () => { toast.success("Excluída"); qc.invalidateQueries({ queryKey: ["mk-landings"] }); },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button className="sa-btn sa-btn-primary" onClick={() => setEditing({ slug: "", title: "", status: "rascunho" })}>
          <Plus className="w-3.5 h-3.5" /> Nova landing
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {isLoading && <div className="text-[var(--sa-text-faint)]">Carregando…</div>}
        {data.map((l) => {
          const conv = l.visits ? ((l.conversions / l.visits) * 100).toFixed(1) : "0";
          return (
            <div key={l.id} className="sa-card p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--sa-text-faint)] font-semibold">/{l.slug}</div>
                  <div className="font-semibold text-[var(--sa-text)] truncate">{l.title}</div>
                </div>
                <StatusPill status={l.status} />
              </div>
              {l.headline && <p className="text-[12px] text-[var(--sa-text-soft)] line-clamp-2">{l.headline}</p>}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--sa-border)] text-[11px]">
                <div><div className="text-[var(--sa-text-faint)]">Visitas</div><div className="font-semibold text-[var(--sa-text)]">{l.visits}</div></div>
                <div><div className="text-[var(--sa-text-faint)]">Conv.</div><div className="font-semibold text-[var(--sa-text)]">{l.conversions}</div></div>
                <div><div className="text-[var(--sa-text-faint)]">Taxa</div><div className="font-semibold text-emerald-300">{conv}%</div></div>
              </div>
              <div className="flex gap-1 pt-1">
                <IconBtn onClick={() => setEditing(l)}>✎ Editar</IconBtn>
                <IconBtn danger onClick={() => confirm("Excluir?") && del.mutate(l.id)}><Trash2 className="w-3.5 h-3.5" /> Excluir</IconBtn>
              </div>
            </div>
          );
        })}
        {!isLoading && data.length === 0 && <div className="text-[var(--sa-text-faint)] col-span-full text-center py-10">Nenhuma landing page criada.</div>}
      </div>

      {editing && (
        <Modal title={editing.id ? "Editar landing page" : "Nova landing page"} onClose={() => setEditing(null)}>
          <LandingForm initial={editing} onSubmit={(p) => save.mutate(p)} submitting={save.isPending} />
        </Modal>
      )}
    </div>
  );
}

function LandingForm({ initial, onSubmit, submitting }: { initial: Partial<Landing>; onSubmit: (p: Partial<Landing>) => void; submitting: boolean }) {
  const [f, setF] = useState<Partial<Landing>>(initial);
  const set = <K extends keyof Landing>(k: K, v: Landing[K] | null | undefined) => setF((p) => ({ ...p, [k]: v }));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(f); }} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Slug"><input className="sa-input font-mono" required pattern="[a-z0-9-]+" value={f.slug ?? ""} onChange={(e) => set("slug", e.target.value.toLowerCase())} /></Field>
        <Field label="Status">
          <select className="sa-input" value={f.status ?? "rascunho"} onChange={(e) => set("status", e.target.value as Landing["status"])}>
            <option value="rascunho">Rascunho</option><option value="publicada">Publicada</option><option value="arquivada">Arquivada</option>
          </select>
        </Field>
      </div>
      <Field label="Título"><input className="sa-input" required value={f.title ?? ""} onChange={(e) => set("title", e.target.value)} /></Field>
      <Field label="Headline"><input className="sa-input" value={f.headline ?? ""} onChange={(e) => set("headline", e.target.value)} /></Field>
      <Field label="Sub-headline"><textarea className="sa-input" rows={2} value={f.subheadline ?? ""} onChange={(e) => set("subheadline", e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Texto do botão"><input className="sa-input" value={f.cta_label ?? ""} onChange={(e) => set("cta_label", e.target.value)} /></Field>
        <Field label="URL do botão"><input className="sa-input" value={f.cta_url ?? ""} onChange={(e) => set("cta_url", e.target.value)} /></Field>
      </div>
      <div className="flex justify-end"><button disabled={submitting} className="sa-btn sa-btn-primary">{submitting ? "Salvando…" : "Salvar"}</button></div>
    </form>
  );
}

/* ============================== Send Blast ============================== */

function SendTab() {
  const listFn = useServerFn(listCampaigns);
  const sendFn = useServerFn(sendCampaignBlast);
  const { data: camps = [] } = useQuery({ queryKey: ["mk-campaigns"], queryFn: () => listFn({ data: undefined }) });
  const [campaignId, setCampaignId] = useState("");
  const [channel, setChannel] = useState<"email" | "whatsapp">("email");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [rawRecipients, setRawRecipients] = useState("");
  const qc = useQueryClient();

  const recipients = useMemo(
    () => rawRecipients.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean),
    [rawRecipients],
  );

  const send = useMutation({
    mutationFn: () => sendFn({ data: { campaign_id: campaignId, channel, recipients, subject: subject || undefined, body } }),
    onSuccess: (r) => {
      toast.success(`${r.sent} mensagens enfileiradas`);
      setRawRecipients(""); setSubject(""); setBody("");
      qc.invalidateQueries({ queryKey: ["mk-campaigns"] });
      qc.invalidateQueries({ queryKey: ["marketing-overview"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="sa-card p-4 lg:col-span-2 space-y-3">
        <h3 className="text-[13px] font-semibold text-[var(--sa-text)] flex items-center gap-2">
          {channel === "email" ? <Mail className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
          Enviar mensagens
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Campanha">
            <select className="sa-input" value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
              <option value="">— selecione —</option>
              {camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Canal">
            <select className="sa-input" value={channel} onChange={(e) => setChannel(e.target.value as "email" | "whatsapp")}>
              <option value="email">Email</option><option value="whatsapp">WhatsApp</option>
            </select>
          </Field>
        </div>
        {channel === "email" && (
          <Field label="Assunto"><input className="sa-input" value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
        )}
        <Field label="Mensagem"><textarea className="sa-input font-mono" rows={6} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        <Field label="Destinatários (separe por vírgula, espaço ou linha)">
          <textarea className="sa-input font-mono" rows={4} placeholder={channel === "email" ? "fulano@email.com, ..." : "+5511999999999, ..."} value={rawRecipients} onChange={(e) => setRawRecipients(e.target.value)} />
        </Field>
        <div className="flex items-center justify-between">
          <div className="text-[12px] text-[var(--sa-text-soft)]">{recipients.length} destinatários</div>
          <button disabled={!campaignId || !body || recipients.length === 0 || send.isPending} onClick={() => send.mutate()} className="sa-btn sa-btn-primary">
            <Send className="w-3.5 h-3.5" /> {send.isPending ? "Enviando…" : "Disparar"}
          </button>
        </div>
      </div>
      <div className="sa-card p-4 space-y-3">
        <h3 className="text-[13px] font-semibold text-[var(--sa-text)]">Boas práticas</h3>
        <ul className="text-[12px] text-[var(--sa-text-soft)] space-y-2 list-disc pl-4">
          <li>Envios grandes são registrados no log para auditoria e métricas.</li>
          <li>Em campanhas pausadas/concluídas, ative antes de disparar.</li>
          <li>Use cupons exclusivos por campanha para medir conversão real.</li>
          <li>WhatsApp exige número no formato internacional (+55…).</li>
        </ul>
      </div>
    </div>
  );
}

/* =============================== Leads =============================== */

function LeadsTab() {
  const listFn = useServerFn(listLeads);
  const { data = [], isLoading } = useQuery({ queryKey: ["mk-leads"], queryFn: () => listFn({ data: undefined }) });
  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState("");

  const filtered = useMemo(() => data.filter((l) => {
    const blob = [l.name, l.email, l.phone, l.source].filter(Boolean).join(" ").toLowerCase();
    if (q && !blob.includes(q.toLowerCase())) return false;
    if (statusF && l.status !== statusF) return false;
    return true;
  }), [data, q, statusF]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Buscar leads…" />
        <Select value={statusF} onChange={setStatusF} options={[["","Todos status"],["novo","Novo"],["qualificado","Qualificado"],["convertido","Convertido"],["perdido","Perdido"]]} />
      </div>
      <div className="sa-card overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead className="text-[10.5px] uppercase tracking-wider text-[var(--sa-text-faint)]">
            <tr><Th>Nome</Th><Th>Contato</Th><Th>Origem</Th><Th>Status</Th><Th>Valor</Th><Th>Capturado em</Th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="py-6 text-center text-[var(--sa-text-faint)]">Carregando…</td></tr>}
            {filtered.map((l) => (
              <tr key={l.id} className="border-t border-[var(--sa-border)]">
                <Td className="text-[var(--sa-text)] font-semibold">{l.name ?? "—"}</Td>
                <Td className="text-[var(--sa-text-soft)]">
                  {l.email && <div>{l.email}</div>}
                  {l.phone && <div className="text-[11px]">{l.phone}</div>}
                </Td>
                <Td>{l.source ?? "—"}</Td>
                <Td><StatusPill status={l.status} /></Td>
                <Td>{BRL(Number(l.value_cents ?? 0) / 100)}</Td>
                <Td className="text-[11px] text-[var(--sa-text-faint)]">{new Date(l.created_at).toLocaleString("pt-BR")}</Td>
              </tr>
            ))}
            {!isLoading && filtered.length === 0 && <tr><td colSpan={6} className="py-10 text-center text-[var(--sa-text-faint)]">Nenhum lead encontrado.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* =============================== UI atoms =============================== */

function Th({ children }: { children: React.ReactNode }) {
  return <th className="text-left font-semibold py-2 px-3">{children}</th>;
}
function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`py-2.5 px-3 align-middle ${className}`}>{children}</td>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--sa-text-faint)] block mb-1">{label}</span>
      {children}
    </label>
  );
}
function IconBtn({ children, onClick, title, danger }: { children: React.ReactNode; onClick?: () => void; title?: string; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`px-2 py-1 rounded-md text-[11px] border transition flex items-center gap-1 ${
        danger
          ? "border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
          : "border-[var(--sa-border)] text-[var(--sa-text-soft)] hover:text-white hover:bg-white/5"
      }`}
    >
      {children}
    </button>
  );
}
function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--sa-text-faint)]" />
      <input className="sa-input pl-8 w-[240px]" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}
function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <select className="sa-input" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    rascunho: "bg-slate-500/10 text-slate-300 border-slate-500/30",
    agendada: "bg-amber-500/10 text-amber-300 border-amber-500/30",
    ativa: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
    pausada: "bg-orange-500/10 text-orange-300 border-orange-500/30",
    concluida: "bg-indigo-500/10 text-indigo-300 border-indigo-500/30",
    publicada: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
    arquivada: "bg-slate-500/10 text-slate-300 border-slate-500/30",
    novo: "bg-sky-500/10 text-sky-300 border-sky-500/30",
    qualificado: "bg-violet-500/10 text-violet-300 border-violet-500/30",
    convertido: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
    perdido: "bg-rose-500/10 text-rose-300 border-rose-500/30",
  };
  return <span className={`inline-block text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md border ${map[status] ?? "bg-white/5 border-white/10"}`}>{status}</span>;
}
function ChannelBadge({ ch }: { ch: string }) {
  const Icon = ch === "whatsapp" ? MessageCircle : ch === "landing" ? Globe : ch === "multi" ? Megaphone : Mail;
  return <span className="inline-flex items-center gap-1 text-[11px] text-[var(--sa-text-soft)]"><Icon className="w-3 h-3" /> {ch}</span>;
}
function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 backdrop-blur-sm p-4">
      <div className="sa-card w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-[var(--sa-border)]">
          <h3 className="font-semibold text-[var(--sa-text)]">{title}</h3>
          <button onClick={onClose} className="text-[var(--sa-text-soft)] hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}
function Skeleton({ lines = 4 }: { lines?: number }) {
  return <div className="space-y-3">{Array.from({ length: lines }).map((_, i) => <div key={i} className="h-20 sa-card animate-pulse" />)}</div>;
}
