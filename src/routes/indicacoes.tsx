import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  Gift, Copy, Share2, Users, Trophy, Coins, Sparkles, Crown,
  Check, MessageCircle, Mail, Link2, Zap, Star, Medal, Rocket,
  QrCode, Flame, Bot, Loader2, ShieldCheck,
} from "lucide-react";
import {
  getMyReferralDashboard,
  getReferralRanking,
  aiSuggestInviteMessages,
  type ReferralDashboard,
  type RankingRow,
} from "@/lib/referrals.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/indicacoes")({
  component: IndicacoesPage,
  head: () => ({
    meta: [
      { title: "Indique e Ganhe — Norta Academy" },
      { name: "description", content: "Convide amigos, ganhe XP, moedas, badges e desbloqueie Premium gratuitamente." },
    ],
  }),
});

const TIER_META: Record<number, { icon: typeof Coins; color: string }> = {
  1:  { icon: Coins,   color: "from-amber-400 to-amber-600" },
  3:  { icon: Star,    color: "from-fuchsia-400 to-purple-600" },
  5:  { icon: Crown,   color: "from-yellow-400 to-orange-500" },
  10: { icon: Rocket,  color: "from-cyan-400 to-blue-600" },
  25: { icon: Trophy,  color: "from-emerald-400 to-green-600" },
};

const BADGE_META: Record<string, { label: string; color: string; icon: typeof Star }> = {
  recrutador:      { label: "Recrutador",       color: "from-amber-400 to-amber-600",   icon: Star },
  embaixador:      { label: "Embaixador",       color: "from-fuchsia-400 to-purple-600", icon: Crown },
  influencer_enem: { label: "Influencer ENEM",  color: "from-cyan-400 to-blue-600",     icon: Rocket },
  elite_convites:  { label: "Elite Convites",   color: "from-emerald-400 to-green-600", icon: Trophy },
};

function IndicacoesPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setAuthed(!!data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setAuthed(!!s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (authed === null) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 py-12 space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-md mx-auto px-4 py-20 text-center">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-fuchsia-500 to-purple-600 flex items-center justify-center mb-4 shadow-glow">
            <Gift className="w-8 h-8 text-white" />
          </div>
          <h1 className="font-display text-3xl font-bold mb-2">Programa de indicação</h1>
          <p className="text-muted-foreground mb-6">
            Entre para gerar seu link exclusivo e começar a ganhar XP, moedas e Premium grátis indicando amigos.
          </p>
          <Button asChild className="bg-gradient-cta shadow-glow">
            <Link to="/auth" search={{ redirect: "/indicacoes" } as never}>Entrar para ativar</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <Dashboard />;
}

function Dashboard() {
  const fetchDash = useServerFn(getMyReferralDashboard);
  const fetchRank = useServerFn(getReferralRanking);
  const askAi = useServerFn(aiSuggestInviteMessages);
  const [scope, setScope] = useState<"weekly" | "all_time">("weekly");
  const [emailInput, setEmailInput] = useState("");
  const [copied, setCopied] = useState(false);
  const [aiMsgs, setAiMsgs] = useState<{ channel: string; text: string }[] | null>(null);

  const dashQ = useQuery({ queryKey: ["referrals", "dash"], queryFn: () => fetchDash() });
  const rankQ = useQuery({ queryKey: ["referrals", "rank", scope], queryFn: () => fetchRank({ data: { scope } }) });

  const aiMut = useMutation({
    mutationFn: () => askAi(),
    onSuccess: (r) => setAiMsgs(r.messages),
    onError: () => toast.error("Lume IA indisponível agora."),
  });

  const dash = dashQ.data as ReferralDashboard | undefined;
  const rank = (rankQ.data as RankingRow[] | undefined) ?? [];

  const link = useMemo(() => {
    if (!dash) return "";
    if (typeof window === "undefined") return dash.link;
    return `${window.location.origin}/invite/${dash.code}`;
  }, [dash]);

  const message = useMemo(
    () => `Tô estudando pro ENEM no Norta Academy e tá me ajudando muito 🚀 Use meu convite e ganhe bônus: ${link}`,
    [link],
  );

  const qrUrl = link
    ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&color=000&bgcolor=ffffff&margin=8&data=${encodeURIComponent(link)}`
    : "";

  const nextTier = dash?.tiers.find(t => !t.unlocked);
  const prevReq = dash ? [...dash.tiers].reverse().find(t => t.unlocked)?.req ?? 0 : 0;
  const tierProgress = dash && nextTier
    ? Math.min(100, ((dash.stats.total_converted - prevReq) / (nextTier.req - prevReq || 1)) * 100)
    : 100;

  function copyLink() {
    navigator.clipboard.writeText(link);
    setCopied(true);
    toast.success("Link copiado!");
    setTimeout(() => setCopied(false), 1500);
  }
  function nativeShare() {
    if (navigator.share) navigator.share({ title: "Norta Academy", text: message, url: link }).catch(() => {});
    else copyLink();
  }

  if (dashQ.isLoading || !dash) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 py-12 space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_oklch(0.7_0.2_300/0.18),_transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_oklch(0.75_0.18_60/0.15),_transparent_60%)]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12 grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <Badge className="bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white border-0 mb-4">
              <Sparkles className="w-3 h-3 mr-1" /> Programa de Indicação
            </Badge>
            <h1 className="font-display text-4xl md:text-5xl font-bold leading-tight">
              Indique amigos.<br />
              <span className="text-gradient">Ganhe Premium grátis.</span>
            </h1>
            <p className="text-muted-foreground mt-4 max-w-lg">
              A cada amigo que entrar pelo seu link e completar o cadastro, você ganha XP, moedas e desbloqueia recompensas premium — incluindo dias grátis no plano Premium.
            </p>
            <div className="flex flex-wrap gap-2 mt-5">
              <Pill icon={Zap} tint="text-fuchsia-500">+100 XP por amigo</Pill>
              <Pill icon={Flame} tint="text-amber-500">+50 XP bônus a partir do 3º/dia</Pill>
              <Pill icon={Crown} tint="text-yellow-500">Premium em 5 indicações</Pill>
              <Pill icon={ShieldCheck} tint="text-emerald-500">Anti-fraude ativo</Pill>
            </div>
          </div>

          <Card className="p-6 bg-gradient-to-br from-card via-card/90 to-card border-border/60 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Seu progresso</p>
                <p className="font-display text-2xl font-bold">{dash.stats.total_converted} amigos confirmados</p>
                <p className="text-xs text-muted-foreground mt-1">{dash.stats.total_invites} convites totais</p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-fuchsia-500 to-purple-600 flex items-center justify-center shadow-glow">
                <Users className="w-7 h-7 text-white" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 mb-5">
              <Stat icon={Zap}    value={dash.stats.total_xp}             label="XP ganho"   tint="text-fuchsia-500" />
              <Stat icon={Flame}  value={dash.stats.current_streak_days}  label="Streak"     tint="text-amber-500" />
              <Stat icon={Trophy} value={dash.stats.weekly_converted}     label="Semana"     tint="text-emerald-500" />
            </div>
            {nextTier ? (
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Próxima: <span className="font-semibold text-foreground">{nextTier.reward}</span></span>
                  <span className="font-semibold">{dash.stats.total_converted}/{nextTier.req}</span>
                </div>
                <Progress value={tierProgress} className="h-2" />
              </div>
            ) : (
              <Badge className="bg-emerald-500/20 text-emerald-600 border-emerald-500/40">Todas as recompensas desbloqueadas 🎉</Badge>
            )}
            {dash.stats.badges.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-4">
                {dash.stats.badges.map((b) => {
                  const meta = BADGE_META[b];
                  if (!meta) return null;
                  const Icon = meta.icon;
                  return (
                    <div key={b} className={`inline-flex items-center gap-1 px-2 py-1 rounded-full bg-gradient-to-r ${meta.color} text-white text-xs font-semibold shadow`}>
                      <Icon className="w-3 h-3" /> {meta.label}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* LINK + COMPARTILHAR */}
        <section>
          <h2 className="font-display text-2xl font-bold mb-4 flex items-center gap-2">
            <Link2 className="w-6 h-6 text-primary" /> Seu link de convite
          </h2>
          <Card className="p-5 bg-gradient-to-br from-primary/5 via-card to-fuchsia-500/5 border-primary/20">
            <div className="grid md:grid-cols-[1fr_auto] gap-5 items-start">
              <div className="space-y-3">
                <div className="flex flex-col md:flex-row gap-2">
                  <div className="flex-1 flex items-center gap-3 px-4 py-3 rounded-xl bg-background/70 border border-border font-mono text-sm overflow-hidden">
                    <Sparkles className="w-4 h-4 text-primary flex-shrink-0" />
                    <span className="truncate">{link}</span>
                  </div>
                  <Button onClick={copyLink} className="bg-gradient-cta shadow-glow">
                    {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                    {copied ? "Copiado" : "Copiar"}
                  </Button>
                  <Button variant="outline" onClick={nativeShare}>
                    <Share2 className="w-4 h-4 mr-2" /> Compartilhar
                  </Button>
                </div>

                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/40 text-xs">
                  <span className="text-muted-foreground">Código:</span>
                  <code className="font-bold text-primary tracking-widest">{dash.code}</code>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  <ShareBtn label="WhatsApp" icon={MessageCircle} color="bg-emerald-500 hover:bg-emerald-600"
                    href={`https://wa.me/?text=${encodeURIComponent(message)}`} />
                  <ShareBtn label="Telegram" icon={Share2} color="bg-cyan-500 hover:bg-cyan-600"
                    href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(message)}`} />
                  <ShareBtn label="Instagram" icon={Share2} color="bg-pink-500 hover:bg-pink-600"
                    href="https://www.instagram.com/" onClick={() => { navigator.clipboard.writeText(message); toast.success("Mensagem copiada — cola no story/DM"); }} />
                  <ShareBtn label="E-mail" icon={Mail} color="bg-fuchsia-500 hover:bg-fuchsia-600"
                    href={`mailto:${encodeURIComponent(emailInput || "")}?subject=Norta Academy&body=${encodeURIComponent(message)}`} />
                </div>

                <form onSubmit={(e) => { e.preventDefault(); if (!emailInput.includes("@")) return toast.error("E-mail inválido"); window.location.href = `mailto:${emailInput}?subject=Norta Academy&body=${encodeURIComponent(message)}`; setEmailInput(""); }} className="flex gap-2">
                  <Input type="email" placeholder="amigo@email.com" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} />
                  <Button type="submit" variant="secondary"><Mail className="w-4 h-4 mr-2" /> Enviar</Button>
                </form>
              </div>

              <div className="flex flex-col items-center gap-2 p-3 rounded-xl bg-white border border-border">
                {qrUrl && <img src={qrUrl} alt="QR Code do convite" className="w-32 h-32 md:w-40 md:h-40" />}
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <QrCode className="w-3 h-3" /> Escaneie para abrir
                </div>
              </div>
            </div>

            {/* AI suggestions */}
            <div className="mt-5 p-4 rounded-xl bg-gradient-to-br from-fuchsia-500/10 to-cyan-500/10 border border-primary/20">
              <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-fuchsia-500 to-purple-600 flex items-center justify-center">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">Lume IA</p>
                    <p className="text-xs text-muted-foreground">Mensagens personalizadas pra você não precisar pensar</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => aiMut.mutate()} disabled={aiMut.isPending}>
                  {aiMut.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                  {aiMsgs ? "Gerar novas" : "Gerar mensagens"}
                </Button>
              </div>
              {aiMsgs && (
                <div className="grid md:grid-cols-3 gap-2">
                  {aiMsgs.map((m, i) => {
                    const text = m.text.replace(/\{\{LINK\}\}/g, link);
                    return (
                      <button key={i} onClick={() => { navigator.clipboard.writeText(text); toast.success(`Mensagem ${m.channel} copiada`); }}
                        className="text-left p-3 rounded-lg bg-card border border-border hover:border-primary/40 transition-colors group">
                        <div className="flex items-center justify-between mb-1">
                          <Badge variant="outline" className="text-[10px] capitalize">{m.channel}</Badge>
                          <Copy className="w-3 h-3 text-muted-foreground group-hover:text-primary" />
                        </div>
                        <p className="text-xs leading-relaxed">{text}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>
        </section>

        <Tabs defaultValue="rewards" className="w-full">
          <TabsList className="grid w-full md:w-auto grid-cols-4 md:inline-grid">
            <TabsTrigger value="rewards"><Gift className="w-4 h-4 mr-2" />Recompensas</TabsTrigger>
            <TabsTrigger value="ranking"><Trophy className="w-4 h-4 mr-2" />Ranking</TabsTrigger>
            <TabsTrigger value="history"><Users className="w-4 h-4 mr-2" />Histórico</TabsTrigger>
            <TabsTrigger value="how"><Sparkles className="w-4 h-4 mr-2" />Como funciona</TabsTrigger>
          </TabsList>

          <TabsContent value="rewards" className="mt-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {dash.tiers.map((t) => {
                const meta = TIER_META[t.req] ?? { icon: Gift, color: "from-primary to-fuchsia-500" };
                const Icon = meta.icon;
                return (
                  <Card key={t.req} className={`p-5 relative overflow-hidden transition-all ${t.unlocked ? "border-primary/40 shadow-glow" : ""}`}>
                    <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${meta.color} opacity-20 blur-2xl`} />
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${meta.color} flex items-center justify-center mb-3 shadow-lg`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">{t.req} {t.req === 1 ? "amigo" : "amigos"}</p>
                    <p className="font-display font-bold text-lg mt-1">{t.reward}</p>
                    <div className="mt-3">
                      <Progress value={Math.min(100, (dash.stats.total_converted / t.req) * 100)} className="h-1.5" />
                      <div className="flex items-center justify-between mt-2 text-xs">
                        <span className="text-muted-foreground">{Math.min(dash.stats.total_converted, t.req)}/{t.req}</span>
                        {t.unlocked ? (
                          <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30">
                            <Check className="w-3 h-3 mr-1" /> Desbloqueado
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">Faltam {t.req - dash.stats.total_converted}</span>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="ranking" className="mt-6">
            <div className="flex gap-2 mb-4">
              <Button size="sm" variant={scope === "weekly" ? "default" : "outline"} onClick={() => setScope("weekly")}>Semana</Button>
              <Button size="sm" variant={scope === "all_time" ? "default" : "outline"} onClick={() => setScope("all_time")}>Geral</Button>
            </div>
            <Card className="p-2 md:p-4 overflow-hidden">
              {rankQ.isLoading ? (
                <div className="space-y-2 p-2">{[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-14 w-full" />)}</div>
              ) : rank.length === 0 ? (
                <div className="text-center p-10 text-muted-foreground">
                  <Trophy className="w-10 h-10 mx-auto mb-3 opacity-40" />
                  Nenhum indicador ainda. Seja o primeiro!
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {rank.map((u, i) => (
                    <div key={u.user_id} className="flex items-center justify-between gap-3 px-3 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                          i === 0 ? "bg-gradient-to-br from-yellow-400 to-amber-600 text-white" :
                          i === 1 ? "bg-gradient-to-br from-slate-300 to-slate-500 text-white" :
                          i === 2 ? "bg-gradient-to-br from-amber-700 to-amber-900 text-white" :
                          "bg-muted text-muted-foreground"}`}>
                          {i < 3 ? <Medal className="w-4 h-4" /> : i + 1}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{u.display_name}</p>
                          <div className="flex gap-1 mt-0.5">
                            {u.badges.slice(0, 3).map(b => {
                              const meta = BADGE_META[b]; if (!meta) return null;
                              return <span key={b} className={`text-[9px] px-1.5 py-0.5 rounded bg-gradient-to-r ${meta.color} text-white font-semibold`}>{meta.label}</span>;
                            })}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold flex items-center gap-1 justify-end">
                          <Users className="w-4 h-4 text-muted-foreground" />
                          {scope === "weekly" ? u.weekly_converted : u.total_converted}
                        </div>
                        <div className="text-[10px] text-muted-foreground">{u.total_xp} XP</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="history" className="mt-6">
            <Card className="overflow-hidden">
              {dash.recent.length === 0 ? (
                <div className="text-center p-10 text-muted-foreground">
                  <Users className="w-10 h-10 mx-auto mb-3 opacity-40" />
                  Nenhuma indicação ainda. Compartilhe seu link!
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {dash.recent.map(r => (
                    <div key={r.id} className="flex items-center justify-between p-4 gap-3">
                      <div>
                        <p className="font-semibold text-sm">{r.invited_name ?? "Convidado anônimo"}</p>
                        <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString("pt-BR")}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        {r.xp_awarded > 0 && (
                          <span className="text-xs font-mono text-fuchsia-500 font-bold">+{r.xp_awarded} XP</span>
                        )}
                        <Badge variant="outline" className={
                          r.status === "convertido" ? "border-emerald-500/40 text-emerald-600" :
                          r.status === "pendente" ? "border-amber-500/40 text-amber-600" :
                          "border-red-500/40 text-red-600"
                        }>
                          {r.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="how" className="mt-6">
            <div className="grid md:grid-cols-3 gap-4">
              {[
                { icon: Share2, title: "1. Compartilhe", desc: "Envie seu link único por WhatsApp, redes sociais ou QR Code." },
                { icon: Users, title: "2. Eles se cadastram", desc: "Cada amigo que criar conta pelo seu link conta como indicação." },
                { icon: Gift, title: "3. Você ganha", desc: "Receba XP, moedas, badges, avatares e desbloqueie meses de Premium grátis." },
              ].map((s, i) => {
                const Icon = s.icon;
                return (
                  <Card key={i} className="p-6 text-center">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-primary to-fuchsia-500 flex items-center justify-center mb-3 shadow-glow">
                      <Icon className="w-7 h-7 text-white" />
                    </div>
                    <h3 className="font-display font-bold text-lg">{s.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1">{s.desc}</p>
                  </Card>
                );
              })}
            </div>
            <Card className="p-5 mt-4 bg-muted/40 border-dashed">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-muted-foreground">
                  <p className="font-semibold text-foreground mb-1">Sistema anti-fraude ativo</p>
                  Validação por IP, dispositivo e limite diário. Contas suspeitas não geram recompensa.
                </div>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function Stat({ icon: Icon, value, label, tint }: { icon: typeof Coins; value: string | number; label: string; tint: string }) {
  return (
    <div className="p-3 rounded-xl bg-muted/40 text-center">
      <Icon className={`w-4 h-4 mx-auto mb-1 ${tint}`} />
      <p className="font-display font-bold text-lg leading-tight">{value}</p>
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
    </div>
  );
}

function Pill({ icon: Icon, tint, children }: { icon: typeof Coins; tint: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-card/80 border border-border text-sm">
      <Icon className={`w-4 h-4 ${tint}`} /> {children}
    </div>
  );
}

function ShareBtn({ label, icon: Icon, color, href, onClick }: { label: string; icon: typeof Coins; color: string; href: string; onClick?: () => void }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick}
      className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-white font-semibold text-sm shadow-md transition-transform hover:-translate-y-0.5 ${color}`}>
      <Icon className="w-4 h-4" /> {label}
    </a>
  );
}
