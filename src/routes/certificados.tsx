import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import {
  Award, Sparkles, Trophy, Crown, Medal, Share2, Download, Lock,
  CheckCircle2, Star, Flame, Target, Twitter, Linkedin, Facebook, Link as LinkIcon
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/certificados")({
  head: () => ({
    meta: [
      { title: "Certificados & Reconhecimento | Norta Academy" },
      { name: "description", content: "Conquiste certificados elegantes por metas e simulados, badges especiais e compartilhe suas vitórias." },
      { property: "og:title", content: "Certificados & Reconhecimento" },
      { property: "og:description", content: "Mostre suas conquistas com certificados premium." },
    ],
  }),
  component: CertificadosPage,
});

const STORAGE = "bomestudo:certs:v1";

type Tier = "bronze" | "prata" | "ouro" | "platina" | "diamante";
type CertType = "meta" | "simulado" | "redacao" | "streak" | "honra";

interface Cert {
  id: string;
  title: string;
  subtitle: string;
  type: CertType;
  tier: Tier;
  date: string;
  score?: string;
  unlocked: boolean;
  requirement?: string;
}

const TIER_STYLES: Record<Tier, { ring: string; bg: string; chip: string; label: string }> = {
  bronze: {
    ring: "from-amber-700 via-amber-500 to-amber-700",
    bg: "from-amber-950/40 via-background to-amber-900/20",
    chip: "bg-amber-700/15 text-amber-300 border-amber-600/40",
    label: "Bronze",
  },
  prata: {
    ring: "from-slate-300 via-slate-100 to-slate-400",
    bg: "from-slate-700/30 via-background to-slate-500/10",
    chip: "bg-slate-400/15 text-slate-200 border-slate-300/40",
    label: "Prata",
  },
  ouro: {
    ring: "from-yellow-500 via-amber-300 to-yellow-600",
    bg: "from-yellow-900/30 via-background to-amber-700/15",
    chip: "bg-yellow-500/15 text-yellow-300 border-yellow-400/40",
    label: "Ouro",
  },
  platina: {
    ring: "from-cyan-300 via-sky-100 to-fuchsia-300",
    bg: "from-sky-900/30 via-background to-fuchsia-900/20",
    chip: "bg-cyan-400/15 text-cyan-200 border-cyan-300/40",
    label: "Platina",
  },
  diamante: {
    ring: "from-fuchsia-400 via-violet-300 to-cyan-300",
    bg: "from-fuchsia-950/40 via-background to-cyan-900/20",
    chip: "bg-fuchsia-500/15 text-fuchsia-200 border-fuchsia-400/40",
    label: "Diamante",
  },
};

const TYPE_META: Record<CertType, { icon: typeof Award; label: string }> = {
  meta: { icon: Target, label: "Meta cumprida" },
  simulado: { icon: Trophy, label: "Simulado" },
  redacao: { icon: Star, label: "Redação" },
  streak: { icon: Flame, label: "Streak" },
  honra: { icon: Crown, label: "Honra ao mérito" },
};

const SEED: Cert[] = [
  { id: "c1", title: "Meta Mensal de Outubro", subtitle: "1.500 questões resolvidas no mês", type: "meta", tier: "ouro", date: "31 out 2025", unlocked: true },
  { id: "c2", title: "Simulado Nacional ENEM #07", subtitle: "Top 3% nacional", type: "simulado", tier: "platina", date: "12 out 2025", score: "847 pts", unlocked: true },
  { id: "c3", title: "Redação Nota 1000", subtitle: "Tema: Mobilidade urbana sustentável", type: "redacao", tier: "diamante", date: "05 out 2025", score: "1000/1000", unlocked: true },
  { id: "c4", title: "Streak de 30 Dias", subtitle: "Constância imbatível", type: "streak", tier: "prata", date: "28 set 2025", unlocked: true },
  { id: "c5", title: "Maratonista 100h", subtitle: "100 horas de estudo registradas", type: "honra", tier: "ouro", date: "20 set 2025", unlocked: true },
  { id: "c6", title: "Streak de 100 Dias", subtitle: "Disciplina absoluta", type: "streak", tier: "diamante", date: "—", unlocked: false, requirement: "Mantenha 100 dias seguidos" },
  { id: "c7", title: "Top 1% Nacional", subtitle: "Simulado completo acima de 900 pts", type: "simulado", tier: "diamante", date: "—", unlocked: false, requirement: "Tire 900+ em um simulado oficial" },
  { id: "c8", title: "Mestre da Redação", subtitle: "10 redações nota 900+", type: "redacao", tier: "platina", date: "—", unlocked: false, requirement: "Acumule 10 redações 900+" },
];

const SPECIAL_BADGES = [
  { id: "b1", name: "Fundador", desc: "Entrou nos primeiros 1.000", icon: Crown, color: "from-amber-400 to-yellow-500", earned: true },
  { id: "b2", name: "Madrugador", desc: "Estudou antes das 6h por 7 dias", icon: Sparkles, color: "from-fuchsia-500 to-purple-600", earned: true },
  { id: "b3", name: "Maratonista", desc: "8h em um único dia", icon: Flame, color: "from-rose-500 to-orange-500", earned: true },
  { id: "b4", name: "Imortal", desc: "Streak de 365 dias", icon: Medal, color: "from-cyan-300 to-fuchsia-400", earned: false },
  { id: "b5", name: "Lendário", desc: "Top 10 nacional", icon: Trophy, color: "from-yellow-400 via-amber-300 to-yellow-500", earned: false },
  { id: "b6", name: "Mente Aberta", desc: "Redação de tema livre publicada", icon: Star, color: "from-emerald-400 to-teal-500", earned: true },
];

function CertificadosPage() {
  const [certs, setCerts] = useState<Cert[]>(SEED);
  const [filter, setFilter] = useState<"todos" | "desbloqueados" | "bloqueados">("todos");
  const [active, setActive] = useState<Cert | null>(null);
  const studentName = useMemo(() => {
    try {
      const raw = localStorage.getItem("bomestudo:profile:v1");
      if (raw) {
        const p = JSON.parse(raw);
        return p?.name || "Aluno Norta Academy";
      }
    } catch {}
    return "Aluno Norta Academy";
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) setCerts(JSON.parse(raw));
    } catch {}
  }, []);
  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify(certs));
  }, [certs]);

  const stats = useMemo(() => {
    const u = certs.filter((c) => c.unlocked).length;
    return { total: certs.length, unlocked: u, locked: certs.length - u };
  }, [certs]);

  const visible =
    filter === "todos" ? certs :
    filter === "desbloqueados" ? certs.filter((c) => c.unlocked) :
    certs.filter((c) => !c.unlocked);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 via-fuchsia-500/5 to-background" />
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 30%, rgba(251,191,36,0.35), transparent 40%), radial-gradient(circle at 82% 65%, rgba(217,70,239,0.3), transparent 45%)",
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="flex items-center gap-2 mb-4">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/30">
              <Award className="w-3 h-3" /> Reconhecimento
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-400/30">
              Premium
            </span>
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight">
            Seus <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400">Certificados</span> de Conquista
          </h1>
          <p className="mt-3 text-muted-foreground max-w-2xl">
            Cada certificado representa horas de dedicação. Colecione, exiba no LinkedIn e mostre ao mundo o estudante que você se tornou.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-3 max-w-xl">
            <Stat label="Conquistados" value={stats.unlocked} icon={CheckCircle2} accent="from-emerald-400 to-teal-400" />
            <Stat label="Bloqueados" value={stats.locked} icon={Lock} accent="from-slate-400 to-slate-600" />
            <Stat label="Coleção total" value={stats.total} icon={Trophy} accent="from-amber-400 to-yellow-500" />
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
        {/* FILTERS */}
        <div className="flex items-center gap-2 flex-wrap">
          {(["todos", "desbloqueados", "bloqueados"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-xs font-medium px-4 py-2 rounded-full border transition capitalize ${
                filter === f
                  ? "bg-foreground text-background border-foreground"
                  : "border-border/60 hover:bg-muted/50 text-muted-foreground"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* CERT GRID */}
        <section>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visible.map((c) => (
              <CertCard key={c.id} cert={c} onOpen={() => c.unlocked && setActive(c)} />
            ))}
          </div>
        </section>

        {/* SPECIAL BADGES */}
        <section>
          <div className="flex items-end justify-between mb-5">
            <div>
              <div className="text-xs uppercase tracking-widest text-muted-foreground">Honraria especial</div>
              <h2 className="font-display text-3xl font-bold">Badges Exclusivas</h2>
            </div>
            <span className="text-xs text-muted-foreground">
              {SPECIAL_BADGES.filter((b) => b.earned).length}/{SPECIAL_BADGES.length} conquistadas
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {SPECIAL_BADGES.map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.id}
                  className={`group relative rounded-2xl border p-5 text-center transition ${
                    b.earned
                      ? "border-border/60 bg-card hover:-translate-y-1 hover:shadow-2xl"
                      : "border-border/40 bg-muted/20 opacity-60"
                  }`}
                >
                  <div className={`mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br ${b.color} flex items-center justify-center shadow-[0_0_30px_-8px_rgba(255,255,255,0.5)] mb-3 ${!b.earned && "grayscale"}`}>
                    {b.earned ? <Icon className="w-7 h-7 text-white" /> : <Lock className="w-6 h-6 text-white/70" />}
                  </div>
                  <div className="font-display font-bold text-sm">{b.name}</div>
                  <div className="text-[11px] text-muted-foreground mt-1 leading-snug">{b.desc}</div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* MODAL */}
      {active && (
        <CertModal cert={active} studentName={studentName} onClose={() => setActive(null)} />
      )}
    </div>
  );
}

function CertCard({ cert, onOpen }: { cert: Cert; onOpen: () => void }) {
  const tier = TIER_STYLES[cert.tier];
  const TypeIcon = TYPE_META[cert.type].icon;
  return (
    <button
      onClick={onOpen}
      disabled={!cert.unlocked}
      className={`group text-left relative rounded-3xl overflow-hidden border border-border/60 transition ${
        cert.unlocked ? "hover:-translate-y-1 hover:shadow-2xl cursor-pointer" : "opacity-60 cursor-not-allowed"
      }`}
    >
      {/* Animated gradient border */}
      <div className={`absolute inset-0 bg-gradient-to-br ${tier.ring} opacity-40`} />
      <div className="absolute inset-[2px] rounded-[calc(1.5rem-2px)] bg-card" />
      <div className={`relative p-6 bg-gradient-to-br ${tier.bg}`}>
        <div className="flex items-start justify-between">
          <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full border ${tier.chip}`}>
            <Award className="w-3 h-3" /> {tier.label}
          </span>
          {!cert.unlocked && <Lock className="w-4 h-4 text-muted-foreground" />}
        </div>

        <div className="mt-6 flex items-center justify-center">
          <div className={`relative w-20 h-20 rounded-full bg-gradient-to-br ${tier.ring} p-[2px] shadow-[0_0_40px_-10px_rgba(255,255,255,0.5)]`}>
            <div className="w-full h-full rounded-full bg-card flex items-center justify-center">
              <TypeIcon className="w-9 h-9 text-foreground" />
            </div>
          </div>
        </div>

        <div className="mt-5 text-center">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{TYPE_META[cert.type].label}</div>
          <h3 className="font-display text-lg font-bold mt-1 leading-tight">{cert.title}</h3>
          <p className="text-xs text-muted-foreground mt-1">{cert.subtitle}</p>
        </div>

        <div className="mt-5 pt-4 border-t border-border/40 flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{cert.unlocked ? cert.date : cert.requirement}</span>
          {cert.unlocked && cert.score && (
            <span className="font-bold tabular-nums">{cert.score}</span>
          )}
        </div>
      </div>
    </button>
  );
}

function CertModal({
  cert, studentName, onClose,
}: { cert: Cert; studentName: string; onClose: () => void }) {
  const tier = TIER_STYLES[cert.tier];
  const TypeIcon = TYPE_META[cert.type].icon;
  const ref = useRef<HTMLDivElement>(null);

  const downloadPNG = async () => {
    if (!ref.current) return;
    try {
      const node = ref.current;
      // Use foreignObject SVG trick to render HTML to image
      const w = node.offsetWidth;
      const h = node.offsetHeight;
      const cloned = node.cloneNode(true) as HTMLElement;
      cloned.style.transform = "none";
      const xhtml = new XMLSerializer().serializeToString(cloned);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml">${xhtml}</div></foreignObject></svg>`;
      const blob = new Blob([svg], { type: "image/svg+xml" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `certificado-${cert.id}.svg`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success("Certificado baixado!");
    } catch {
      toast.error("Erro ao baixar certificado");
    }
  };

  const shareUrl = `https://nortaacademy.app/certificado/${cert.id}`;
  const text = `Acabei de conquistar "${cert.title}" no Norta Academy! 🎓`;

  const share = (target: "twitter" | "linkedin" | "facebook" | "copy") => {
    if (target === "copy") {
      navigator.clipboard.writeText(`${text} ${shareUrl}`);
      toast.success("Link copiado!");
      return;
    }
    const urls = {
      twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
    };
    window.open(urls[target], "_blank", "noopener,width=600,height=600");
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div className="w-full max-w-3xl my-8" onClick={(e) => e.stopPropagation()}>
        {/* Certificate */}
        <div
          ref={ref}
          className={`relative rounded-3xl overflow-hidden border-2 border-transparent`}
          style={{
            backgroundImage:
              `linear-gradient(hsl(var(--card)), hsl(var(--card))), linear-gradient(135deg, var(--tw-gradient-stops))`,
          }}
        >
          {/* Outer ring */}
          <div className={`absolute inset-0 bg-gradient-to-br ${tier.ring} opacity-90`} />
          <div className="absolute inset-[3px] rounded-[calc(1.5rem-3px)] bg-background" />

          {/* Decorative inner */}
          <div className={`relative bg-gradient-to-br ${tier.bg} p-8 sm:p-12`}>
            {/* Corner ornaments */}
            <div className={`absolute top-4 left-4 w-12 h-12 border-l-2 border-t-2 rounded-tl-xl`} style={{ borderColor: "currentColor", opacity: 0.3 }} />
            <div className={`absolute top-4 right-4 w-12 h-12 border-r-2 border-t-2 rounded-tr-xl`} style={{ borderColor: "currentColor", opacity: 0.3 }} />
            <div className={`absolute bottom-4 left-4 w-12 h-12 border-l-2 border-b-2 rounded-bl-xl`} style={{ borderColor: "currentColor", opacity: 0.3 }} />
            <div className={`absolute bottom-4 right-4 w-12 h-12 border-r-2 border-b-2 rounded-br-xl`} style={{ borderColor: "currentColor", opacity: 0.3 }} />

            <div className="text-center">
              <div className="text-[10px] uppercase tracking-[0.4em] text-muted-foreground">Norta Academy · Direção para a Aprovação</div>

              <div className="mt-6 mx-auto w-24 h-24 rounded-full p-[3px] bg-gradient-to-br shadow-[0_0_60px_-10px_rgba(255,255,255,0.6)]"
                style={{ backgroundImage: `linear-gradient(135deg, transparent, transparent)` }}>
                <div className={`w-full h-full rounded-full bg-gradient-to-br ${tier.ring} p-[2px]`}>
                  <div className="w-full h-full rounded-full bg-card flex items-center justify-center">
                    <TypeIcon className="w-12 h-12" />
                  </div>
                </div>
              </div>

              <div className="mt-6 text-xs uppercase tracking-[0.3em] text-muted-foreground">Certificado de</div>
              <h2 className={`mt-2 font-display text-3xl sm:text-5xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r ${tier.ring}`}>
                {cert.title}
              </h2>
              <p className="mt-3 text-sm text-muted-foreground">{cert.subtitle}</p>

              <div className="mt-8 mx-auto max-w-md">
                <div className="text-xs uppercase tracking-widest text-muted-foreground">Concedido a</div>
                <div className="mt-1 font-display text-2xl sm:text-3xl font-bold border-b border-border/60 pb-2">
                  {studentName}
                </div>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="text-muted-foreground uppercase tracking-widest">Nível</div>
                  <div className="font-bold mt-1">{tier.label}</div>
                </div>
                <div>
                  <div className="text-muted-foreground uppercase tracking-widest">Data</div>
                  <div className="font-bold mt-1">{cert.date}</div>
                </div>
                <div>
                  <div className="text-muted-foreground uppercase tracking-widest">{cert.score ? "Resultado" : "ID"}</div>
                  <div className="font-bold mt-1 tabular-nums">{cert.score || `#${cert.id.toUpperCase()}`}</div>
                </div>
              </div>

              <div className="mt-8 flex items-center justify-center gap-2 text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
                <span className="h-px w-12 bg-border" />
                Verificado · nortaacademy.app/v/{cert.id}
                <span className="h-px w-12 bg-border" />
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => share("twitter")}>
              <Twitter className="w-4 h-4 mr-1.5" /> Twitter
            </Button>
            <Button size="sm" variant="outline" onClick={() => share("linkedin")}>
              <Linkedin className="w-4 h-4 mr-1.5" /> LinkedIn
            </Button>
            <Button size="sm" variant="outline" onClick={() => share("facebook")}>
              <Facebook className="w-4 h-4 mr-1.5" /> Facebook
            </Button>
            <Button size="sm" variant="outline" onClick={() => share("copy")}>
              <LinkIcon className="w-4 h-4 mr-1.5" /> Copiar link
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={onClose}>Fechar</Button>
            <Button size="sm" onClick={downloadPNG} className="bg-gradient-to-r from-amber-500 to-yellow-500 text-black hover:opacity-90">
              <Download className="w-4 h-4 mr-1.5" /> Baixar
            </Button>
            <Button size="sm" onClick={() => share("copy")} className="bg-gradient-to-r from-fuchsia-600 to-purple-600">
              <Share2 className="w-4 h-4 mr-1.5" /> Compartilhar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, icon: Icon, accent }: { label: string; value: number; icon: typeof Award; accent: string }) {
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
