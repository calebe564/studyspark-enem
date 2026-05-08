import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Gift, Copy, Share2, Users, Trophy, Coins, Sparkles, Crown,
  Check, Twitter, MessageCircle, Mail, Link2, Zap, Star, Medal, Rocket,
} from "lucide-react";

export const Route = createFileRoute("/indicacoes")({
  component: IndicacoesPage,
  head: () => ({
    meta: [
      { title: "Indique e Ganhe — Bom Estudo" },
      { name: "description", content: "Convide amigos, ganhe XP, moedas e desbloqueie o plano Premium gratuitamente." },
    ],
  }),
});

type ReferralState = {
  code: string;
  invitedEmails: string[];
  confirmed: number; // amigos que se cadastraram
  premium: number;  // amigos que assinaram
  coins: number;
  xp: number;
};

const STORAGE_KEY = "bomestudo:referrals:v1";

function generateCode() {
  const adj = ["ENEM", "PRO", "TOP", "MEGA", "ULTRA", "STAR"];
  const n = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${adj[Math.floor(Math.random() * adj.length)]}-${n}`;
}

function loadState(): ReferralState {
  if (typeof window === "undefined") {
    return { code: "ENEM-XXXX", invitedEmails: [], confirmed: 0, premium: 0, coins: 0, xp: 0 };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const init: ReferralState = {
    code: generateCode(),
    invitedEmails: [],
    confirmed: 3,
    premium: 1,
    coins: 350,
    xp: 420,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
  return init;
}

const TIERS = [
  { id: 1, label: "1 amigo", req: 1, reward: "+100 moedas", icon: Coins, color: "from-amber-400 to-amber-600" },
  { id: 2, label: "3 amigos", req: 3, reward: "Avatar exclusivo", icon: Star, color: "from-fuchsia-400 to-purple-600" },
  { id: 3, label: "5 amigos", req: 5, reward: "1 mês Premium", icon: Crown, color: "from-yellow-400 to-orange-500" },
  { id: 4, label: "10 amigos", req: 10, reward: "3 meses Premium", icon: Rocket, color: "from-cyan-400 to-blue-600" },
  { id: 5, label: "25 amigos", req: 25, reward: "Premium Vitalício", icon: Trophy, color: "from-emerald-400 to-green-600" },
];

const LEADERBOARD = [
  { name: "Marina S.", count: 47, badge: "Lendária" },
  { name: "Caio R.", count: 38, badge: "Mestre" },
  { name: "Júlia P.", count: 29, badge: "Mestre" },
  { name: "Pedro H.", count: 22, badge: "Veterano" },
  { name: "Larissa M.", count: 18, badge: "Veterano" },
  { name: "Rafael T.", count: 14, badge: "Avançado" },
  { name: "Beatriz L.", count: 11, badge: "Avançado" },
  { name: "Gustavo A.", count: 9, badge: "Iniciante" },
];

function IndicacoesPage() {
  const [state, setState] = useState<ReferralState>(() => loadState());
  const [emailInput, setEmailInput] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const link = useMemo(
    () => (typeof window !== "undefined" ? `${window.location.origin}/?ref=${state.code}` : `/?ref=${state.code}`),
    [state.code]
  );

  const message = `Tô estudando pro ENEM no Bom Estudo e tá me ajudando muito! Use meu convite e ganhe bônus: ${link}`;

  const nextTier = TIERS.find((t) => t.req > state.confirmed) ?? TIERS[TIERS.length - 1];
  const prevReq = TIERS.filter((t) => t.req <= state.confirmed).pop()?.req ?? 0;
  const tierProgress = Math.min(100, ((state.confirmed - prevReq) / (nextTier.req - prevReq || 1)) * 100);

  const myRank = useMemo(() => {
    const all = [...LEADERBOARD, { name: "Você", count: state.confirmed, badge: "—" }]
      .sort((a, b) => b.count - a.count);
    return all.findIndex((u) => u.name === "Você") + 1;
  }, [state.confirmed]);

  function copyLink() {
    navigator.clipboard.writeText(link);
    setCopied(true);
    toast.success("Link copiado!");
    setTimeout(() => setCopied(false), 1500);
  }

  function nativeShare() {
    if (navigator.share) {
      navigator.share({ title: "Bom Estudo", text: message, url: link }).catch(() => {});
    } else {
      copyLink();
    }
  }

  function inviteByEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!emailInput.includes("@")) {
      toast.error("E-mail inválido");
      return;
    }
    setState((s) => ({
      ...s,
      invitedEmails: [...s.invitedEmails, emailInput],
      coins: s.coins + 20,
      xp: s.xp + 30,
    }));
    toast.success(`Convite enviado para ${emailInput} (+20 moedas, +30 XP)`);
    setEmailInput("");
  }

  function simulateConfirm() {
    setState((s) => ({
      ...s,
      confirmed: s.confirmed + 1,
      coins: s.coins + 100,
      xp: s.xp + 150,
    }));
    toast.success("Amigo confirmado! +100 moedas, +150 XP");
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_oklch(0.7_0.2_300/0.18),_transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_oklch(0.75_0.18_60/0.15),_transparent_60%)]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-14 grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <Badge className="bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white border-0 mb-4">
              <Sparkles className="w-3 h-3 mr-1" /> Programa de Indicação
            </Badge>
            <h1 className="font-display text-4xl md:text-5xl font-bold leading-tight">
              Indique amigos.<br />
              <span className="text-gradient">Ganhe Premium grátis.</span>
            </h1>
            <p className="text-muted-foreground mt-4 max-w-lg">
              A cada amigo que entrar pelo seu link, você ganha moedas, XP e desbloqueia recompensas exclusivas — incluindo acesso ao plano Premium sem pagar nada.
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-card/80 border border-border text-sm">
                <Coins className="w-4 h-4 text-amber-500" /> +100 moedas / amigo
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-card/80 border border-border text-sm">
                <Zap className="w-4 h-4 text-fuchsia-500" /> +150 XP / amigo
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-card/80 border border-border text-sm">
                <Crown className="w-4 h-4 text-yellow-500" /> Premium em 5 indicações
              </div>
            </div>
          </div>

          {/* Card de stats */}
          <Card className="p-6 bg-gradient-to-br from-card via-card/90 to-card border-border/60 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Seu progresso</p>
                <p className="font-display text-2xl font-bold">{state.confirmed} amigos indicados</p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-fuchsia-500 to-purple-600 flex items-center justify-center shadow-glow">
                <Users className="w-7 h-7 text-white" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 mb-5">
              <Stat icon={Coins} value={state.coins} label="Moedas" tint="text-amber-500" />
              <Stat icon={Zap} value={state.xp} label="XP" tint="text-fuchsia-500" />
              <Stat icon={Trophy} value={`#${myRank}`} label="Ranking" tint="text-emerald-500" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Próxima recompensa: <span className="font-semibold text-foreground">{nextTier.reward}</span></span>
                <span className="font-semibold">{state.confirmed}/{nextTier.req}</span>
              </div>
              <Progress value={tierProgress} className="h-2" />
            </div>
          </Card>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-12">
        {/* LINK + COMPARTILHAR */}
        <section>
          <h2 className="font-display text-2xl font-bold mb-4 flex items-center gap-2">
            <Link2 className="w-6 h-6 text-primary" /> Seu link de convite
          </h2>
          <Card className="p-5 bg-gradient-to-br from-primary/5 via-card to-fuchsia-500/5 border-primary/20">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="flex-1 flex items-center gap-3 px-4 py-3 rounded-xl bg-background/70 border border-border font-mono text-sm overflow-hidden">
                <Sparkles className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="truncate">{link}</span>
              </div>
              <Button onClick={copyLink} className="bg-gradient-cta shadow-glow">
                {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                {copied ? "Copiado" : "Copiar link"}
              </Button>
              <Button variant="outline" onClick={nativeShare}>
                <Share2 className="w-4 h-4 mr-2" /> Compartilhar
              </Button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">
              <ShareBtn
                label="WhatsApp"
                icon={MessageCircle}
                color="bg-emerald-500 hover:bg-emerald-600"
                href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              />
              <ShareBtn
                label="Twitter / X"
                icon={Twitter}
                color="bg-sky-500 hover:bg-sky-600"
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}`}
              />
              <ShareBtn
                label="Telegram"
                icon={Share2}
                color="bg-cyan-500 hover:bg-cyan-600"
                href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(message)}`}
              />
              <ShareBtn
                label="E-mail"
                icon={Mail}
                color="bg-fuchsia-500 hover:bg-fuchsia-600"
                href={`mailto:?subject=Bom Estudo Enem&body=${encodeURIComponent(message)}`}
              />
            </div>

            <form onSubmit={inviteByEmail} className="flex gap-2 mt-5">
              <Input
                type="email"
                placeholder="amigo@email.com"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
              />
              <Button type="submit" variant="secondary">
                <Mail className="w-4 h-4 mr-2" /> Enviar convite
              </Button>
            </form>
            {state.invitedEmails.length > 0 && (
              <p className="text-xs text-muted-foreground mt-3">
                {state.invitedEmails.length} convite(s) enviado(s) por e-mail
              </p>
            )}
          </Card>
        </section>

        <Tabs defaultValue="rewards" className="w-full">
          <TabsList className="grid w-full md:w-auto grid-cols-3 md:inline-grid">
            <TabsTrigger value="rewards"><Gift className="w-4 h-4 mr-2" />Recompensas</TabsTrigger>
            <TabsTrigger value="ranking"><Trophy className="w-4 h-4 mr-2" />Ranking</TabsTrigger>
            <TabsTrigger value="how"><Sparkles className="w-4 h-4 mr-2" />Como funciona</TabsTrigger>
          </TabsList>

          {/* REWARDS */}
          <TabsContent value="rewards" className="mt-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {TIERS.map((t) => {
                const unlocked = state.confirmed >= t.req;
                const Icon = t.icon;
                return (
                  <Card
                    key={t.id}
                    className={`p-5 relative overflow-hidden transition-all ${
                      unlocked
                        ? "border-primary/40 shadow-glow"
                        : "opacity-90 hover:opacity-100"
                    }`}
                  >
                    <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${t.color} opacity-20 blur-2xl`} />
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${t.color} flex items-center justify-center mb-3 shadow-lg`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">{t.label}</p>
                    <p className="font-display font-bold text-lg mt-1">{t.reward}</p>
                    <div className="mt-3">
                      <Progress value={Math.min(100, (state.confirmed / t.req) * 100)} className="h-1.5" />
                      <div className="flex items-center justify-between mt-2 text-xs">
                        <span className="text-muted-foreground">{Math.min(state.confirmed, t.req)}/{t.req}</span>
                        {unlocked ? (
                          <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30">
                            <Check className="w-3 h-3 mr-1" /> Desbloqueado
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">Faltam {t.req - state.confirmed}</span>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>

            <Card className="mt-6 p-5 bg-gradient-to-r from-amber-500/10 via-fuchsia-500/10 to-cyan-500/10 border-dashed">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="font-semibold">Quer testar o fluxo?</p>
                  <p className="text-sm text-muted-foreground">Simule a confirmação de um amigo (apenas para demonstração).</p>
                </div>
                <Button onClick={simulateConfirm} variant="outline">
                  <Users className="w-4 h-4 mr-2" /> Simular indicação confirmada
                </Button>
              </div>
            </Card>
          </TabsContent>

          {/* RANKING */}
          <TabsContent value="ranking" className="mt-6">
            <Card className="p-2 md:p-4 overflow-hidden">
              <div className="divide-y divide-border/50">
                {[...LEADERBOARD, { name: "Você", count: state.confirmed, badge: "—" }]
                  .sort((a, b) => b.count - a.count)
                  .slice(0, 12)
                  .map((u, i) => {
                    const isMe = u.name === "Você";
                    return (
                      <div
                        key={i}
                        className={`flex items-center justify-between gap-3 px-3 py-3 rounded-lg ${
                          isMe ? "bg-gradient-to-r from-primary/10 to-fuchsia-500/10 border border-primary/30" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                            i === 0 ? "bg-gradient-to-br from-yellow-400 to-amber-600 text-white" :
                            i === 1 ? "bg-gradient-to-br from-slate-300 to-slate-500 text-white" :
                            i === 2 ? "bg-gradient-to-br from-amber-700 to-amber-900 text-white" :
                            "bg-muted text-muted-foreground"
                          }`}>
                            {i < 3 ? <Medal className="w-4 h-4" /> : i + 1}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{u.name} {isMe && <span className="text-xs text-primary">(você)</span>}</p>
                            <p className="text-xs text-muted-foreground">{u.badge}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 font-mono font-bold">
                          <Users className="w-4 h-4 text-muted-foreground" />
                          {u.count}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </Card>
          </TabsContent>

          {/* HOW */}
          <TabsContent value="how" className="mt-6">
            <div className="grid md:grid-cols-3 gap-4">
              {[
                { icon: Share2, title: "1. Compartilhe", desc: "Envie seu link único para amigos por WhatsApp, redes sociais ou e-mail." },
                { icon: Users, title: "2. Eles se cadastram", desc: "Cada amigo que criar conta pelo seu link conta como indicação confirmada." },
                { icon: Gift, title: "3. Você ganha", desc: "Receba moedas, XP, avatares exclusivos e desbloqueie meses de Premium grátis." },
              ].map((s, i) => {
                const Icon = s.icon;
                return (
                  <Card key={i} className="p-6 text-center">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-cta flex items-center justify-center shadow-glow mb-4">
                      <Icon className="w-7 h-7 text-white" />
                    </div>
                    <h3 className="font-display font-bold text-lg">{s.title}</h3>
                    <p className="text-sm text-muted-foreground mt-2">{s.desc}</p>
                  </Card>
                );
              })}
            </div>
            <Card className="mt-6 p-6 bg-gradient-to-br from-primary/10 to-fuchsia-500/10 border-primary/20 text-center">
              <Crown className="w-10 h-10 mx-auto text-yellow-500 mb-3" />
              <h3 className="font-display text-xl font-bold">Premium Vitalício com 25 indicações</h3>
              <p className="text-sm text-muted-foreground mt-2 max-w-xl mx-auto">
                Sem mensalidade, sem renovação. Quanto mais amigos você trouxer, mais perto fica de estudar de graça pra sempre.
              </p>
              <Button className="mt-4 bg-gradient-cta shadow-glow" asChild>
                <Link to="/pricing">Ver planos Premium</Link>
              </Button>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function Stat({ icon: Icon, value, label, tint }: { icon: any; value: any; label: string; tint: string }) {
  return (
    <div className="rounded-xl bg-background/60 border border-border/50 p-3 text-center">
      <Icon className={`w-4 h-4 mx-auto ${tint}`} />
      <p className="font-display font-bold text-lg mt-1">{value}</p>
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
    </div>
  );
}

function ShareBtn({ label, icon: Icon, color, href }: { label: string; icon: any; color: string; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-white text-sm font-semibold transition ${color}`}
    >
      <Icon className="w-4 h-4" /> {label}
    </a>
  );
}
