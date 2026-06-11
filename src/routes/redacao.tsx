import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  PenLine, Sparkles, Crown, TrendingUp, FileText, Trash2,
  CheckCircle2, AlertCircle, Loader2, ArrowLeft, Award, Target,
  BarChart3, BookOpen, Lightbulb, Library,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  loadEssays, saveEssay, deleteEssay, correctEssay, gradeBand,
  type EssayEntry, type Correction, COMPETENCIA_NAMES,
} from "@/lib/essays";
import { RequireAuth } from "@/components/RequireAuth";
import { PremiumGate } from "@/components/PremiumGate";

export const Route = createFileRoute("/redacao")({
  component: () => (
    <RequireAuth>
      <PremiumGate
        context="Redação PRO"
        title="Correção de redação é Premium"
        description="Envie sua redação e receba nota por competência com correção detalhada por IA — exclusivo do plano Premium."
        source="redacao"
      >
        <RedacaoPage />
      </PremiumGate>
    </RequireAuth>
  ),
  head: () => ({
    meta: [
      { title: "Redação Premium | Norta Academy" },
      { name: "description", content: "Envie sua redação e receba correção detalhada estilo ENEM com nota por competência e plano de evolução." },
    ],
  }),
});

const SUGGESTED_THEMES = [
  "Os desafios da inclusão digital no Brasil",
  "Saúde mental na era das redes sociais",
  "Educação ambiental e sustentabilidade",
  "Combate à desinformação no século XXI",
];

function RedacaoPage() {
  const [essays, setEssays] = useState<EssayEntry[]>([]);
  const [theme, setTheme] = useState("");
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [view, setView] = useState<"editor" | "result" | "history">("editor");
  const [active, setActive] = useState<EssayEntry | null>(null);

  useEffect(() => { setEssays(loadEssays()); }, []);

  const wordCount = useMemo(() => text.trim().split(/\s+/).filter(Boolean).length, [text]);

  const stats = useMemo(() => {
    if (essays.length === 0) return null;
    const totals = essays.map(e => e.correction.notaTotal);
    const avg = Math.round(totals.reduce((a, b) => a + b, 0) / totals.length);
    const best = Math.max(...totals);
    const last = totals[0];
    const trend = essays.length > 1 ? totals[0] - totals[totals.length - 1] : 0;
    const compAvg = COMPETENCIA_NAMES.map((_, i) => {
      const sum = essays.reduce((s, e) => s + (e.correction.competencias[i]?.nota ?? 0), 0);
      return Math.round(sum / essays.length);
    });
    return { avg, best, last, trend, compAvg, count: essays.length };
  }, [essays]);

  const submit = async () => {
    if (wordCount < 50) {
      toast.error("Sua redação precisa ter pelo menos 50 palavras.");
      return;
    }
    setSubmitting(true);
    try {
      const correction = await correctEssay(theme || "Tema livre", text);
      const entry: EssayEntry = {
        id: `e${Date.now()}`,
        theme: theme || "Tema livre",
        text,
        createdAt: new Date().toISOString(),
        correction,
        wordCount,
      };
      setEssays(saveEssay(entry));
      setActive(entry);
      setView("result");
      setText("");
      setTheme("");
      toast.success("Redação corrigida!", { description: `Nota: ${correction.notaTotal}/1000` });
    } catch (e: any) {
      toast.error("Erro ao corrigir", { description: e?.message ?? "Tente novamente." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-border/60 p-8 bg-gradient-to-br from-amber-500/10 via-fuchsia-500/10 to-primary/10">
          <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-amber-500/20 blur-3xl" />
          <div className="relative flex items-start justify-between gap-6 flex-wrap">
            <div>
              <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">
                <Crown className="w-3.5 h-3.5 mr-1" /> PREMIUM
              </Badge>
              <h1 className="font-display text-4xl md:text-5xl font-bold mt-3">
                Redação <span className="text-gradient">Nota 1000</span>
              </h1>
              <p className="text-muted-foreground mt-2 max-w-xl">
                Correção detalhada por competência, nota oficial ENEM e plano de evolução personalizado.
              </p>
            </div>
            {stats && (
              <div className="flex gap-3 flex-wrap">
                <Card className="px-5 py-3 bg-background/70 backdrop-blur border-border/60">
                  <div className="text-xs text-muted-foreground">Média geral</div>
                  <div className="font-display font-bold text-2xl">{stats.avg}<span className="text-sm text-muted-foreground">/1000</span></div>
                </Card>
                <Card className="px-5 py-3 bg-background/70 backdrop-blur border-border/60">
                  <div className="text-xs text-muted-foreground">Melhor nota</div>
                  <div className="font-display font-bold text-2xl text-amber-500">{stats.best}</div>
                </Card>
                <Card className="px-5 py-3 bg-background/70 backdrop-blur border-border/60">
                  <div className="text-xs text-muted-foreground">Redações</div>
                  <div className="font-display font-bold text-2xl">{stats.count}</div>
                </Card>
              </div>
            )}
          </div>
        </section>

        <Tabs value={view} onValueChange={(v) => setView(v as any)}>
          <TabsList className="grid grid-cols-3 w-full max-w-md">
            <TabsTrigger value="editor"><PenLine className="w-4 h-4 mr-1" /> Escrever</TabsTrigger>
            <TabsTrigger value="result" disabled={!active}><Award className="w-4 h-4 mr-1" /> Resultado</TabsTrigger>
            <TabsTrigger value="history"><BarChart3 className="w-4 h-4 mr-1" /> Evolução</TabsTrigger>
          </TabsList>

          {/* EDITOR */}
          <TabsContent value="editor" className="mt-6">
            <div className="grid lg:grid-cols-[1fr_280px] gap-6">
              <Card className="p-6 border-border/60">
                <label className="text-sm font-semibold">Tema da redação</label>
                <Input
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                  placeholder="Ex: Os desafios da inclusão digital no Brasil"
                  className="mt-2"
                  maxLength={200}
                />
                <div className="flex flex-wrap gap-2 mt-3">
                  {SUGGESTED_THEMES.map(t => (
                    <button key={t} onClick={() => setTheme(t)}
                      className="text-xs px-3 py-1.5 rounded-full border border-border hover:border-primary hover:bg-primary/5 transition-colors">
                      {t}
                    </button>
                  ))}
                </div>

                <label className="text-sm font-semibold mt-6 block">Sua redação</label>
                <Textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Comece sua dissertação argumentativa aqui... Idealmente entre 250 e 400 palavras."
                  className="mt-2 min-h-[400px] font-serif text-[15px] leading-relaxed resize-y"
                  maxLength={5000}
                />
                <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
                  <span>{wordCount} palavras · {text.length} caracteres</span>
                  <span className={wordCount >= 250 && wordCount <= 400 ? "text-emerald-500 font-medium" : ""}>
                    Recomendado: 250–400 palavras
                  </span>
                </div>
                <Button
                  onClick={submit}
                  disabled={submitting || wordCount < 50}
                  className="w-full mt-4 bg-gradient-to-r from-amber-500 to-orange-500 hover:opacity-90 shadow-glow"
                  size="lg"
                >
                  {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Corrigindo com IA...</> : <><Sparkles className="w-4 h-4 mr-2" /> Enviar para correção</>}
                </Button>
              </Card>

              <aside className="space-y-4">
                <Card className="p-5 border-border/60">
                  <div className="flex items-center gap-2 mb-3">
                    <BookOpen className="w-4 h-4 text-primary" />
                    <h3 className="font-display font-bold text-sm">Como avaliamos</h3>
                  </div>
                  <ul className="text-xs space-y-2 text-muted-foreground">
                    {COMPETENCIA_NAMES.map((c, i) => (
                      <li key={c} className="flex gap-2">
                        <span className="font-bold text-primary">C{i+1}</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[11px] mt-3 text-muted-foreground">Cada competência vale até 200 pts. Total: 1000.</p>
                </Card>
                <Card className="p-5 border-border/60 bg-gradient-to-br from-primary/5 to-fuchsia-500/5">
                  <Lightbulb className="w-5 h-5 text-amber-500 mb-2" />
                  <h3 className="font-display font-bold text-sm">Dica</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Estruture em 4 parágrafos: introdução com tese, dois argumentos e proposta de intervenção com agente, ação, modo, finalidade e detalhamento.
                  </p>
                </Card>
              </aside>
            </div>
          </TabsContent>

          {/* RESULT */}
          <TabsContent value="result" className="mt-6">
            {active && <ResultView essay={active} onBack={() => setView("editor")} />}
          </TabsContent>

          {/* HISTORY */}
          <TabsContent value="history" className="mt-6 space-y-6">
            {stats ? (
              <>
                <Card className="p-6 border-border/60">
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="w-5 h-5 text-primary" />
                    <h2 className="font-display font-bold text-lg">Painel de desempenho</h2>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-4 mb-6">
                    <Card className="p-4 bg-muted/30 border-0">
                      <div className="text-xs text-muted-foreground">Última nota</div>
                      <div className="font-display font-bold text-3xl">{stats.last}</div>
                      {stats.trend !== 0 && (
                        <div className={`text-xs font-medium ${stats.trend > 0 ? "text-emerald-500" : "text-red-500"}`}>
                          {stats.trend > 0 ? "↑" : "↓"} {Math.abs(stats.trend)} vs primeira
                        </div>
                      )}
                    </Card>
                    <Card className="p-4 bg-muted/30 border-0">
                      <div className="text-xs text-muted-foreground">Média</div>
                      <div className="font-display font-bold text-3xl">{stats.avg}</div>
                      <div className="text-xs text-muted-foreground">de {stats.count} redações</div>
                    </Card>
                    <Card className="p-4 bg-muted/30 border-0">
                      <div className="text-xs text-muted-foreground">Recorde</div>
                      <div className="font-display font-bold text-3xl text-amber-500">{stats.best}</div>
                      <div className="text-xs text-muted-foreground">sua melhor</div>
                    </Card>
                  </div>

                  <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><Target className="w-4 h-4" /> Média por competência</h3>
                  <div className="space-y-3">
                    {COMPETENCIA_NAMES.map((c, i) => (
                      <div key={c}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium">C{i+1} · {c}</span>
                          <span className="text-muted-foreground">{stats.compAvg[i]}/200</span>
                        </div>
                        <Progress value={(stats.compAvg[i] / 200) * 100} className="h-2" />
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-6 border-border/60">
                  <h2 className="font-display font-bold text-lg mb-4 flex items-center gap-2">
                    <FileText className="w-5 h-5" /> Histórico ({essays.length})
                  </h2>
                  <div className="space-y-3">
                    {essays.map((e, idx) => {
                      const prev = essays[idx + 1];
                      const diff = prev ? e.correction.notaTotal - prev.correction.notaTotal : 0;
                      const band = gradeBand(e.correction.notaTotal);
                      return (
                        <div key={e.id} className="flex items-center gap-4 p-4 rounded-xl border border-border/60 hover:border-primary/40 transition-colors">
                          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 flex flex-col items-center justify-center flex-shrink-0">
                            <span className="font-display font-bold text-lg leading-none">{e.correction.notaTotal}</span>
                            <span className="text-[9px] text-muted-foreground">/1000</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium truncate">{e.theme}</div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1 flex-wrap">
                              <span>{new Date(e.createdAt).toLocaleDateString("pt-BR")}</span>
                              <span>·</span>
                              <span>{e.wordCount} palavras</span>
                              <span>·</span>
                              <span className={band.color + " font-medium"}>{band.label}</span>
                              {diff !== 0 && (
                                <Badge variant="outline" className={`text-[10px] ${diff > 0 ? "text-emerald-500 border-emerald-500/30" : "text-red-500 border-red-500/30"}`}>
                                  {diff > 0 ? "+" : ""}{diff}
                                </Badge>
                              )}
                            </div>
                          </div>
                          <Button size="sm" variant="outline" onClick={() => { setActive(e); setView("result"); }}>
                            Ver
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => {
                            setEssays(deleteEssay(e.id));
                            toast.success("Redação removida");
                          }}>
                            <Trash2 className="w-4 h-4 text-muted-foreground" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </>
            ) : (
              <Card className="p-12 text-center border-border/60 border-dashed">
                <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                <h3 className="font-display font-bold text-lg">Nenhuma redação ainda</h3>
                <p className="text-muted-foreground text-sm mt-1">Envie sua primeira redação e comece a acompanhar sua evolução.</p>
                <Button className="mt-4 bg-gradient-cta" onClick={() => setView("editor")}>
                  <PenLine className="w-4 h-4 mr-1" /> Escrever agora
                </Button>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function ResultView({ essay, onBack }: { essay: EssayEntry; onBack: () => void }) {
  const c = essay.correction;
  const band = gradeBand(c.notaTotal);
  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="w-4 h-4 mr-1" /> Voltar
      </Button>

      {/* Score hero */}
      <Card className="p-8 border-border/60 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent relative overflow-hidden">
        <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-amber-500/20 blur-3xl" />
        <div className="relative grid md:grid-cols-[auto_1fr] gap-8 items-center">
          <div className="text-center">
            <div className="relative w-40 h-40 mx-auto">
              <svg className="w-full h-full -rotate-90">
                <circle cx="80" cy="80" r="70" stroke="currentColor" strokeWidth="10" fill="none" className="text-muted/30" />
                <circle cx="80" cy="80" r="70" stroke="url(#g)" strokeWidth="10" fill="none"
                  strokeDasharray={`${(c.notaTotal / 1000) * 440} 440`} strokeLinecap="round" />
                <defs>
                  <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" />
                    <stop offset="100%" stopColor="#f59e0b" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display font-bold text-4xl">{c.notaTotal}</span>
                <span className="text-xs text-muted-foreground">de 1000</span>
              </div>
            </div>
            <Badge className={`mt-3 ${band.color} bg-background border`}>
              {band.label}
            </Badge>
          </div>
          <div>
            <Badge variant="outline">Tema</Badge>
            <h2 className="font-display font-bold text-2xl mt-2">{essay.theme}</h2>
            <p className="text-sm text-muted-foreground mt-3 leading-relaxed">{c.comentarioGeral}</p>
            <div className="text-xs text-muted-foreground mt-3">
              {new Date(essay.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })} · {essay.wordCount} palavras
            </div>
          </div>
        </div>
      </Card>

      {/* Competências */}
      <div>
        <h3 className="font-display font-bold text-lg mb-4 flex items-center gap-2">
          <Target className="w-5 h-5 text-primary" /> Notas por competência
        </h3>
        <div className="grid md:grid-cols-2 gap-4">
          {c.competencias.map((comp, i) => {
            const pct = (comp.nota / 200) * 100;
            return (
              <Card key={i} className="p-5 border-border/60">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <div className="text-xs text-muted-foreground">COMPETÊNCIA {i+1}</div>
                    <div className="font-semibold text-sm">{comp.nome}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-display font-bold text-2xl">{comp.nota}</div>
                    <div className="text-[10px] text-muted-foreground">/ 200</div>
                  </div>
                </div>
                <Progress value={pct} className="h-2 mb-4" />
                <div className="space-y-2 text-xs">
                  <div className="flex gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 flex-shrink-0" />
                    <span><span className="font-semibold">Forte:</span> {comp.pontosFortes}</span>
                  </div>
                  <div className="flex gap-2">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-500 mt-0.5 flex-shrink-0" />
                    <span><span className="font-semibold">A melhorar:</span> {comp.pontosFracos}</span>
                  </div>
                  <div className="flex gap-2 pt-1 border-t border-border/40 mt-2">
                    <Lightbulb className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
                    <span className="text-muted-foreground">{comp.sugestao}</span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Trechos destacados */}
      {c.trechosDestaque.length > 0 && (
        <Card className="p-6 border-border/60">
          <h3 className="font-display font-bold text-lg mb-4">Trechos analisados</h3>
          <div className="space-y-3">
            {c.trechosDestaque.map((t, i) => (
              <div key={i} className={`p-4 rounded-xl border-l-4 ${
                t.tipo === "positivo"
                  ? "bg-emerald-500/5 border-emerald-500"
                  : "bg-amber-500/5 border-amber-500"
              }`}>
                <p className="text-sm italic font-serif">"{t.trecho}"</p>
                <p className="text-xs text-muted-foreground mt-2 flex items-start gap-2">
                  {t.tipo === "positivo"
                    ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 flex-shrink-0" />
                    : <AlertCircle className="w-3.5 h-3.5 text-amber-500 mt-0.5 flex-shrink-0" />}
                  {t.comentario}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Previsão de nota TRI */}
      {c.previsaoNota && (
        <Card className="p-6 border-border/60 bg-gradient-to-br from-blue-500/10 via-background to-fuchsia-500/5">
          <h3 className="font-display font-bold text-lg mb-3 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-blue-500" /> Previsão de nota oficial
          </h3>
          <div className="flex items-baseline gap-3 mb-2">
            <span className="font-display font-bold text-4xl">{c.previsaoNota.notaEstimada}</span>
            <span className="text-sm text-muted-foreground">/ 1000 · faixa {c.previsaoNota.faixa}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full ml-auto ${
              c.previsaoNota.confianca === "alta" ? "bg-emerald-500/15 text-emerald-500"
              : c.previsaoNota.confianca === "media" ? "bg-amber-500/15 text-amber-500"
              : "bg-muted text-muted-foreground"
            }`}>confiança {c.previsaoNota.confianca}</span>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">{c.previsaoNota.justificativa}</p>
        </Card>
      )}

      {/* Repertórios sugeridos */}
      {c.repertorios && c.repertorios.length > 0 && (
        <Card className="p-6 border-border/60">
          <h3 className="font-display font-bold text-lg mb-1 flex items-center gap-2">
            <Library className="w-5 h-5 text-primary" /> Repertórios para usar
          </h3>
          <p className="text-xs text-muted-foreground mb-4">Conexões socioculturais que elevam a C2 e C3.</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {c.repertorios.map((r, i) => (
              <div key={i} className="p-4 rounded-xl border border-border/60 bg-card/60">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <p className="font-semibold text-sm">{r.titulo}</p>
                  <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-primary/10 text-primary shrink-0">{r.categoria}</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{r.comoUsar}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Exemplo nota 1000 */}
      {c.exemploNota1000 && (
        <Card className="p-6 border-2 border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-background to-background">
          <h3 className="font-display font-bold text-lg mb-1 flex items-center gap-2">
            <Crown className="w-5 h-5 text-emerald-500" /> Exemplo padrão nota 1000
          </h3>
          <p className="text-xs text-muted-foreground mb-4">Reescrita do seu trecho elevando a <strong>{c.exemploNota1000.competenciaFoco}</strong>.</p>
          <div className="space-y-3">
            <div className="p-3 rounded-lg border border-border/60 bg-muted/30">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">Seu trecho original</p>
              <p className="text-sm font-serif italic">"{c.exemploNota1000.trechoOriginal}"</p>
            </div>
            <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5">
              <p className="text-[11px] uppercase tracking-wide text-emerald-600 dark:text-emerald-400 mb-1">Versão nota 1000</p>
              <p className="text-sm font-serif">{c.exemploNota1000.versaoNota1000}</p>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">💡 {c.exemploNota1000.porqueFunciona}</p>
          </div>
        </Card>
      )}

      {/* Próximos passos */}
      <Card className="p-6 border-border/60 bg-gradient-to-br from-primary/5 to-fuchsia-500/5">
        <h3 className="font-display font-bold text-lg mb-4 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" /> Próximos passos
        </h3>
        <ol className="space-y-3">
          {c.proximosPassos.map((p, i) => (
            <li key={i} className="flex gap-3">
              <span className="w-7 h-7 rounded-full bg-gradient-cta text-white font-bold text-sm flex items-center justify-center flex-shrink-0">
                {i+1}
              </span>
              <span className="text-sm pt-1">{p}</span>
            </li>
          ))}
        </ol>
      </Card>

      {/* Texto original */}
      <Card className="p-6 border-border/60">
        <h3 className="font-display font-bold text-lg mb-3">Sua redação</h3>
        <div className="font-serif text-[15px] leading-relaxed whitespace-pre-wrap text-muted-foreground">
          {essay.text}
        </div>
      </Card>
    </div>
  );
}
