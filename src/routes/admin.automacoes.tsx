import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Mail,
  MessageCircle,
  Zap,
  Users,
  Send,
  Sparkles,
  Crown,
  Flame,
  RefreshCw,
  Bell,
  Filter,
  Pencil,
  Save,
  BarChart3,
  Play,
  FlaskConical,
  Loader2,
} from "lucide-react";
import {
  listAutomations,
  saveAutomation,
  toggleAutomation,
  runAutomation,
  testAutomation,
  AUTOMATION_SEGMENTS,
  type Automation,
  type AutomationRun,
} from "@/lib/automations.functions";

export const Route = createFileRoute("/admin/automacoes")({
  head: () => ({
    meta: [
      { title: "Automações Email & WhatsApp | PROVAZ" },
      {
        name: "description",
        content:
          "Automações inteligentes de email e WhatsApp: recuperar abandono, lembrar revisões, avisar streak, vender premium e enviar motivação.",
      },
      { property: "og:title", content: "Automações Email & WhatsApp" },
      {
        property: "og:description",
        content: "Aumente retenção e conversão com mensagens personalizadas e segmentadas.",
      },
    ],
  }),
  component: AutomacoesPage,
});

type Channel = "email" | "whatsapp" | "both";
type Trigger = "abandono" | "revisao" | "streak" | "upgrade" | "motivacao";

const TRIGGERS: Record<Trigger, { label: string; icon: typeof Mail; color: string; desc: string }> =
  {
    abandono: {
      label: "Recuperar abandono",
      icon: RefreshCw,
      color: "from-rose-500 to-orange-500",
      desc: "Aluno parou de estudar há X dias",
    },
    revisao: {
      label: "Lembrar revisão",
      icon: Bell,
      color: "from-sky-500 to-indigo-500",
      desc: "Card de revisão pendente hoje",
    },
    streak: {
      label: "Aviso de streak",
      icon: Flame,
      color: "from-orange-500 to-amber-500",
      desc: "Streak prestes a quebrar",
    },
    upgrade: {
      label: "Upgrade Premium",
      icon: Crown,
      color: "from-amber-500 to-yellow-400",
      desc: "Aluno engajado sem assinatura",
    },
    motivacao: {
      label: "Motivação semanal",
      icon: Sparkles,
      color: "from-fuchsia-500 to-purple-600",
      desc: "Mensagem positiva e personalizada",
    },
  };

// Segmentos sem critério real no banco (sem dado de sprint/aniversário).
const SEGMENT_WITHOUT_CRITERIA = new Set(["Sprint ENEM 30 dias", "Aniversariantes da semana"]);

function ChannelBadge({ c }: { c: Channel }) {
  const map = {
    email: { label: "Email", icon: Mail, cls: "bg-sky-500/15 text-sky-400 border-sky-500/30" },
    whatsapp: {
      label: "WhatsApp",
      icon: MessageCircle,
      cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    },
    both: {
      label: "Email + WhatsApp",
      icon: Zap,
      cls: "bg-fuchsia-500/15 text-fuchsia-400 border-fuchsia-500/30",
    },
  } as const;
  const m = map[c];
  const Icon = m.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full border ${m.cls}`}
    >
      <Icon className="w-3 h-3" /> {m.label}
    </span>
  );
}

function AutomacoesPage() {
  const queryClient = useQueryClient();
  const fetchList = useServerFn(listAutomations);
  const toggleFn = useServerFn(toggleAutomation);
  const runFn = useServerFn(runAutomation);
  const testFn = useServerFn(testAutomation);
  const saveFn = useServerFn(saveAutomation);

  const q = useQuery({ queryKey: ["admin", "automations"], queryFn: () => fetchList() });
  const items = (q.data?.automations ?? []) as Automation[];
  const runs = (q.data?.runs ?? []) as AutomationRun[];
  const [filter, setFilter] = useState<"all" | Trigger>("all");
  const [editing, setEditing] = useState<Automation | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["admin", "automations"] });

  const filtered = useMemo(
    () => (filter === "all" ? items : items.filter((i) => i.trigger === filter)),
    [filter, items],
  );

  const totals = useMemo(() => {
    const active = items.filter((i) => i.enabled).length;
    return { active };
  }, [items]);

  const toggle = async (a: Automation) => {
    try {
      await toggleFn({ data: { id: a.id, enabled: !a.enabled } });
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao alterar automação.");
    }
  };

  const save = async (a: Automation) => {
    try {
      await saveFn({ data: a });
      setEditing(null);
      toast.success("Automação salva.");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao salvar automação.");
    }
  };

  const runNow = async (a: Automation) => {
    if (a.channel === "whatsapp") {
      toast.error("WhatsApp ainda não tem provedor configurado — só e-mail dispara por enquanto.");
      return;
    }
    setRunningId(a.id);
    try {
      const r = await runFn({ data: { id: a.id } });
      refresh();
      if (r.recipients === 0) {
        toast(r.note ?? "Nenhum destinatário neste segmento agora.");
      } else {
        toast.success(
          `Disparo concluído: ${r.sent} e-mail(s) enviado(s) para ${r.recipients} aluno(s).` +
            (r.skippedWhatsapp ? ` ${r.skippedWhatsapp} envio(s) de WhatsApp ignorado(s) (sem provedor).` : ""),
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao executar automação.");
    } finally {
      setRunningId(null);
    }
  };

  const testSend = async (a: Automation) => {
    setTestingId(a.id);
    try {
      const r = await testFn({ data: { id: a.id } });
      toast.success(`E-mail de teste enviado para ${r.to}.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao enviar teste.");
    } finally {
      setTestingId(null);
    }
  };

  const lastRunById = useMemo(() => {
    const m = new Map<string, AutomationRun>();
    for (const r of runs) if (!m.has(r.automationId)) m.set(r.automationId, r);
    return m;
  }, [runs]);

  return (
    <div className="min-h-full text-foreground">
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
            Automações de{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-fuchsia-500 to-emerald-400">
              Mensagens
            </span>
          </h1>
          <p className="mt-3 text-muted-foreground max-w-2xl">
            Recupere abandonos, lembre revisões, salve streaks, venda Premium e envie motivação -
            tudo com segmentação fina e mensagens personalizadas.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            <KPI
              label="Ativas"
              value={`${totals.active}/${items.length}`}
              icon={Zap}
              accent="from-fuchsia-500 to-purple-600"
            />
            <div className="rounded-xl border border-border/50 bg-card/50 p-3 flex items-center gap-2 text-xs text-muted-foreground">
              <Send className="w-4 h-4 shrink-0" />
              {runs.length === 0
                ? "Nenhuma execução registrada ainda. Use “Executar agora” ou “Testar envio”."
                : `Última execução: ${new Date(runs[0].createdAt).toLocaleString("pt-BR")} — ${runs[0].sentCount} enviado(s).`}
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-3 gap-6">
        {/* MAIN */}
        <section className="lg:col-span-2 space-y-6">
          {q.isLoading ? (
            <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : q.isError ? (
            <p className="text-sm text-destructive">Não foi possível carregar as automações.</p>
          ) : (
            <>
              {/* Filter chips */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground mr-1">
                  <Filter className="w-3.5 h-3.5" /> Filtrar:
                </span>
                <Chip active={filter === "all"} onClick={() => setFilter("all")}>
                  Todas
                </Chip>
                {(Object.keys(TRIGGERS) as Trigger[]).map((t) => (
                  <Chip key={t} active={filter === t} onClick={() => setFilter(t)}>
                    {TRIGGERS[t].label}
                  </Chip>
                ))}
              </div>

              {/* Automation list */}
              <div className="space-y-3">
                {filtered.map((a) => {
                  const T = TRIGGERS[a.trigger as Trigger];
                  const Icon = T.icon;
                  const lastRun = lastRunById.get(a.id);
                  return (
                    <div
                      key={a.id}
                      className="rounded-2xl border border-border/60 bg-card overflow-hidden"
                    >
                      <div className={`h-1 bg-gradient-to-r ${T.color}`} />
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-4 flex-wrap">
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-11 h-11 rounded-xl bg-gradient-to-br ${T.color} flex items-center justify-center shadow-[0_0_25px_-8px_rgba(255,255,255,0.4)] flex-shrink-0`}
                            >
                              <Icon className="w-5 h-5 text-white" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-display text-lg font-bold truncate">{a.name}</h3>
                                <ChannelBadge c={a.channel as Channel} />
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {T.label} · {a.segment} · <span className="opacity-70">{a.delay}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                                Status
                              </div>
                              <div
                                className={`text-xs font-bold ${a.enabled ? "text-emerald-400" : "text-muted-foreground"}`}
                              >
                                {a.enabled ? "Ativa" : "Pausada"}
                              </div>
                            </div>
                            <Switch checked={a.enabled} onCheckedChange={() => void toggle(a)} />
                          </div>
                        </div>

                        <div className="mt-4 rounded-lg border border-dashed border-border/60 px-3 py-2 text-xs text-muted-foreground">
                          {a.channel === "whatsapp"
                            ? "Canal WhatsApp sem provedor configurado: esta automação não dispara por enquanto. Troque o canal para Email para enviar de verdade."
                            : lastRun
                              ? `Última execução: ${new Date(lastRun.createdAt).toLocaleString("pt-BR")} — ${lastRun.sentCount} de ${lastRun.recipientsCount} enviado(s)${lastRun.skippedWhatsapp ? ` · ${lastRun.skippedWhatsapp} WhatsApp ignorado(s)` : ""}${lastRun.errorMessage ? ` · erro: ${lastRun.errorMessage}` : ""}.`
                              : "Nunca executada. Use “Executar agora” para disparar para o segmento, ou “Testar envio” para receber um e-mail de teste."}
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 flex-wrap">
                          <div className="text-xs text-muted-foreground line-clamp-1 flex-1 min-w-0">
                            <span className="font-medium text-foreground/80">Assunto:</span> {a.subject}
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => void testSend(a)} disabled={testingId === a.id}>
                              {testingId === a.id ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <FlaskConical className="w-3.5 h-3.5 mr-1" />}
                              Testar envio
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => void runNow(a)} disabled={runningId === a.id || !a.enabled}>
                              {runningId === a.id ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Play className="w-3.5 h-3.5 mr-1" />}
                              Executar agora
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setEditing(a)}>
                              <Pencil className="w-3.5 h-3.5 mr-1" /> Editar
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* SIDEBAR */}
        <aside className="space-y-6">
          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-5 h-5 text-fuchsia-500" />
              <h3 className="font-display text-lg font-bold">Segmentos de alunos</h3>
            </div>
            <ul className="space-y-2">
              {AUTOMATION_SEGMENTS.map((s) => (
                <li
                  key={s}
                  className="flex items-center justify-between rounded-lg border border-border/50 p-2.5 text-sm"
                >
                  <span className="truncate">{s}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {SEGMENT_WITHOUT_CRITERIA.has(s) ? "sem critério" : "no servidor"}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground mt-3">
              Segmentos resolvidos no servidor a cada execução. “Sprint ENEM 30 dias” e
              “Aniversariantes da semana” ainda não têm critério no banco.
            </p>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <BarChart3 className="w-5 h-5 text-muted-foreground" />
              <h3 className="font-display text-lg font-bold">Últimas execuções</h3>
            </div>
            {runs.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhuma execução registrada ainda.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {runs.slice(0, 8).map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 rounded-lg border border-border/50 px-2.5 py-2">
                    <span className="truncate">{r.automationId} · {r.sentCount}/{r.recipientsCount} enviados</span>
                    <span className="shrink-0 text-muted-foreground">
                      {new Date(r.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground mt-3">
              Para disparo automático agendado, configure um cron externo para{" "}
              <code className="text-[11px]">POST /api/public/cron/automations</code> com o
              segredo da chave <code className="text-[11px]">automations</code> em{" "}
              <code className="text-[11px]">cron_config</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-border/60 bg-gradient-to-br from-amber-500/10 via-background to-fuchsia-500/10 p-5">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <h3 className="font-display text-lg font-bold">IA de personalização</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Variáveis com dados reais:{" "}
              <code className="text-xs">{`{{nome}} {{streak}} {{dias}} {{horas}}`}</code>
              {". "}
              <code className="text-xs">{`{{cards}} {{questoes_pendentes}} {{meta_semanal}}`}</code>{" "}
              usam texto neutro (sem dado real no banco).
            </p>
            <Button
              asChild
              size="sm"
              className="mt-4 w-full bg-gradient-to-r from-fuchsia-600 to-purple-600"
            >
              <Link to="/ia">Sugestões da IA</Link>
            </Button>
          </div>
        </aside>
      </main>

      {/* EDITOR MODAL */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
          onClick={() => setEditing(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-border/60 bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <EditorPanel item={editing} onSave={(a) => void save(a)} onClose={() => setEditing(null)} />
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
  const T = TRIGGERS[draft.trigger as Trigger];
  return (
    <div>
      <div className={`h-1.5 bg-gradient-to-r ${T.color}`} />
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground">{T.label}</div>
            <h2 className="font-display text-2xl font-bold">Editar automação</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Fechar
          </Button>
        </div>

        <Tabs defaultValue="conteudo">
          <TabsList>
            <TabsTrigger value="conteudo">Conteúdo</TabsTrigger>
            <TabsTrigger value="config">Configuração</TabsTrigger>
            <TabsTrigger value="preview">Preview</TabsTrigger>
          </TabsList>

          <TabsContent value="conteudo" className="space-y-4 mt-4">
            <Field label="Nome">
              <Input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </Field>
            <Field label="Assunto / Primeira linha">
              <Input
                value={draft.subject}
                onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
              />
            </Field>
            <Field label="Mensagem">
              <Textarea
                rows={6}
                value={draft.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Use <code>{`{{nome}}`}</code>, <code>{`{{streak}}`}</code>,{" "}
                <code>{`{{cards}}`}</code>, <code>{`{{dias}}`}</code> para personalizar.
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
                      draft.channel === c
                        ? "border-fuchsia-500 bg-fuchsia-500/10"
                        : "border-border/60 hover:bg-muted/40"
                    }`}
                  >
                    {c === "both" ? "Email + WhatsApp" : c === "email" ? "Email" : "WhatsApp"}
                  </button>
                ))}
              </div>
              {draft.channel !== "email" && (
                <p className="text-xs text-amber-600 mt-2">
                  WhatsApp não tem provedor configurado: envios por WhatsApp serão contados como
                  ignorados até um provedor ser conectado.
                </p>
              )}
            </Field>
            <Field label="Segmento">
              <select
                className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm"
                value={draft.segment}
                onChange={(e) => setDraft({ ...draft, segment: e.target.value })}
              >
                {AUTOMATION_SEGMENTS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Quando disparar">
              <Input
                value={draft.delay}
                onChange={(e) => setDraft({ ...draft, delay: e.target.value })}
              />
            </Field>
          </TabsContent>

          <TabsContent value="preview" className="mt-4">
            <div className="rounded-xl border border-border/60 overflow-hidden">
              <div className="bg-muted/40 px-4 py-2 text-xs flex items-center gap-2 border-b border-border/60">
                <ChannelBadge c={draft.channel as Channel} />
                <span className="text-muted-foreground truncate">para Maria Silva</span>
              </div>
              <div className="p-4 bg-background">
                <div className="text-sm font-bold mb-1">
                  {draft.subject
                    .replace("{{nome}}", "Maria")
                    .replace("{{streak}}", "12")
                    .replace("{{cards}}", "novos")
                    .replace("{{dias}}", "9")
                    .replace("{{horas}}", "3")
                    .replace("{{questoes_pendentes}}", "novas")
                    .replace("{{meta_semanal}}", "sua meta")}
                </div>
                <p className="text-sm text-muted-foreground whitespace-pre-line">
                  {draft.body
                    .replace(/\{\{nome\}\}/g, "Maria")
                    .replace(/\{\{streak\}\}/g, "12")
                    // {{cards}} {{questoes_pendentes}} {{meta_semanal}} não têm
                    // dado real no banco: o envio usa texto neutro, e o
                    // preview mostra o mesmo (antes inventava 18/24/200).
                    .replace(/\{\{cards\}\}/g, "novos")
                    .replace(/\{\{dias\}\}/g, "9")
                    .replace(/\{\{horas\}\}/g, "3")
                    .replace(/\{\{questoes_pendentes\}\}/g, "novas")
                    .replace(/\{\{meta_semanal\}\}/g, "sua meta")}
                </p>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="mt-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm">
            <Switch
              checked={draft.enabled}
              onCheckedChange={(v) => setDraft({ ...draft, enabled: v })}
            />
            <span>{draft.enabled ? "Ativa" : "Pausada"}</span>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              onClick={() => onSave(draft)}
              className="bg-gradient-to-r from-fuchsia-600 to-purple-600"
            >
              <Save className="w-4 h-4 mr-1" /> Salvar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs uppercase tracking-widest text-muted-foreground">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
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
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  icon: typeof Mail;
  accent: string;
}) {
  return (
    <div className="relative rounded-2xl border border-border/60 bg-card/80 backdrop-blur p-4 overflow-hidden">
      <div
        className={`absolute -right-6 -top-6 w-24 h-24 rounded-full bg-gradient-to-br ${accent} opacity-25 blur-2xl`}
      />
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-muted-foreground">
        <Icon className="w-3.5 h-3.5" /> {label}
      </div>
      <div className="font-display text-3xl font-black mt-1.5 tabular-nums">{value}</div>
    </div>
  );
}
