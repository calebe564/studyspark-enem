import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search, X, Clock, TrendingUp, PlayCircle, FileQuestion, ClipboardList,
  PenLine, RefreshCw, Sparkles, ArrowRight, Filter, Command,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/busca")({
  head: () => ({
    meta: [
      { title: "Busca Inteligente — Norta Academy" },
      { name: "description", content: "Encontre aulas, questões, simulados, redações e revisões em segundos." },
      { property: "og:title", content: "Busca Inteligente — Norta Academy" },
      { property: "og:description", content: "Busca rápida com filtros, sugestões e histórico." },
    ],
  }),
  component: BuscaPage,
});

type Kind = "aula" | "questao" | "simulado" | "redacao" | "revisao";

type Item = {
  id: string;
  kind: Kind;
  title: string;
  subject: string;
  description: string;
  meta?: string;
  to: string;
  popularity: number; // 0-100
  tags: string[];
};

const KIND_META: Record<Kind, { label: string; icon: any; color: string; ring: string }> = {
  aula:      { label: "Aula",      icon: PlayCircle,    color: "text-sky-500",     ring: "bg-sky-500/10" },
  questao:   { label: "Questão",   icon: FileQuestion,  color: "text-emerald-500", ring: "bg-emerald-500/10" },
  simulado:  { label: "Simulado",  icon: ClipboardList, color: "text-fuchsia-500", ring: "bg-fuchsia-500/10" },
  redacao:   { label: "Redação",   icon: PenLine,       color: "text-amber-500",   ring: "bg-amber-500/10" },
  revisao:   { label: "Revisão",   icon: RefreshCw,     color: "text-violet-500",  ring: "bg-violet-500/10" },
};

const DATA: Item[] = [
  { id: "a1", kind: "aula", title: "Função quadrática — vértice e raízes", subject: "Matemática", description: "Aula 21 min com Profa. Helena. Análise de gráfico, delta e Bhaskara.", meta: "21:05", to: "/aula", popularity: 92, tags: ["matemática","funções","enem","bhaskara"] },
  { id: "a2", kind: "aula", title: "Revolução Industrial: causas e efeitos", subject: "História", description: "Da Inglaterra ao mundo: máquina a vapor, urbanização e questão social.", meta: "18:40", to: "/aula", popularity: 81, tags: ["história","séc xix","economia"] },
  { id: "a3", kind: "aula", title: "Termodinâmica — 1ª e 2ª Leis", subject: "Física", description: "Energia interna, entropia e ciclos. Aplicações no ENEM.", meta: "24:10", to: "/aula", popularity: 76, tags: ["física","calor","entropia"] },
  { id: "a4", kind: "aula", title: "Interpretação de texto: tese e argumento", subject: "Português", description: "Como identificar a tese e mapear os argumentos do autor.", meta: "15:30", to: "/aula", popularity: 88, tags: ["português","interpretação","redação"] },
  { id: "a5", kind: "aula", title: "Genética — 1ª e 2ª Leis de Mendel", subject: "Biologia", description: "Cruzamentos, probabilidade e quadro de Punnett.", meta: "19:05", to: "/aula", popularity: 71, tags: ["biologia","mendel","genética"] },

  { id: "q1", kind: "questao", title: "ENEM 2022 — Função afim aplicada", subject: "Matemática", description: "Custo de produção e ponto de equilíbrio. Nível médio.", meta: "Médio", to: "/simulados", popularity: 64, tags: ["matemática","enem","função"] },
  { id: "q2", kind: "questao", title: "ENEM 2021 — Cinemática vetorial", subject: "Física", description: "Velocidade média e deslocamento. Questão 137 do caderno azul.", meta: "Difícil", to: "/simulados", popularity: 55, tags: ["física","movimento","enem"] },
  { id: "q3", kind: "questao", title: "ENEM 2023 — Variação linguística", subject: "Português", description: "Identifique o registro informal no trecho do romance.", meta: "Fácil", to: "/simulados", popularity: 73, tags: ["português","linguagem"] },

  { id: "s1", kind: "simulado", title: "Simulado ENEM Completo — Dia 1", subject: "Linguagens & Humanas", description: "90 questões + redação. Cronômetro real e cálculo TRI.", meta: "5h 30min", to: "/simulados", popularity: 95, tags: ["enem","simulado","tri"] },
  { id: "s2", kind: "simulado", title: "Simulado ENEM Completo — Dia 2", subject: "Natureza & Matemática", description: "90 questões com nível ENEM e correção comentada.", meta: "5h", to: "/simulados", popularity: 90, tags: ["enem","matemática","natureza"] },
  { id: "s3", kind: "simulado", title: "Mini-simulado de Matemática", subject: "Matemática", description: "20 questões focadas em funções, geometria e estatística.", meta: "1h", to: "/simulados", popularity: 68, tags: ["matemática","rápido"] },

  { id: "r1", kind: "redacao", title: "Modelo nota 1000 — Tema saúde mental", subject: "Redação", description: "Estrutura dissertativa-argumentativa exemplar com proposta de intervenção.", meta: "Nota 1000", to: "/redacao", popularity: 89, tags: ["redação","modelo","mil"] },
  { id: "r2", kind: "redacao", title: "Banco de repertórios — Filosofia", subject: "Redação", description: "50 citações de Kant, Bauman, Foucault prontas para usar.", meta: "Repertório", to: "/redacao", popularity: 77, tags: ["redação","filosofia","repertório"] },
  { id: "r3", kind: "redacao", title: "Correção AI da minha redação", subject: "Redação", description: "Envie sua redação e receba feedback nas 5 competências.", meta: "AI", to: "/redacao", popularity: 84, tags: ["redação","correção","ia"] },

  { id: "rv1", kind: "revisao", title: "Flashcards — Revolução Francesa", subject: "História", description: "Revisão espaçada (SRS) com 32 cards.", meta: "32 cards", to: "/revisoes", popularity: 60, tags: ["história","flashcards","srs"] },
  { id: "rv2", kind: "revisao", title: "Resumo — Citoplasma e organelas", subject: "Biologia", description: "Mapa mental e tabela comparativa de organelas.", meta: "Mapa mental", to: "/revisoes", popularity: 58, tags: ["biologia","célula","resumo"] },
  { id: "rv3", kind: "revisao", title: "Fórmulas essenciais de Matemática", subject: "Matemática", description: "Compilado de fórmulas para revisão rápida no dia da prova.", meta: "PDF", to: "/revisoes", popularity: 86, tags: ["matemática","fórmulas","revisão"] },
];

const TRENDING = ["Função quadrática", "Redação nota 1000", "Simulado ENEM", "Termodinâmica", "Genética Mendel"];
const HISTORY_KEY = "bomestudo:search:history";

function score(item: Item, q: string): number {
  if (!q) return item.popularity;
  const query = q.toLowerCase();
  const tokens = query.split(/\s+/).filter(Boolean);
  let s = 0;
  const title = item.title.toLowerCase();
  const subject = item.subject.toLowerCase();
  const desc = item.description.toLowerCase();
  const tags = item.tags.join(" ").toLowerCase();
  for (const t of tokens) {
    if (title.includes(t)) s += 50;
    if (title.startsWith(t)) s += 30;
    if (subject.includes(t)) s += 25;
    if (tags.includes(t)) s += 20;
    if (desc.includes(t)) s += 8;
  }
  s += item.popularity * 0.15;
  return s;
}

function highlight(text: string, q: string) {
  if (!q.trim()) return text;
  const tokens = q.trim().split(/\s+/).filter(Boolean).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!tokens.length) return text;
  const re = new RegExp(`(${tokens.join("|")})`, "ig");
  const parts = text.split(re);
  return parts.map((p, i) =>
    re.test(p) ? <mark key={i} className="bg-primary/20 text-foreground rounded px-0.5">{p}</mark> : <span key={i}>{p}</span>
  );
}

const KINDS: (Kind | "all")[] = ["all", "aula", "questao", "simulado", "redacao", "revisao"];

function loadHistory(): string[] {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch { return []; }
}

function BuscaPage() {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Kind | "all">("all");
  const [history, setHistory] = useState<string[]>([]);
  const [active, setActive] = useState(0);
  const [showSuggest, setShowSuggest] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setHistory(loadHistory()); inputRef.current?.focus(); }, []);

  // Cmd/Ctrl+K to focus
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault(); inputRef.current?.focus(); inputRef.current?.select();
      }
      if (e.key === "Escape") inputRef.current?.blur();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const results = useMemo(() => {
    let list = DATA.filter(i => kind === "all" || i.kind === kind);
    list = list
      .map(i => ({ i, s: score(i, q) }))
      .filter(x => !q || x.s > 10)
      .sort((a, b) => b.s - a.s)
      .map(x => x.i);
    return list;
  }, [q, kind]);

  // Suggestions: titles + subjects + tags matching
  const suggestions = useMemo(() => {
    if (!q.trim()) return [];
    const ql = q.toLowerCase();
    const pool = new Set<string>();
    for (const i of DATA) {
      if (i.title.toLowerCase().includes(ql)) pool.add(i.title);
      if (i.subject.toLowerCase().includes(ql)) pool.add(i.subject);
      for (const t of i.tags) if (t.toLowerCase().includes(ql)) pool.add(t);
    }
    return Array.from(pool).slice(0, 6);
  }, [q]);

  function commit(value: string) {
    const v = value.trim();
    if (!v) return;
    const next = [v, ...history.filter(h => h !== v)].slice(0, 8);
    setHistory(next);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  }

  function clearHistory() {
    setHistory([]); localStorage.removeItem(HISTORY_KEY);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(a => Math.min(a + 1, results.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    if (e.key === "Enter") { commit(q); setShowSuggest(false); }
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0 };
    for (const i of DATA) {
      if (q && score(i, q) <= 10) continue;
      c.all = (c.all || 0) + 1;
      c[i.kind] = (c[i.kind] || 0) + 1;
    }
    return c;
  }, [q]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        {/* Hero */}
        <div className="text-center mb-8">
          <Badge variant="secondary" className="gap-1.5 mb-4"><Sparkles className="w-3 h-3" /> Busca inteligente</Badge>
          <h1 className="text-3xl sm:text-5xl font-display font-bold tracking-tight">
            O que você quer <span className="text-gradient">aprender hoje?</span>
          </h1>
          <p className="text-muted-foreground mt-3">Aulas, questões, simulados, redações e revisões — tudo em um lugar.</p>
        </div>

        {/* Search input */}
        <div className="relative">
          <div className="relative bg-card border border-border rounded-2xl shadow-xl ring-1 ring-black/5 dark:ring-white/5 focus-within:ring-2 focus-within:ring-primary transition-all">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <input
              ref={inputRef}
              value={q}
              onChange={e => { setQ(e.target.value); setActive(0); setShowSuggest(true); }}
              onFocus={() => setShowSuggest(true)}
              onBlur={() => setTimeout(() => setShowSuggest(false), 150)}
              onKeyDown={onKey}
              placeholder="Buscar aulas, questões, simulados…"
              className="w-full bg-transparent pl-14 pr-28 py-5 text-base sm:text-lg outline-none placeholder:text-muted-foreground"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
              {q && (
                <button onClick={() => { setQ(""); inputRef.current?.focus(); }} className="p-1.5 hover:bg-muted rounded-md text-muted-foreground">
                  <X className="w-4 h-4" />
                </button>
              )}
              <kbd className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono px-2 py-1 rounded-md bg-muted text-muted-foreground border border-border">
                <Command className="w-3 h-3" /> K
              </kbd>
            </div>
          </div>

          {/* Suggestions dropdown */}
          {showSuggest && (suggestions.length > 0 || (!q && (history.length > 0 || true))) && (
            <div className="absolute left-0 right-0 mt-2 bg-popover border border-border rounded-xl shadow-2xl overflow-hidden z-30">
              {q && suggestions.length > 0 && (
                <div className="p-2">
                  <div className="text-[10px] font-bold uppercase text-muted-foreground px-2 py-1">Sugestões</div>
                  {suggestions.map(s => (
                    <button
                      key={s}
                      onMouseDown={() => { setQ(s); commit(s); setShowSuggest(false); }}
                      className="w-full flex items-center gap-2 px-2 py-2 text-sm hover:bg-muted rounded-md"
                    >
                      <Search className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="flex-1 text-left">{highlight(s, q)}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              )}
              {!q && history.length > 0 && (
                <div className="p-2 border-b border-border">
                  <div className="flex items-center justify-between px-2 py-1">
                    <div className="text-[10px] font-bold uppercase text-muted-foreground">Recentes</div>
                    <button onClick={clearHistory} className="text-[10px] text-muted-foreground hover:text-foreground">Limpar</button>
                  </div>
                  {history.map(h => (
                    <button
                      key={h}
                      onMouseDown={() => { setQ(h); setShowSuggest(false); }}
                      className="w-full flex items-center gap-2 px-2 py-2 text-sm hover:bg-muted rounded-md"
                    >
                      <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="flex-1 text-left">{h}</span>
                    </button>
                  ))}
                </div>
              )}
              {!q && (
                <div className="p-2">
                  <div className="text-[10px] font-bold uppercase text-muted-foreground px-2 py-1 flex items-center gap-1.5">
                    <TrendingUp className="w-3 h-3" /> Em alta
                  </div>
                  {TRENDING.map(t => (
                    <button
                      key={t}
                      onMouseDown={() => { setQ(t); commit(t); setShowSuggest(false); }}
                      className="w-full flex items-center gap-2 px-2 py-2 text-sm hover:bg-muted rounded-md"
                    >
                      <TrendingUp className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="flex-1 text-left">{t}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground flex items-center gap-1 mr-1"><Filter className="w-3.5 h-3.5" /> Filtrar:</span>
          {KINDS.map(k => {
            const active = kind === k;
            const meta = k === "all" ? null : KIND_META[k];
            const Icon = meta?.icon;
            const label = k === "all" ? "Tudo" : meta!.label;
            const count = counts[k] || 0;
            return (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                  active
                    ? "bg-foreground text-background border-foreground"
                    : "bg-card border-border hover:border-foreground/40"
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                {label}
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${active ? "bg-background/20" : "bg-muted"}`}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Results */}
        <div className="mt-6">
          {results.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-border rounded-2xl">
              <Search className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm font-medium">Nenhum resultado para "{q}"</p>
              <p className="text-xs text-muted-foreground mt-1">Tente outras palavras-chave ou remova filtros.</p>
            </div>
          ) : (
            <>
              <div className="text-xs text-muted-foreground mb-3">
                {results.length} resultado{results.length !== 1 && "s"}{q && <> para <span className="text-foreground font-medium">"{q}"</span></>}
              </div>
              <div className="space-y-2">
                {results.map((r, i) => {
                  const meta = KIND_META[r.kind];
                  const Icon = meta.icon;
                  return (
                    <Link
                      key={r.id}
                      to={r.to}
                      onClick={() => commit(q || r.title)}
                      className={`block p-4 rounded-xl border bg-card hover:border-primary/50 hover:shadow-md transition-all group ${
                        i === active ? "border-primary/50 shadow-md" : "border-border"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div className={`w-10 h-10 rounded-lg ${meta.ring} ${meta.color} flex items-center justify-center shrink-0`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <Badge variant="secondary" className="text-[10px] py-0 h-5">{meta.label}</Badge>
                            <span className="text-xs text-muted-foreground">{r.subject}</span>
                            {r.meta && <>
                              <span className="text-xs text-muted-foreground">·</span>
                              <span className="text-xs text-muted-foreground">{r.meta}</span>
                            </>}
                          </div>
                          <h3 className="text-sm font-semibold leading-snug group-hover:text-primary transition-colors">
                            {highlight(r.title, q)}
                          </h3>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{highlight(r.description, q)}</p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-2" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Tips footer */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">↑</kbd><kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">↓</kbd> navegar</span>
          <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">↵</kbd> abrir</span>
          <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">Esc</kbd> sair</span>
          <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">⌘</kbd><kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">K</kbd> focar</span>
        </div>
      </div>
    </div>
  );
}
