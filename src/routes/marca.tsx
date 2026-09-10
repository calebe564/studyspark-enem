import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Brain, Trophy, Rocket, Quote, Heart, Zap, Star, Crown, Flame, Target, Users } from "lucide-react";
import { useState } from "react";
import zuriHeroIcon from "@/assets/zuri-hero-icon.png";

export const Route = createFileRoute("/marca")({
  component: MarcaPage,
  head: () => ({
    meta: [
      { title: "Identidade PROVAZ - A marca da aprovação" },
      { name: "description", content: "Conheça a identidade oficial do PROVAZ: mascote NA, linguagem própria, slogans e o estilo que une a comunidade rumo à aprovação." },
    ],
  }),
});

const slogans = [
  { text: "Estuda hoje. Aprova sempre.", tag: "Manifesto" },
  { text: "A gente não estuda sozinho.", tag: "Comunidade" },
  { text: "Cada questão é um passo.", tag: "Evolução" },
  { text: "Inteligência que vira aprovação.", tag: "Premium" },
  { text: "PROVAZ. A casa de quem passa.", tag: "Pertencimento" },
  { text: "Foco no que importa. Resto a gente cuida.", tag: "Clareza" },
];

const lexicon = [
  { word: "Bezera", meaning: "Como chamamos quem é da casa. Aluno + da NA.", emoji: "🦊" },
  { word: "Modo NA", meaning: "Estado mental de foco extremo. Sem ruído, só evolução.", emoji: "⚡" },
  { word: "Sprintar", meaning: "Acelerar nos últimos 30 dias antes da prova.", emoji: "🏃" },
  { word: "Aprovódromo", meaning: "Nosso ranking. Quem tá na frente, tá perto da vaga.", emoji: "🏁" },
  { word: "Treta TRI", meaning: "Quando você acerta a difícil e erra a fácil. Acontece.", emoji: "🎯" },
  { word: "Streak Sagrado", meaning: "Sequência de dias estudando. Não quebra por nada.", emoji: "🔥" },
  { word: "Fechar o gabarito", meaning: "Acertar tudo. Momento raro, sensação eterna.", emoji: "✅" },
  { word: "Subir TRI", meaning: "Evoluir de verdade no simulado, não só de chute.", emoji: "📈" },
];

const pillars = [
  { icon: Rocket, title: "Evolução", desc: "Toda jornada é construída em pequenos passos diários. A gente celebra cada um.", color: "from-rose-500 to-orange-500" },
  { icon: Brain, title: "Inteligência", desc: "Estudo orientado por dados, não por achismo. IA, TRI e clareza.", color: "from-indigo-500 to-fuchsia-500" },
  { icon: Trophy, title: "Aprovação", desc: "Não é sobre estudar mais. É sobre passar. E passar com a gente.", color: "from-amber-400 to-yellow-500" },
  { icon: Sparkles, title: "Modernidade", desc: "Visual jovem, premium e direto. Nada de cara de cursinho dos anos 2000.", color: "from-cyan-400 to-emerald-500" },
];

const palette = [
  { name: "Aprovação", hex: "#FF5A1F", token: "--primary" },
  { name: "Foco", hex: "#0F172A", token: "--background" },
  { name: "Conquista", hex: "#FACC15", token: "--gold" },
  { name: "Evolução", hex: "#A855F7", token: "--accent" },
  { name: "Comunidade", hex: "#10B981", token: "--success" },
  { name: "Papel", hex: "#F8FAFC", token: "--foreground" },
];

const community = [
  { icon: Heart, title: "Ninguém solta a mão de ninguém", desc: "Dúvida postada é dúvida respondida em até 30 min." },
  { icon: Users, title: "Rituais coletivos", desc: "Revisão das 21h, sexta de simulado, domingo de descanso sagrado." },
  { icon: Flame, title: "Streak é cultura", desc: "Quebrou o streak? A galera te chama de volta. Sem julgamento." },
  { icon: Crown, title: "Quem passa, volta", desc: "Aprovados viram mentores. A casa nunca esquece quem é dela." },
];

export default function MarcaPage() {
  const [picked, setPicked] = useState(0);
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,hsl(var(--primary)/0.15),transparent_50%),radial-gradient(circle_at_80%_60%,hsl(280_90%_60%/0.12),transparent_50%)]" />
        <div className="absolute inset-0 opacity-[0.03] [background-image:linear-gradient(hsl(var(--foreground))_1px,transparent_1px),linear-gradient(90deg,hsl(var(--foreground))_1px,transparent_1px)] [background-size:48px_48px]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-20 md:py-28">
          <Badge className="mb-6 bg-gradient-to-r from-primary to-fuchsia-500 text-white border-0">Identidade Oficial · v1.0</Badge>
          <div className="grid md:grid-cols-[1.2fr_1fr] gap-10 items-center">
            <div>
              <h1 className="font-display text-5xl md:text-7xl font-black leading-[0.95] tracking-tight">
                A casa de <br/>
                <span className="text-gradient">quem passa.</span>
              </h1>
              <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-xl">
                PROVAZ não é cursinho. É um <strong className="text-foreground">movimento</strong>. Uma comunidade de quem decidiu que esse ano a vaga é nossa.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button size="lg" className="bg-gradient-cta shadow-glow">Entrar pra Comunidade</Button>
                <Button size="lg" variant="outline">Baixar Brand Kit</Button>
              </div>
              <div className="mt-10 flex items-center gap-6 text-sm text-muted-foreground">
                <div><span className="text-2xl font-display font-bold text-foreground">+82k</span><br/>bezeras na ativa</div>
                <div className="w-px h-10 bg-border" />
                <div><span className="text-2xl font-display font-bold text-foreground">9.2k</span><br/>aprovados em 2025</div>
                <div className="w-px h-10 bg-border" />
                <div><span className="text-2xl font-display font-bold text-foreground">340</span><br/>dias de streak coletivo</div>
              </div>
            </div>

            {/* MASCOTE */}
            <div className="relative">
              <div className="absolute -inset-8 bg-gradient-to-br from-primary/30 via-fuchsia-500/20 to-amber-400/30 blur-3xl rounded-full" />
              <Card className="relative aspect-square bg-gradient-to-br from-slate-900 to-slate-950 border-2 border-primary/30 overflow-hidden">
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg viewBox="0 0 200 200" className="w-[78%] h-[78%]">
                    <defs>
                      <linearGradient id="furG" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#FF8A3D"/>
                        <stop offset="100%" stopColor="#FF5A1F"/>
                      </linearGradient>
                      <radialGradient id="cheek" cx="0.5" cy="0.5" r="0.5">
                        <stop offset="0%" stopColor="#FCA5A5" stopOpacity="0.7"/>
                        <stop offset="100%" stopColor="#FCA5A5" stopOpacity="0"/>
                      </radialGradient>
                    </defs>
                    {/* head */}
                    <ellipse cx="100" cy="108" rx="62" ry="58" fill="url(#furG)"/>
                    {/* ears */}
                    <polygon points="48,70 58,30 82,62" fill="url(#furG)"/>
                    <polygon points="152,70 142,30 118,62" fill="url(#furG)"/>
                    <polygon points="55,62 62,42 75,60" fill="#1E1B4B"/>
                    <polygon points="145,62 138,42 125,60" fill="#1E1B4B"/>
                    {/* face white */}
                    <ellipse cx="100" cy="120" rx="42" ry="34" fill="#FFF7ED"/>
                    {/* cheeks */}
                    <circle cx="68" cy="128" r="12" fill="url(#cheek)"/>
                    <circle cx="132" cy="128" r="12" fill="url(#cheek)"/>
                    {/* eyes (glasses) */}
                    <circle cx="80" cy="108" r="13" fill="#0F172A"/>
                    <circle cx="120" cy="108" r="13" fill="#0F172A"/>
                    <circle cx="83" cy="105" r="3.5" fill="#fff"/>
                    <circle cx="123" cy="105" r="3.5" fill="#fff"/>
                    {/* glasses frame */}
                    <circle cx="80" cy="108" r="15" fill="none" stroke="#FACC15" strokeWidth="2.5"/>
                    <circle cx="120" cy="108" r="15" fill="none" stroke="#FACC15" strokeWidth="2.5"/>
                    <line x1="95" y1="108" x2="105" y2="108" stroke="#FACC15" strokeWidth="2.5"/>
                    {/* nose + mouth */}
                    <ellipse cx="100" cy="130" rx="4" ry="3" fill="#0F172A"/>
                    <path d="M92 138 Q100 146 108 138" stroke="#0F172A" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
                    {/* graduation cap */}
                    <rect x="62" y="54" width="76" height="8" fill="#0F172A"/>
                    <polygon points="50,58 100,40 150,58 100,76" fill="#0F172A"/>
                    <circle cx="100" cy="58" r="3" fill="#FACC15"/>
                    <line x1="100" y1="58" x2="138" y2="62" stroke="#FACC15" strokeWidth="1.5"/>
                    <circle cx="140" cy="64" r="3" fill="#FACC15"/>
                  </svg>
                </div>
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
                  <div>
                    <div className="text-[10px] tracking-[0.3em] text-primary font-bold">MASCOTE OFICIAL</div>
                    <div className="font-display text-3xl font-black text-white">NA</div>
                    <div className="text-xs text-slate-400">a raposa que não dorme antes da prova</div>
                  </div>
                  <Badge variant="secondary" className="bg-amber-400/20 text-amber-300 border border-amber-400/40">est. 2024</Badge>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* PILARES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="flex items-end justify-between mb-10 flex-wrap gap-4">
          <div>
            <div className="text-xs tracking-[0.3em] text-primary font-bold mb-2">O QUE A MARCA TRANSMITE</div>
            <h2 className="font-display text-4xl md:text-5xl font-black">Quatro pilares. Uma promessa.</h2>
          </div>
          <p className="text-muted-foreground max-w-md">Tudo que a gente desenha, escreve ou solta no ar passa por esse filtro.</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {pillars.map((p, i) => (
            <Card key={i} className="p-6 relative overflow-hidden group hover:border-primary/40 transition-all">
              <div className={`absolute -top-12 -right-12 w-32 h-32 rounded-full bg-gradient-to-br ${p.color} opacity-20 group-hover:opacity-40 blur-2xl transition`} />
              <div className={`relative w-12 h-12 rounded-xl bg-gradient-to-br ${p.color} flex items-center justify-center mb-4 shadow-lg`}>
                <p.icon className="w-6 h-6 text-white"/>
              </div>
              <div className="font-display text-2xl font-black mb-2">{p.title}</div>
              <p className="text-sm text-muted-foreground leading-relaxed">{p.desc}</p>
              <div className="mt-4 text-[10px] tracking-widest text-muted-foreground/60">0{i+1} / 04</div>
            </Card>
          ))}
        </div>
      </section>

      {/* SLOGANS */}
      <section className="border-y border-border/50 bg-gradient-to-b from-muted/20 to-transparent py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-end justify-between mb-10 flex-wrap gap-4">
            <div>
              <div className="text-xs tracking-[0.3em] text-primary font-bold mb-2">SLOGANS OFICIAIS</div>
              <h2 className="font-display text-4xl md:text-5xl font-black">As frases que <span className="text-gradient">colam.</span></h2>
            </div>
            <Button variant="outline" onClick={() => setPicked((p) => (p + 1) % slogans.length)}>
              <Zap className="w-4 h-4 mr-2"/> Sortear frase
            </Button>
          </div>

          <Card className="p-10 md:p-16 mb-8 bg-gradient-to-br from-slate-900 via-slate-950 to-black border-primary/20 relative overflow-hidden">
            <Quote className="absolute top-6 left-6 w-16 h-16 text-primary/20"/>
            <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-primary/20 rounded-full blur-3xl"/>
            <div className="relative">
              <Badge className="bg-primary/20 text-primary border-primary/40 mb-6">{slogans[picked].tag}</Badge>
              <div className="font-display text-4xl md:text-7xl font-black text-white leading-[0.95] max-w-4xl">
                "{slogans[picked].text}"
              </div>
              <div className="mt-8 text-xs tracking-[0.3em] text-slate-500">— PROVAZ · PZ {String(picked+1).padStart(2,"0")}/{String(slogans.length).padStart(2,"0")}</div>
            </div>
          </Card>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {slogans.map((s, i) => (
              <button key={i} onClick={() => setPicked(i)} className={`text-left p-5 rounded-xl border transition-all ${picked===i ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}>
                <div className="text-[10px] tracking-widest text-primary font-bold mb-2">{s.tag.toUpperCase()}</div>
                <div className="font-display text-lg font-bold leading-tight">{s.text}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* LINGUAGEM PRÓPRIA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="mb-10">
          <div className="text-xs tracking-[0.3em] text-primary font-bold mb-2">DICIONÁRIO DA CASA</div>
          <h2 className="font-display text-4xl md:text-5xl font-black">A gente fala <span className="text-gradient">a mesma língua.</span></h2>
          <p className="text-muted-foreground mt-3 max-w-2xl">Palavras que só quem é da NA entende. Compartilha o vocabulário, fortalece o pertencimento.</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {lexicon.map((l, i) => (
            <Card key={i} className="p-5 hover:border-primary/40 transition group">
              <div className="text-3xl mb-3">{l.emoji}</div>
              <div className="font-display text-xl font-black mb-1 group-hover:text-primary transition">{l.word}</div>
              <div className="text-sm text-muted-foreground leading-relaxed">{l.meaning}</div>
            </Card>
          ))}
        </div>
      </section>

      {/* PALETA + TIPOGRAFIA */}
      <section className="border-y border-border/50 py-20 bg-muted/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-12">
          <div>
            <div className="text-xs tracking-[0.3em] text-primary font-bold mb-2">PALETA</div>
            <h3 className="font-display text-3xl md:text-4xl font-black mb-6">Cores com <span className="text-gradient">propósito.</span></h3>
            <div className="grid grid-cols-2 gap-3">
              {palette.map((c, i) => (
                <div key={i} className="rounded-xl overflow-hidden border border-border">
                  <div className="h-24" style={{ background: c.hex }} />
                  <div className="p-3 bg-background">
                    <div className="font-display font-bold">{c.name}</div>
                    <div className="text-xs text-muted-foreground font-mono">{c.hex} · {c.token}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs tracking-[0.3em] text-primary font-bold mb-2">TIPOGRAFIA</div>
            <h3 className="font-display text-3xl md:text-4xl font-black mb-6">Voz <span className="text-gradient">forte.</span> Leitura limpa.</h3>
            <Card className="p-8 mb-4 bg-gradient-to-br from-background to-muted/30">
              <div className="text-xs tracking-widest text-muted-foreground mb-2">DISPLAY · TÍTULOS</div>
              <div className="font-display text-6xl font-black leading-none">Aa Bb Cc</div>
              <div className="font-display text-xl font-bold mt-3">Pesado, decidido, sem medo.</div>
            </Card>
            <Card className="p-8">
              <div className="text-xs tracking-widest text-muted-foreground mb-2">CORPO · TEXTOS</div>
              <div className="text-3xl font-medium">Aa Bb Cc</div>
              <p className="mt-3 text-base leading-relaxed">Estudar é solitário até virar coletivo. A gente escreve como fala: direto, sem rodeio, com carinho de quem já passou pela mesma noite virada.</p>
            </Card>
          </div>
        </div>
      </section>

      {/* CULTURA DA COMUNIDADE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="text-xs tracking-[0.3em] text-primary font-bold mb-2">CULTURA</div>
          <h2 className="font-display text-4xl md:text-5xl font-black">Como a gente <span className="text-gradient">se trata aqui.</span></h2>
          <p className="text-muted-foreground mt-4">Quatro acordos que todo mundo na NA assina, mesmo sem assinar.</p>
        </div>
        <div className="grid md:grid-cols-2 gap-5">
          {community.map((c, i) => (
            <Card key={i} className="p-7 flex gap-5 hover:border-primary/40 transition group">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-fuchsia-500/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition">
                <c.icon className="w-7 h-7 text-primary"/>
              </div>
              <div>
                <div className="font-display text-xl font-black mb-1">{c.title}</div>
                <p className="text-sm text-muted-foreground leading-relaxed">{c.desc}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-24">
        <Card className="relative overflow-hidden p-12 md:p-20 bg-gradient-to-br from-primary via-fuchsia-600 to-indigo-700 border-0 text-white text-center">
          <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(circle_at_2px_2px,white_1px,transparent_0)] [background-size:32px_32px]"/>
          <div className="relative">
            <Star className="w-12 h-12 mx-auto mb-4 fill-white text-white"/>
            <h2 className="font-display text-4xl md:text-6xl font-black mb-4">Bem-vindo à PROVAZ</h2>
            <p className="text-lg md:text-xl text-white/90 max-w-2xl mx-auto mb-8">Você não tá entrando num cursinho. Você tá entrando numa casa que torce por você até a hora do gabarito.</p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Button size="lg" variant="secondary" className="bg-white text-primary hover:bg-white/90">Fazer parte</Button>
              <Button size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10 bg-transparent">Ver manifesto</Button>
            </div>
            <div className="mt-10 font-display text-2xl md:text-3xl font-black tracking-tight">Estuda hoje. <span className="text-amber-300">Aprova sempre.</span></div>
          </div>
        </Card>
      </section>
    </div>
  );
}
