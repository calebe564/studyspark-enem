import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck, Lock, Check, Star, Users, Clock, Flame,
  CreditCard, QrCode, Zap, Crown, Sparkles, ArrowRight,
  AlertCircle, BadgePercent, Award, TrendingUp, Gift,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

export const Route = createFileRoute("/checkout")({
  component: CheckoutPage,
  head: () => ({
    meta: [
      { title: "Checkout Seguro | Bom Estudo Premium" },
      { name: "description", content: "Garanta sua vaga premium com pagamento 100% seguro via Pix, cartão ou parcelado." },
    ],
  }),
});

type Method = "pix" | "card";

const PRICE_FULL = 597;
const PRICE_NOW = 297;
const ORDER_BUMP_PRICE = 47;
const PIX_DISCOUNT = 0.05;

function CheckoutPage() {
  const navigate = useNavigate();

  const [method, setMethod] = useState<Method>("pix");
  const [installments, setInstallments] = useState(12);
  const [bump, setBump] = useState(true);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [cpf, setCpf] = useState("");
  const [phone, setPhone] = useState("");
  const [card, setCard] = useState({ number: "", name: "", exp: "", cvv: "" });
  const [processing, setProcessing] = useState(false);
  const [stockLeft] = useState(() => Math.floor(Math.random() * 8) + 12);
  const [viewers] = useState(() => Math.floor(Math.random() * 40) + 80);

  // Countdown timer
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  useEffect(() => {
    const t = setInterval(() => setSecondsLeft(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  // Recover abandoned: persist email/method
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("bomestudo:checkout") || "{}");
      if (saved.email) setEmail(saved.email);
      if (saved.name) setName(saved.name);
      if (saved.method) setMethod(saved.method);
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem("bomestudo:checkout", JSON.stringify({ email, name, method })); } catch {}
  }, [email, name, method]);

  const subtotal = PRICE_NOW + (bump ? ORDER_BUMP_PRICE : 0);
  const total = useMemo(() => {
    if (method === "pix") return +(subtotal * (1 - PIX_DISCOUNT)).toFixed(2);
    return subtotal;
  }, [method, subtotal]);
  const installmentValue = +(total / installments).toFixed(2);

  const fmt = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !name || !cpf) {
      toast.error("Preencha seus dados para continuar");
      return;
    }
    if (method === "card" && (!card.number || !card.cvv || !card.exp)) {
      toast.error("Complete os dados do cartão");
      return;
    }
    setProcessing(true);
    setTimeout(() => {
      toast.success("Pagamento processado!", { description: "Bem-vindo ao Bom Estudo Premium 🎉" });
      try { localStorage.removeItem("bomestudo:checkout"); } catch {}
      setTimeout(() => navigate({ to: "/dashboard" }), 1500);
    }, 1800);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      {/* Top trust bar */}
      <div className="bg-emerald-500/10 border-b border-emerald-500/20 text-center py-2 text-xs font-medium flex items-center justify-center gap-2">
        <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>Conexão segura · Criptografia SSL 256 bits · Seus dados protegidos</span>
      </div>

      {/* Urgency timer */}
      <div className="bg-gradient-to-r from-red-500 via-orange-500 to-amber-500 text-white">
        <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-center gap-3 text-sm font-semibold">
          <Flame className="w-4 h-4 animate-pulse" />
          <span className="hidden sm:inline">Oferta especial expira em</span>
          <span className="sm:hidden">Expira em</span>
          <span className="font-mono bg-white/20 px-2 py-0.5 rounded tabular-nums">{mm}:{ss}</span>
          <span className="hidden md:inline">· Apenas {stockLeft} vagas restantes hoje</span>
        </div>
      </div>

      <header className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex items-center justify-between">
        <Link to="/" className="font-display font-bold flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-cta flex items-center justify-center text-white text-xs font-bold">BE</div>
          Bom Estudo
        </Link>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Lock className="w-3.5 h-3.5" /> Checkout seguro
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
        {/* Social proof viewers */}
        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mb-6">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span><strong className="text-foreground">{viewers}</strong> pessoas vendo este checkout agora</span>
        </div>

        <div className="grid lg:grid-cols-[1fr_400px] gap-6">
          {/* LEFT — form */}
          <form onSubmit={submit} className="space-y-6 order-2 lg:order-1">
            {/* Step 1 — contact */}
            <Card className="p-6 border-border/60">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground font-bold text-sm flex items-center justify-center">1</div>
                <h2 className="font-display font-bold">Seus dados</h2>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <Label htmlFor="email" className="text-xs">E-mail</Label>
                  <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="name" className="text-xs">Nome completo</Label>
                  <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="cpf" className="text-xs">CPF</Label>
                  <Input id="cpf" required value={cpf} onChange={(e) => setCpf(e.target.value)} placeholder="000.000.000-00" className="mt-1" />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="phone" className="text-xs">Celular (WhatsApp)</Label>
                  <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" className="mt-1" />
                </div>
              </div>
            </Card>

            {/* Step 2 — payment method */}
            <Card className="p-6 border-border/60">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground font-bold text-sm flex items-center justify-center">2</div>
                <h2 className="font-display font-bold">Forma de pagamento</h2>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                <button
                  type="button"
                  onClick={() => setMethod("pix")}
                  className={`relative p-4 rounded-xl border-2 transition-all text-left ${
                    method === "pix" ? "border-primary bg-primary/5 shadow-md" : "border-border hover:border-primary/50"
                  }`}
                >
                  <Badge className="absolute -top-2 right-3 bg-emerald-500 text-white text-[10px]">5% OFF</Badge>
                  <QrCode className="w-6 h-6 mb-2 text-primary" />
                  <div className="font-semibold text-sm">Pix</div>
                  <div className="text-xs text-muted-foreground">Aprovação imediata</div>
                </button>
                <button
                  type="button"
                  onClick={() => setMethod("card")}
                  className={`p-4 rounded-xl border-2 transition-all text-left ${
                    method === "card" ? "border-primary bg-primary/5 shadow-md" : "border-border hover:border-primary/50"
                  }`}
                >
                  <CreditCard className="w-6 h-6 mb-2 text-primary" />
                  <div className="font-semibold text-sm">Cartão</div>
                  <div className="text-xs text-muted-foreground">Em até 12x</div>
                </button>
              </div>

              {method === "pix" && (
                <div className="rounded-xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 p-4 flex gap-3">
                  <Zap className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <strong>Aprovação em segundos.</strong> Após confirmar, você recebe o QR code para pagar.
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold"> Economize {fmt(subtotal * PIX_DISCOUNT)} pagando à vista.</span>
                  </div>
                </div>
              )}

              {method === "card" && (
                <div className="space-y-3 animate-fade-in">
                  <div>
                    <Label className="text-xs">Número do cartão</Label>
                    <Input value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} placeholder="0000 0000 0000 0000" className="mt-1 font-mono" maxLength={19} />
                  </div>
                  <div>
                    <Label className="text-xs">Nome impresso no cartão</Label>
                    <Input value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} placeholder="Como está no cartão" className="mt-1" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Validade</Label>
                      <Input value={card.exp} onChange={(e) => setCard({ ...card, exp: e.target.value })} placeholder="MM/AA" className="mt-1 font-mono" maxLength={5} />
                    </div>
                    <div>
                      <Label className="text-xs">CVV</Label>
                      <Input value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value })} placeholder="123" className="mt-1 font-mono" maxLength={4} />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs">Parcelamento</Label>
                    <select
                      value={installments}
                      onChange={(e) => setInstallments(+e.target.value)}
                      className="mt-1 w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                    >
                      {[1, 2, 3, 6, 10, 12].map(n => (
                        <option key={n} value={n}>
                          {n}x de {fmt(total / n)} {n === 1 ? "à vista" : "sem juros"}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </Card>

            {/* Order bump */}
            <Card
              onClick={() => setBump(!bump)}
              className={`p-5 cursor-pointer transition-all border-2 ${
                bump ? "border-amber-500 bg-amber-500/5 shadow-lg" : "border-dashed border-border"
              }`}
            >
              <div className="flex items-start gap-3">
                <Checkbox checked={bump} onCheckedChange={() => setBump(!bump)} className="mt-1" />
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Gift className="w-4 h-4 text-amber-500" />
                    <span className="font-display font-bold text-sm">SIM! Quero o Pacote Redação Nota 1000</span>
                    <Badge className="bg-amber-500 text-white text-[10px]">+{fmt(ORDER_BUMP_PRICE)}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    50 modelos de redação nota 1000 corrigidas + 20 repertórios prontos. <span className="line-through">{fmt(197)}</span>{" "}
                    <span className="font-semibold text-amber-600 dark:text-amber-400">só hoje por {fmt(ORDER_BUMP_PRICE)}</span>.
                  </p>
                </div>
              </div>
            </Card>

            {/* Trust badges */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-muted/30 border border-border/40">
                <ShieldCheck className="w-6 h-6 mx-auto text-emerald-500 mb-1" />
                <div className="text-[10px] font-semibold">Compra protegida</div>
              </div>
              <div className="p-3 rounded-lg bg-muted/30 border border-border/40">
                <Lock className="w-6 h-6 mx-auto text-blue-500 mb-1" />
                <div className="text-[10px] font-semibold">SSL 256 bits</div>
              </div>
              <div className="p-3 rounded-lg bg-muted/30 border border-border/40">
                <Award className="w-6 h-6 mx-auto text-amber-500 mb-1" />
                <div className="text-[10px] font-semibold">Garantia 7 dias</div>
              </div>
            </div>

            <Button
              type="submit"
              disabled={processing}
              size="lg"
              className="w-full h-14 text-base bg-gradient-to-r from-emerald-500 to-teal-500 hover:opacity-90 shadow-glow font-bold"
            >
              {processing ? (
                <>Processando...</>
              ) : (
                <>
                  <Lock className="w-4 h-4 mr-2" />
                  {method === "pix" ? "Gerar Pix e finalizar" : "Finalizar compra com segurança"}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>

            <p className="text-[11px] text-center text-muted-foreground">
              Ao continuar, você concorda com os <Link to="/" className="underline">Termos</Link> e <Link to="/" className="underline">Política de Privacidade</Link>.
              Pagamento processado por gateway certificado PCI-DSS.
            </p>
          </form>

          {/* RIGHT — summary + social proof */}
          <aside className="space-y-4 order-1 lg:order-2 lg:sticky lg:top-6 lg:self-start">
            <Card className="overflow-hidden border-border/60 shadow-xl">
              <div className="bg-gradient-to-br from-primary via-fuchsia-500 to-amber-500 p-5 text-white relative">
                <div className="absolute top-3 right-3">
                  <Badge className="bg-white/20 text-white border-white/30 backdrop-blur">
                    <Crown className="w-3 h-3 mr-1" /> PREMIUM
                  </Badge>
                </div>
                <div className="text-xs uppercase tracking-wider opacity-90">Plano anual</div>
                <h3 className="font-display font-bold text-2xl mt-1">Bom Estudo Elite</h3>
                <p className="text-sm opacity-90 mt-1">Acesso completo até a aprovação</p>
              </div>

              <div className="p-5 space-y-4">
                <ul className="space-y-2 text-sm">
                  {[
                    "Aulas + simulados ilimitados",
                    "Correção de redação por IA",
                    "IA tutora 24h",
                    "Plano de estudos personalizado",
                    "Suporte prioritário",
                  ].map(f => (
                    <li key={f} className="flex gap-2"><Check className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" /> {f}</li>
                  ))}
                </ul>

                <div className="border-t border-border/60 pt-4 space-y-2 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Plano Elite (12 meses)</span>
                    <span className="line-through">{fmt(PRICE_FULL)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-semibold">{fmt(PRICE_NOW)}</span>
                  </div>
                  {bump && (
                    <div className="flex justify-between text-amber-600 dark:text-amber-400">
                      <span className="flex items-center gap-1"><Gift className="w-3 h-3" /> Pacote Redação</span>
                      <span className="font-semibold">{fmt(ORDER_BUMP_PRICE)}</span>
                    </div>
                  )}
                  {method === "pix" && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span className="flex items-center gap-1"><BadgePercent className="w-3 h-3" /> Desconto Pix (5%)</span>
                      <span className="font-semibold">−{fmt(subtotal * PIX_DISCOUNT)}</span>
                    </div>
                  )}
                </div>

                <div className="border-t border-border/60 pt-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold">Total</span>
                    <div className="text-right">
                      <div className="font-display font-bold text-3xl text-gradient">{fmt(total)}</div>
                      {method === "card" && installments > 1 && (
                        <div className="text-xs text-muted-foreground">ou {installments}x de {fmt(installmentValue)} sem juros</div>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 rounded-lg px-3 py-2">
                    <TrendingUp className="w-3.5 h-3.5" />
                    Você economiza <strong>{fmt(PRICE_FULL - PRICE_NOW)}</strong> ({Math.round((1 - PRICE_NOW / PRICE_FULL) * 100)}% OFF)
                  </div>
                </div>
              </div>
            </Card>

            {/* Scarcity */}
            <Card className="p-4 border-orange-500/30 bg-orange-500/5">
              <div className="flex items-center gap-2 text-sm">
                <AlertCircle className="w-4 h-4 text-orange-500 flex-shrink-0" />
                <span><strong>Apenas {stockLeft} vagas</strong> restantes nesta condição</span>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-orange-500/20 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-orange-500 to-red-500" style={{ width: `${Math.max(15, (stockLeft / 30) * 100)}%` }} />
              </div>
            </Card>

            {/* Social proof */}
            <Card className="p-4 border-border/60">
              <div className="flex items-center gap-1 mb-2">
                {[...Array(5)].map((_, i) => <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />)}
                <span className="text-sm font-bold ml-1">4.9</span>
                <span className="text-xs text-muted-foreground">· 12.847 alunos</span>
              </div>
              <p className="text-xs italic text-muted-foreground">
                "Passei em medicina na UFMG. A correção de redação por IA foi o que mais me ajudou."
              </p>
              <div className="flex items-center gap-2 mt-2">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-fuchsia-500 flex items-center justify-center text-white text-[10px] font-bold">JS</div>
                <span className="text-xs font-medium">Júlia S. · aprovada 2025</span>
              </div>
            </Card>

            {/* Guarantee */}
            <Card className="p-4 border-emerald-500/30 bg-gradient-to-br from-emerald-500/5 to-teal-500/5">
              <div className="flex gap-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <div className="font-display font-bold text-sm">Garantia incondicional de 7 dias</div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Se não amar, devolvemos 100% do seu dinheiro. Sem perguntas.
                  </p>
                </div>
              </div>
            </Card>

            {/* Live activity */}
            <div className="text-xs text-muted-foreground space-y-1.5">
              <LiveItem name="Carlos M." city="São Paulo" minutes={2} />
              <LiveItem name="Beatriz L." city="Rio de Janeiro" minutes={5} />
              <LiveItem name="Pedro S." city="Belo Horizonte" minutes={8} />
            </div>

            <div className="flex items-center justify-center gap-3 pt-2 opacity-70">
              <Sparkles className="w-3 h-3" />
              <span className="text-[10px] uppercase tracking-wider">Aceitamos</span>
              <span className="text-[10px] font-semibold">Visa · Master · Elo · Hiper · Pix</span>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

function LiveItem({ name, city, minutes }: { name: string; city: string; minutes: number }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/30 border border-border/40">
      <Users className="w-3.5 h-3.5 text-emerald-500" />
      <span><strong className="text-foreground">{name}</strong> de {city} acabou de comprar</span>
      <Clock className="w-3 h-3 ml-auto" />
      <span>{minutes}min</span>
    </div>
  );
}
