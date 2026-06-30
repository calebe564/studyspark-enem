import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Mail, MessageCircle, Zap, Users, Send, Sparkles, Crown, Flame,
  RefreshCw, Bell, TrendingUp, Filter, Pencil, Save, Eye, BarChart3
} from "lucide-react";

export const Route = createFileRoute("/admin/automacoes")({
  head: () => ({
    meta: [
      { title: "Automações Email & WhatsApp | Norta Academy" },
      { name: "description", content: "Automações inteligentes de email e WhatsApp: recuperar abandono, lembrar revisões, avisar streak, vender premium e enviar motivação." },
      { property: "og:title", content: "Automações Email & WhatsApp" },
      { property: "og:description", content: "Aumente retenção e conversão com mensagens personalizadas e segmentadas." },
    ],
  }),
  component: AutomacoesPage,
});

const STORAGE = "bomestudo:automations:v1";

type Channel = "email" | "whatsapp" | "both";
type Trigger =
  | "abandono"
  | "revisao"
  | "streak"
  | "upgrade"
  | "motivacao";

interface Automation {
  id: string;
  name: string;
  trigger: Trigger;
  channel: Channel;
  segment: string;
  delay: string;
  subject: string;
  body: string;
  enabled: boolean;
  sent: number;
  open: number; // %
  click: number; // %
  convert: number; // %
}

const TRIGGERS: Record<Trigger, { label: string; icon: typeof Mail; color: string; desc: string }> = {
  abandono: { label: "Recuperar abandono", icon: RefreshCw, color: "from-rose-500 to-orange-500", desc: "Aluno parou de estudar há X dias" },
  revisao: { label: "Lembrar revisão", icon: Bell, color: "from-sky-500 to-indigo-500", desc: "Card de revisão pendente hoje" },
  streak: { label: "Aviso de streak", icon: Flame, color: "from-orange-500 to-amber-500", desc: "Streak prestes a quebrar" },
  upgrade: { label: "Upgrade Premium", icon: Crown, color: "from-amber-500 to-yellow-400", desc: "Aluno engajado sem assinatura" },
  motivacao: { label: "Motivação semanal", icon: Sparkles, color: "from-fuchsia-500 to-purple-600", desc: "Mensagem positiva e personalizada" },
};

const SEGMENTS = [
  "Todos os alunos",
  "Free engajados (>3 dias)",
  "Free inativos (7+ dias)",
  "Premium novos (<30 dias)",
  "Premium ativos",
  "Sprint ENEM 30 dias",
  "Aniversariantes da semana",
];

const SEED: Automation[] = [
  {
    id: "a1",
    name: "Volte para os estudos 💜",
    trigger: "abandono",
    channel: "both",
    segment: "Free inativos (7+ dias)",
    delay: "7 dias sem login",
    subject: "{{nome}}, seu plano de estudos está te esperando",
    body: "Oi {{nome}}! Notamos que você ficou {{dias}} dias longe. Que tal voltar com 1 bloco de 25 minutos? Preparei {{questoes_pendentes}} questões personalizadas para hoje.",
    enabled: true,
    sent: 1284,
    open: 62,
    click: 31,
    convert: 14,
  },
  {
    id: "a2",
    name: "Revisão do dia",
    trigger: "revisao",
    channel: "whatsapp",
    segment: "Premium ativos",
    delay: "Diariamente às 19h",
    subject: "🔁 {{cards}} cards de revisão hoje",
    body: "{{nome}}, você tem {{cards}} cards prontos para revisão. Faça em 12 minutos e mantenha sua memória afiada 🧠",
    enabled: true,
    sent: 9842,
    open: 88,
    click: 54,
    convert: 0,
  },
  {
    id: "a3",
    name: "Salve seu streak 🔥",
    trigger: "streak",
    channel: "whatsapp",
    segment: "Todos os alunos",
    delay: "21h se 0 questões",
    subject: "Seu streak de {{streak}} dias vai quebrar!",
    body: "Faltam {{horas}}h para perder seu streak de {{streak}} dias, {{nome}}. Faça 5 questões e mantenha a chama acesa 🔥",
    enabled: true,
    sent: 5410,
    open: 91,
    click: 67,
    convert: 0,
  },
  {
    id: "a4",
    name: "Upgrade Premium — 30% OFF",
    trigger: "upgrade",
    channel: "email",
    segment: "Free engajados (>3 dias)",
    delay: "Após 3 dias seguidos",
    subject: "{{nome}}, você está pronto para o próximo nível",
    body: "Vimos que você está com {{streak}} dias seguidos. Liberamos 30% OFF no Premium por 48h: simulados ilimitados, IA tutor e correções de redação. Garanta o seu.",
    enabled: false,
    sent: 412,
    open: 49,
    click: 22,
    convert: 8,
  },
  {
    id: "a5",
    name: "Motivação de segunda",
    trigger: "motivacao",
    channel: "email",
    segment: "Todos os alunos",
    delay: "Toda segunda 7h",
    subject: "Sua semana começa agora ✨",
    body: "Bom dia, {{nome}}! Esta semana sua meta é {{meta_semanal}} questões. Lembre-se: constância vence intensidade. Vamos juntos.",
    enabled: true,
    sent: 14820,
    open: 71,
    click: 28,
    convert: 0,
  },
];

function ChannelBadge({ c }: { c: Channel }) {
  const map = {
    email: { label: "Email", icon: Mail, cls: "bg-sky-500/15 text-sky-400 border-sky-500/30" },
    whatsapp: { label: "WhatsApp", icon: MessageCircle, cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
    both: { label: "Email + WhatsApp", icon: Zap, cls: "bg-fuchsia-500/15 text-fuchsia-400 border-fuchsia-500/30" },
  } as const;
  const m = map[c];
  const Icon = m.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full border ${m.cls}`}>
      <Icon className="w-3 h-3" /> {m.label}
    </span>
  );
}

function AutomacoesPage() {
  const [items, setItems] = useState<Automation[]>(SEED);
  const [filter, setFilter] = useState<"all" | Trigger>("all");
  const [editing, setEditing] = useState<Automation | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) setItems(JSON.parse(raw));
    } catch {}
  }, []);
  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify(items));
  }, [items]);

  const filtered = useMemo(
    () => (filter === "all" ? items : items.filter((i) => i.trigger === filter)),
    [filter, items]
  );

  const totals = useMemo(() => {
    const active = items.filter((i) => i.enabled).length;
    const sent = items.reduce((a, i) => a + i.sent, 0);
    const avgOpen = Math.round(items.reduce((a, i) => a + i.open, 0) / items.length);
    const conv = items.reduce((a, i) => a + i.convert * i.sent, 0) / Math.max(1, items.reduce((a, i) => a + i.sent, 0));
    return { active, sent, avgOpen, conv: Math.round(conv * 10) / 10 };
  }, [items]);

  const toggle = (id: string) =>
    setItems((arr) => arr.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)));

  const save = (a: Automation) => {
    setItems((arr) => arr.map((i) => (i.id === a.id ? a : i)));
    setEditing(null);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 bg-gradient-to-br from-sky-500/15 via-fuchsia-500/10 to-background" />
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 15% 25%, rgba(56,189,248,0.35), transparent 40%), radial-gradient(circle at 85% 60%, rgba(217,70,239,0.3), transparent 45%)",
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full bg-sky-500/15 text-sky-400 border border-sky-500/30">
              <Mail className="w-3 h-3" /> Email
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <MessageCircle className="w-3 h-3" /> WhatsApp
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full bg-fuchsia-500/15 text-fuchsia-400 border border-fuchsia-500/30">
              <Zap className="w-3 h-3" /> Inteligente
            </span>
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight">
            Automações de <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-fuchsia-500 to-emerald-400">Mensagens</span>
          </h1>
          <p className="mt-3 text-muted-foreground max-w-2xl">
            Recupere abandonos, lembre revisões, salve streaks, venda Premium e envie motivação — tudo com segmentação fina e mensagens personalizadas.
          </p>

          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-3xl">
            <KPI label="Ativas" value={`${totals.active}/${items.length}`} icon={Zap} accent="from-fuchsia-500 to-purple-600" />
            <KPI label="Enviadas (30d)" value={totals.sent.toLocaleString("pt-BR")} icon={Send} accent="from-sky-500 to-cyan-400" />
            <KPI label="Abertura média" value={`${totals.avgOpen}%`} icon={Eye} accent="from-emerald-500 to-teal-400" />
            <KPI label="Conversão" value={`${totals.conv}%`} icon={TrendingUp} accent="from-amber-500 to-yellow-400" />
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-3 gap-6">
        {/* MAIN */}
        <section className="lg:col-span-2 space-y-6">
          {/* Filter chips */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground mr-1">
              <Filter className="w-3.5 h-3.5" /> Filtrar:
            </span>
            <Chip active={filter === "all"} onClick={() => setFilter("all")}>Todas</Chip>
            {(Object.keys(TRIGGERS) as Trigger[]).map((t) => (
              <Chip key={t} active={filter === t} onClick={() => setFilter(t)}>
                {TRIGGERS[t].label}
              </Chip>
            ))}
          </div>

          {/* Automation list */}
          <div className="space-y-3">
            {filtered.map((a) => {
              const T = TRIGGERS[a.trigger];
              const Icon = T.icon;
              return (
                <div
                  key={a.id}
                  className="rounded-2xl border border-border/60 bg-card overflow-hidden"
                >
                  <div className={`h-1 bg-gradient-to-r ${T.color}`} />
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${T.color} flex items-center justify-center shadow-[0_0_25px_-8px_rgba(255,255,255,0.4)] flex-shrink-0`}>
                          <Icon className="w-5 h-5 text-white" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-display text-lg font-bold truncate">{a.name}</h3>
                            <ChannelBadge c={a.channel} />
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {T.label} · {a.segment} · <span className="opacity-70">{a.delay}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Status</div>
                          <div className={`text-xs font-bold ${a.enabled ? "text-emerald-400" : "text-muted-foreground"}`}>
                            {a.enabled ? "Ativa" : "Pausada"}
                          </div>
                        </div>
                        <Switch checked={a.enabled} onCheckedChange={() => toggle(a.id)} />
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2">
                      <Metric label="Enviadas" value={a.sent.toLocaleString("pt-BR")} />
                      <Metric label="Abertura" value={`${a.open}%`} bar={a.open} barColor="from-sky-500 to-cyan-400" />
                      <Metric label="Conversão" value={`${a.convert}%`} bar={a.convert * 5} barColor="from-emerald-500 to-teal-400" />
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-xs text-muted-foreground line-clamp-1 flex-1 min-w-0">
                        <span className="font-medium text-foreground/80">Assunto:</span> {a.subject}
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setEditing(a)}>
                        <Pencil className="w-3.5 h-3.5 mr-1" /> Editar
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SIDEBAR */}
        <aside className="space-y-6">
          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-5 h-5 text-fuchsia-500" />
              <h3 className="font-display text-lg font-bold">Segmentos de alunos</h3>
            </div>
            <ul className="space-y-2">
              {SEGMENTS.map((s, i) => {
                const counts = [54820, 12480, 8732, 3210, 6418, 1244, 312][i] || 0;
                return (
                  <li key={s} className="flex items-center justify-between rounded-lg border border-border/50 p-2.5 text-sm">
                    <span className="truncate">{s}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{counts.toLocaleString("pt-BR")}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <BarChart3 className="w-5 h-5 text-sky-500" />
              <h3 className="font-display text-lg font-bold">Performance por canal</h3>
            </div>
            <ChannelStat label="WhatsApp" value={87} sub="Abertura · 54k enviadas" color="from-emerald-500 to-teal-400" icon={MessageCircle} />
            <ChannelStat label="Email" value={64} sub="Abertura · 32k enviadas" color="from-sky-500 to-cyan-400" icon={Mail} />
            <ChannelStat label="Combinado" value={92} sub="Conversão final" color="from-fuchsia-500 to-purple-600" icon={Zap} />
          </div>

          <div className="rounded-2xl border border-border/60 bg-gradient-to-br from-amber-500/10 via-background to-fuchsia-500/10 p-5">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <h3 className="font-display text-lg font-bold">IA de personalização</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Variáveis automáticas: <code className="text-xs">{`{{nome}} {{streak}} {{cards}} {{meta_semanal}} {{questoes_pendentes}} {{dias}} {{horas}}`}</code>
            </p>
            <Button asChild size="sm" className="mt-4 w-full bg-gradient-to-r from-fuchsia-600 to-purple-600">
              <Link to="/ia">Sugestões da IA</Link>
            </Button>
          </div>
        </aside>
      </main>

      {/* EDITOR MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6" onClick={() => setEditing(null)}>
          <div
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-border/60 bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <EditorPanel item={editing} onSave={save} onClose={() => setEditing(null)} />
          </div>
        </div>
      )}
    </div>
  );
}

function EditorPanel({
  item,
  onSave,
  onClose,
}: {
  item: Automation;
  onSave: (a: Automation) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Automation>(item);
  const T = TRIGGERS[draft.trigger];
  return (
    <div>
      <div className={`h-1.5 bg-gradient-to-r ${T.color}`} />
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground">{T.label}</div>
            <h2 className="font-display text-2xl font-bold">Editar automação</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>Fechar</Button>
        </div>

        <Tabs defaultValue="conteudo">
          <TabsList>
            <TabsTrigger value="conteudo">Conteúdo</TabsTrigger>
            <TabsTrigger value="config">Configuração</TabsTrigger>
            <TabsTrigger value="preview">Preview</TabsTrigger>
          </TabsList>

          <TabsContent value="conteudo" className="space-y-4 mt-4">
            <Field label="Nome">
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Assunto / Primeira linha">
              <Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
            </Field>
            <Field label="Mensagem">
              <Textarea rows={6} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
              <p className="text-xs text-muted-foreground mt-1">
                Use <code>{`{{nome}}`}</code>, <code>{`{{streak}}`}</code>, <code>{`{{cards}}`}</code>, <code>{`{{dias}}`}</code> para personalizar.
              </p>
            </Field>
          </TabsContent>

          <TabsContent value="config" className="space-y-4 mt-4">
            <Field label="Canal">
              <div className="grid grid-cols-3 gap-2">
                {(["email", "whatsapp", "both"] as Channel[]).map((c) => (
                  <button
                    key={c}
                    onClick={() => setDraft({ ...draft, channel: c })}
                    className={`rounded-lg border p-3 text-sm font-medium transition ${
                      draft.channel === c ? "border-fuchsia-500 bg-fuchsia-500/10" : "border-border/60 hover:bg-muted/40"
                    }`}
                  >
                    {c === "both" ? "Email + WhatsApp" : c === "email" ? "Email" : "WhatsApp"}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Segmento">
              <select
                className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm"
                value={draft.segment}
                onChange={(e) => setDraft({ ...draft, segment: e.target.value })}
              >
                {SEGMENTS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Quando disparar">
              <Input value={draft.delay} onChange={(e) => setDraft({ ...draft, delay: e.target.value })} />
            </Field>
          </TabsContent>

          <TabsContent value="preview" className="mt-4">
            <div className="rounded-xl border border-border/60 overflow-hidden">
              <div className="bg-muted/40 px-4 py-2 text-xs flex items-center gap-2 border-b border-border/60">
                <ChannelBadge c={draft.channel} />
                <span className="text-muted-foreground truncate">para Maria Silva</span>
              </div>
              <div className="p-4 bg-background">
                <div className="text-sm font-bold mb-1">
                  {draft.subject.replace("{{nome}}", "Maria").replace("{{streak}}", "12").replace("{{cards}}", "18").replace("{{dias}}", "9").replace("{{horas}}", "3")}
                </div>
                <p className="text-sm text-muted-foreground whitespace-pre-line">
                  {draft.body
                    .replace(/\{\{nome\}\}/g, "Maria")
                    .replace(/\{\{streak\}\}/g, "12")
                    .replace(/\{\{cards\}\}/g, "18")
                    .replace(/\{\{dias\}\}/g, "9")
                    .replace(/\{\{horas\}\}/g, "3")
                    .replace(/\{\{questoes_pendentes\}\}/g, "24")
                    .replace(/\{\{meta_semanal\}\}/g, "200")}
                </p>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="mt-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm">
            <Switch checked={draft.enabled} onCheckedChange={(v) => setDraft({ ...draft, enabled: v })} />
            <span>{draft.enabled ? "Ativa" : "Pausada"}</span>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button onClick={() => onSave(draft)} className="bg-gradient-to-r from-fuchsia-600 to-purple-600">
              <Save className="w-4 h-4 mr-1" /> Salvar
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs uppercase tracking-widest text-muted-foreground">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`text-xs font-medium px-3 py-1.5 rounded-full border transition ${
        active
          ? "bg-foreground text-background border-foreground"
          : "border-border/60 hover:bg-muted/50 text-muted-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function KPI({
  label, value, icon: Icon, accent,
}: { label: string; value: string; icon: typeof Mail; accent: string }) {
  return (
    <div className="relative rounded-2xl border border-border/60 bg-card/80 backdrop-blur p-4 overflow-hidden">
      <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full bg-gradient-to-br ${accent} opacity-25 blur-2xl`} />
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-muted-foreground">
        <Icon className="w-3.5 h-3.5" /> {label}
      </div>
      <div className="font-display text-3xl font-black mt-1.5 tabular-nums">{value}</div>
    </div>
  );
}

function Metric({ label, value, bar, barColor }: { label: string; value: string; bar?: number; barColor?: string }) {
  return (
    <div className="rounded-lg border border-border/50 bg-muted/20 p-2.5">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="font-display text-base font-bold tabular-nums">{value}</div>
      {bar !== undefined && (
        <div className="h-1 mt-1.5 rounded-full bg-border/50 overflow-hidden">
          <div className={`h-full bg-gradient-to-r ${barColor}`} style={{ width: `${Math.min(100, bar)}%` }} />
        </div>
      )}
    </div>
  );
}

function ChannelStat({
  label, value, sub, color, icon: Icon,
}: { label: string; value: number; sub: string; color: string; icon: typeof Mail }) {
  return (
    <div className="mb-3 last:mb-0">
      <div className="flex items-center justify-between text-sm">
        <span className="inline-flex items-center gap-1.5"><Icon className="w-4 h-4" /> {label}</span>
        <span className="font-bold tabular-nums">{value}%</span>
      </div>
      <Progress value={value} className="h-1.5 mt-1" />
      <div className="text-[11px] text-muted-foreground mt-1">{sub}</div>
    </div>
  );
}
