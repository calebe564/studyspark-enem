import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Target, Plus, Trash2, Trophy, Flame, CheckCircle2, Bell, BellOff,
  CalendarDays, CalendarRange, Calendar, BookOpen, Award, Sparkles, PartyPopper,
} from "lucide-react";

type GoalType = "daily" | "weekly" | "monthly" | "score" | "questions";
type Goal = {
  id: string;
  title: string;
  type: GoalType;
  target: number;
  current: number;
  unit: string;
  reminder: boolean;
  createdAt: number;
  completedAt?: number;
};

const STORAGE_KEY = "bomestudo:goals:v1";

const TYPE_META: Record<GoalType, { label: string; icon: any; color: string; tint: string }> = {
  daily:     { label: "Diária",   icon: CalendarDays,  color: "from-emerald-400 to-teal-500",   tint: "text-emerald-500" },
  weekly:    { label: "Semanal",  icon: CalendarRange, color: "from-cyan-400 to-blue-500",      tint: "text-cyan-500" },
  monthly:   { label: "Mensal",   icon: Calendar,      color: "from-fuchsia-400 to-purple-500", tint: "text-fuchsia-500" },
  score:     { label: "Nota",     icon: Award,         color: "from-amber-400 to-orange-500",   tint: "text-amber-500" },
  questions: { label: "Questões", icon: BookOpen,      color: "from-rose-400 to-pink-500",      tint: "text-rose-500" },
};

const DEFAULTS: Goal[] = [
  { id: "g1", title: "Resolver questões hoje",  type: "daily",     target: 30,  current: 18,  unit: "questões", reminder: true,  createdAt: Date.now() },
  { id: "g2", title: "Estudar nesta semana",    type: "weekly",    target: 15,  current: 9,   unit: "horas",    reminder: true,  createdAt: Date.now() },
  { id: "g3", title: "Simulados do mês",        type: "monthly",   target: 4,   current: 2,   unit: "simulados",reminder: false, createdAt: Date.now() },
  { id: "g4", title: "Nota alvo no ENEM",       type: "score",     target: 750, current: 612, unit: "pontos",   reminder: true,  createdAt: Date.now() },
  { id: "g5", title: "Banco de questões",       type: "questions", target: 1000,current: 437, unit: "questões", reminder: false, createdAt: Date.now() },
];

function load(): Goal[] {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULTS));
  return DEFAULTS;
}

export const Route = createFileRoute("/metas")({
  component: MetasPage,
  head: () => ({
    meta: [
      { title: "Metas - PROVAZ" },
      { name: "description", content: "Defina metas diárias, semanais, mensais e acompanhe sua evolução." },
    ],
  }),
});

function MetasPage() {
  const [goals, setGoals] = useState<Goal[]>(() => load());
  const [open, setOpen] = useState(false);
  const [celebrate, setCelebrate] = useState<Goal | null>(null);

  // form
  const [fTitle, setFTitle] = useState("");
  const [fType, setFType] = useState<GoalType>("daily");
  const [fTarget, setFTarget] = useState(10);
  const [fUnit, setFUnit] = useState("questões");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(goals));
  }, [goals]);

  const stats = useMemo(() => {
    const total = goals.length;
    const completed = goals.filter((g) => g.current >= g.target).length;
    const avg = total ? Math.round(goals.reduce((a, g) => a + Math.min(100, (g.current / g.target) * 100), 0) / total) : 0;
    let streak = 0;
    try {
      const raw = localStorage.getItem("bee-streak-v1");
      if (raw) streak = (JSON.parse(raw) as { count?: number }).count ?? 0;
    } catch {}
    return { total, completed, avg, streak };
  }, [goals]);

  function addGoal() {
    if (!fTitle.trim() || fTarget <= 0) {
      toast.error("Preencha um título e meta válida");
      return;
    }
    const g: Goal = {
      id: crypto.randomUUID(),
      title: fTitle.trim(),
      type: fType,
      target: fTarget,
      current: 0,
      unit: fUnit || "unidades",
      reminder: true,
      createdAt: Date.now(),
    };
    setGoals((s) => [g, ...s]);
    setOpen(false);
    setFTitle(""); setFTarget(10); setFUnit("questões"); setFType("daily");
    toast.success("Meta criada!");
  }

  function increment(id: string, amount = 1) {
    setGoals((s) =>
      s.map((g) => {
        if (g.id !== id) return g;
        const wasComplete = g.current >= g.target;
        const next = Math.min(g.target, g.current + amount);
        const nowComplete = next >= g.target;
        if (!wasComplete && nowComplete) {
          setTimeout(() => setCelebrate({ ...g, current: next, completedAt: Date.now() }), 50);
        }
        return { ...g, current: next, completedAt: nowComplete ? (g.completedAt ?? Date.now()) : g.completedAt };
      })
    );
  }

  function reset(id: string) {
    setGoals((s) => s.map((g) => (g.id === id ? { ...g, current: 0, completedAt: undefined } : g)));
  }

  function remove(id: string) {
    setGoals((s) => s.filter((g) => g.id !== id));
    toast("Meta removida");
  }

  function toggleReminder(id: string) {
    setGoals((s) => s.map((g) => (g.id === id ? { ...g, reminder: !g.reminder } : g)));
  }

  const filtered = (type?: GoalType) => (type ? goals.filter((g) => g.type === type) : goals);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_oklch(0.75_0.18_160/0.15),_transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_oklch(0.7_0.2_280/0.12),_transparent_60%)]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <Badge className="bg-gradient-to-r from-emerald-500 to-cyan-500 text-white border-0 mb-3">
                <Target className="w-3 h-3 mr-1" /> Sistema de Metas
              </Badge>
              <h1 className="font-display text-4xl md:text-5xl font-bold leading-tight">
                Suas metas, <span className="text-gradient">sua evolução.</span>
              </h1>
              <p className="text-muted-foreground mt-3 max-w-xl">
                Defina objetivos diários, semanais e mensais. Acompanhe seu progresso e celebre cada conquista.
              </p>
            </div>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="lg" className="bg-gradient-cta shadow-glow">
                  <Plus className="w-4 h-4 mr-2" /> Nova meta
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Criar nova meta</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Título</label>
                    <Input value={fTitle} onChange={(e) => setFTitle(e.target.value)} placeholder="Ex: Resolver questões de matemática" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-medium mb-1 block">Tipo</label>
                      <Select value={fType} onValueChange={(v) => setFType(v as GoalType)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.entries(TYPE_META).map(([k, v]) => (
                            <SelectItem key={k} value={k}>{v.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1 block">Meta (alvo)</label>
                      <Input type="number" min={1} value={fTarget} onChange={(e) => setFTarget(parseInt(e.target.value) || 0)} />
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Unidade</label>
                    <Input value={fUnit} onChange={(e) => setFUnit(e.target.value)} placeholder="questões, horas, pontos..." />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                  <Button onClick={addGoal} className="bg-gradient-cta">Criar meta</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-8">
            <StatCard icon={Target} value={stats.total} label="Metas ativas" tint="text-primary" />
            <StatCard icon={CheckCircle2} value={stats.completed} label="Concluídas" tint="text-emerald-500" />
            <StatCard icon={Sparkles} value={`${stats.avg}%`} label="Progresso médio" tint="text-fuchsia-500" />
            <StatCard icon={Flame} value={`${stats.streak} dias`} label="Sequência" tint="text-orange-500" />
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <Tabs defaultValue="all">
          <TabsList className="flex flex-wrap h-auto">
            <TabsTrigger value="all">Todas</TabsTrigger>
            <TabsTrigger value="daily"><CalendarDays className="w-4 h-4 mr-1.5" />Diária</TabsTrigger>
            <TabsTrigger value="weekly"><CalendarRange className="w-4 h-4 mr-1.5" />Semanal</TabsTrigger>
            <TabsTrigger value="monthly"><Calendar className="w-4 h-4 mr-1.5" />Mensal</TabsTrigger>
            <TabsTrigger value="score"><Award className="w-4 h-4 mr-1.5" />Nota</TabsTrigger>
            <TabsTrigger value="questions"><BookOpen className="w-4 h-4 mr-1.5" />Questões</TabsTrigger>
          </TabsList>

          {(["all", "daily", "weekly", "monthly", "score", "questions"] as const).map((tab) => (
            <TabsContent key={tab} value={tab} className="mt-6">
              <GoalGrid
                goals={tab === "all" ? goals : filtered(tab as GoalType)}
                onIncrement={increment}
                onReset={reset}
                onRemove={remove}
                onToggleReminder={toggleReminder}
                onCreate={() => setOpen(true)}
              />
            </TabsContent>
          ))}
        </Tabs>
      </main>

      {/* Celebration */}
      <Dialog open={!!celebrate} onOpenChange={(o) => !o && setCelebrate(null)}>
        <DialogContent className="max-w-md text-center overflow-hidden">
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,_oklch(0.8_0.18_85/0.25),_transparent_70%)] animate-pulse" />
          <div className="relative py-4">
            <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-amber-400 via-yellow-500 to-orange-500 flex items-center justify-center shadow-glow animate-scale-in">
              <Trophy className="w-10 h-10 text-white" />
            </div>
            <h2 className="font-display text-2xl font-bold mt-4 animate-fade-in">Meta concluída!</h2>
            <p className="text-muted-foreground mt-2 animate-fade-in">
              <PartyPopper className="w-4 h-4 inline mr-1 text-fuchsia-500" />
              Você completou <span className="font-semibold text-foreground">"{celebrate?.title}"</span>
            </p>
            <div className="grid grid-cols-3 gap-2 mt-5 animate-fade-in">
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">Recompensa</p>
                <p className="font-bold text-amber-500">+50 XP</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">Moedas</p>
                <p className="font-bold text-fuchsia-500">+25</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">Streak</p>
                <p className="font-bold text-orange-500">+1</p>
              </div>
            </div>
            <Button className="mt-6 w-full bg-gradient-cta shadow-glow" onClick={() => setCelebrate(null)}>
              Continuar estudando
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({ icon: Icon, value, label, tint }: { icon: any; value: any; label: string; tint: string }) {
  return (
    <Card className="p-4 bg-card/80 backdrop-blur border-border/60">
      <Icon className={`w-5 h-5 ${tint}`} />
      <p className="font-display text-2xl font-bold mt-2">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </Card>
  );
}

function GoalGrid({
  goals, onIncrement, onReset, onRemove, onToggleReminder, onCreate,
}: {
  goals: Goal[];
  onIncrement: (id: string, n?: number) => void;
  onReset: (id: string) => void;
  onRemove: (id: string) => void;
  onToggleReminder: (id: string) => void;
  onCreate: () => void;
}) {
  if (goals.length === 0) {
    return (
      <Card className="p-10 text-center border-dashed">
        <Target className="w-12 h-12 mx-auto text-muted-foreground" />
        <p className="mt-3 font-semibold">Nenhuma meta nesta categoria</p>
        <Button onClick={onCreate} className="mt-4 bg-gradient-cta">
          <Plus className="w-4 h-4 mr-2" /> Criar primeira meta
        </Button>
      </Card>
    );
  }
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {goals.map((g) => <GoalCard key={g.id} goal={g} onIncrement={onIncrement} onReset={onReset} onRemove={onRemove} onToggleReminder={onToggleReminder} />)}
    </div>
  );
}

function GoalCard({
  goal, onIncrement, onReset, onRemove, onToggleReminder,
}: {
  goal: Goal;
  onIncrement: (id: string, n?: number) => void;
  onReset: (id: string) => void;
  onRemove: (id: string) => void;
  onToggleReminder: (id: string) => void;
}) {
  const meta = TYPE_META[goal.type];
  const Icon = meta.icon;
  const pct = Math.min(100, (goal.current / goal.target) * 100);
  const done = goal.current >= goal.target;
  const step = Math.max(1, Math.round(goal.target / 20));

  return (
    <Card className={`p-5 relative overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-lg animate-fade-in ${done ? "border-emerald-500/40" : ""}`}>
      <div className={`absolute -top-12 -right-12 w-36 h-36 rounded-full bg-gradient-to-br ${meta.color} opacity-15 blur-2xl`} />
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${meta.color} flex items-center justify-center shadow-md flex-shrink-0`}>
              <Icon className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{meta.label}</p>
              <p className="font-semibold truncate">{goal.title}</p>
            </div>
          </div>
          {done && (
            <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30">
              <CheckCircle2 className="w-3 h-3 mr-1" /> Concluída
            </Badge>
          )}
        </div>

        <div className="mt-4">
          <div className="flex items-baseline justify-between mb-1.5">
            <p className="font-display text-2xl font-bold">
              {goal.current}<span className="text-muted-foreground text-base font-normal"> / {goal.target}</span>
            </p>
            <span className={`text-sm font-semibold ${meta.tint}`}>{Math.round(pct)}%</span>
          </div>
          <Progress value={pct} className="h-2" />
          <p className="text-xs text-muted-foreground mt-1.5">{goal.unit}</p>
        </div>

        <div className="flex items-center gap-2 mt-4">
          <Button
            size="sm"
            disabled={done}
            onClick={() => onIncrement(goal.id, step)}
            className="flex-1 bg-gradient-cta shadow-glow disabled:opacity-50"
          >
            +{step} {goal.unit}
          </Button>
          <Button size="icon" variant="outline" onClick={() => onToggleReminder(goal.id)} title="Lembretes">
            {goal.reminder ? <Bell className="w-4 h-4 text-amber-500" /> : <BellOff className="w-4 h-4" />}
          </Button>
          <Button size="icon" variant="outline" onClick={() => onReset(goal.id)} title="Reiniciar">
            <Sparkles className="w-4 h-4" />
          </Button>
          <Button size="icon" variant="outline" onClick={() => onRemove(goal.id)} title="Remover">
            <Trash2 className="w-4 h-4 text-destructive" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
