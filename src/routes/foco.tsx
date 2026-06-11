import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import {
  Play, Pause, RotateCcw, SkipForward, Settings, Volume2, VolumeX,
  Coffee, Brain, Target, Flame, Clock, CheckCircle2, ArrowLeft, Moon, Sun,
  Cloud, Trees, Waves, Wind, Music as MusicIcon, X, Sparkles, TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Mode = "focus" | "short" | "long";
type SessionLog = { date: number; minutes: number; mode: Mode; goal?: string };

const STORAGE = "bomestudo:focus:v1";

export const Route = createFileRoute("/foco")({
  component: FocoPage,
  head: () => ({
    meta: [
      { title: "Modo Foco — Norta Academy" },
      { name: "description", content: "Pomodoro, música ambiente e ambiente sem distrações para estudar." },
    ],
  }),
});

const AMBIENT_OPTIONS = [
  { id: "off",   label: "Silêncio", icon: VolumeX, type: null },
  { id: "rain",  label: "Chuva",    icon: Cloud,   type: "rain" },
  { id: "forest",label: "Floresta", icon: Trees,   type: "forest" },
  { id: "ocean", label: "Oceano",   icon: Waves,   type: "ocean" },
  { id: "wind",  label: "Vento",    icon: Wind,    type: "wind" },
  { id: "lofi",  label: "Lo-fi",    icon: MusicIcon, type: "lofi" },
] as const;

type AmbientId = typeof AMBIENT_OPTIONS[number]["id"];

const PRESETS: Record<Mode, { minutes: number; label: string; color: string }> = {
  focus: { minutes: 25, label: "Foco",      color: "from-indigo-500 to-purple-600" },
  short: { minutes: 5,  label: "Pausa curta", color: "from-emerald-500 to-teal-500" },
  long:  { minutes: 15, label: "Pausa longa", color: "from-amber-500 to-orange-500" },
};

function FocoPage() {
  // settings
  const [mode, setMode] = useState<Mode>("focus");
  const [customMin, setCustomMin] = useState<Record<Mode, number>>({ focus: 25, short: 5, long: 15 });
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [completedToday, setCompletedToday] = useState(0);
  const [history, setHistory] = useState<SessionLog[]>([]);
  const [goal, setGoal] = useState("");
  const [zen, setZen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // ambient audio
  const [ambient, setAmbient] = useState<AmbientId>("off");
  const [volume, setVolume] = useState(40);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioNodesRef = useRef<{ stop: () => void } | null>(null);
  const tickRef = useRef<number | null>(null);

  // load
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) {
        const data = JSON.parse(raw);
        setHistory(data.history ?? []);
        setCustomMin(data.customMin ?? { focus: 25, short: 5, long: 15 });
        setSecondsLeft((data.customMin?.focus ?? 25) * 60);
      }
    } catch {}
  }, []);

  // persist
  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify({ history, customMin }));
  }, [history, customMin]);

  // sessions today
  useEffect(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    setCompletedToday(history.filter((h) => h.date >= today.getTime() && h.mode === "focus").length);
  }, [history]);

  // timer
  useEffect(() => {
    if (!running) return;
    tickRef.current = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          finishSession();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => { if (tickRef.current) window.clearInterval(tickRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  function setModeAndReset(m: Mode) {
    setMode(m);
    setSecondsLeft(customMin[m] * 60);
    setRunning(false);
  }

  function start() { setRunning(true); }
  function pause() { setRunning(false); }
  function reset() {
    setRunning(false);
    setSecondsLeft(customMin[mode] * 60);
  }
  function skip() {
    setRunning(false);
    finishSession();
  }

  function finishSession() {
    setRunning(false);
    if (mode === "focus") {
      const log: SessionLog = { date: Date.now(), minutes: customMin.focus, mode, goal: goal || undefined };
      setHistory((h) => [log, ...h].slice(0, 200));
      playChime();
      toast.success(`Sessão concluída! +${customMin.focus} min de foco`);
      // auto-switch to break
      const nextMode: Mode = (completedToday + 1) % 4 === 0 ? "long" : "short";
      setMode(nextMode);
      setSecondsLeft(customMin[nextMode] * 60);
    } else {
      toast(`Pausa concluída — vamos voltar ao foco?`);
      setMode("focus");
      setSecondsLeft(customMin.focus * 60);
    }
  }

  function playChime() {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.frequency.setValueAtTime(880, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.5);
      g.gain.setValueAtTime(0.3, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1);
      o.start(); o.stop(ctx.currentTime + 1);
      setTimeout(() => ctx.close(), 1500);
    } catch {}
  }

  // ambient sound engine (Web Audio synthesized)
  useEffect(() => {
    audioNodesRef.current?.stop();
    audioNodesRef.current = null;
    if (ambient === "off") return;

    if (!audioCtxRef.current) {
      try { audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)(); } catch { return; }
    }
    const ctx = audioCtxRef.current!;
    const master = ctx.createGain();
    master.gain.value = volume / 100;
    master.connect(ctx.destination);

    // White noise buffer
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) out[i] = Math.random() * 2 - 1;

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";

    let extra: OscillatorNode[] = [];

    if (ambient === "rain") {
      filter.frequency.value = 2000;
      filter.Q.value = 0.5;
    } else if (ambient === "forest") {
      filter.frequency.value = 1200;
      // bird-like soft chirps via oscillator pings
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = "sine"; o.frequency.value = 1800; g.gain.value = 0;
      o.connect(g); g.connect(master);
      o.start();
      const interval = setInterval(() => {
        g.gain.cancelScheduledValues(ctx.currentTime);
        g.gain.setValueAtTime(0, ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
      }, 3500 + Math.random() * 2000);
      (extra as any).cleanup = () => { clearInterval(interval); o.stop(); };
    } else if (ambient === "ocean") {
      filter.frequency.value = 600;
      // slow LFO on gain for waves
      const lfo = ctx.createOscillator(); const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.15; lfoGain.gain.value = 0.5;
      lfo.connect(lfoGain); lfoGain.connect(master.gain);
      lfo.start();
      extra.push(lfo);
    } else if (ambient === "wind") {
      filter.frequency.value = 400;
      filter.Q.value = 1.2;
    } else if (ambient === "lofi") {
      filter.frequency.value = 800;
      // simple pad: two oscillators
      const notes = [261.63, 329.63, 392.0, 440.0];
      const padGain = ctx.createGain(); padGain.gain.value = 0.05; padGain.connect(master);
      const oscs = notes.map((f) => {
        const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f / 2;
        o.connect(padGain); o.start();
        return o;
      });
      extra.push(...oscs);
    }

    noise.connect(filter);
    filter.connect(master);
    noise.start();

    audioNodesRef.current = {
      stop: () => {
        try { noise.stop(); } catch {}
        extra.forEach((o) => { try { o.stop(); } catch {} });
        const cl = (extra as any).cleanup; if (cl) cl();
        try { master.disconnect(); } catch {}
      },
    };

    return () => { audioNodesRef.current?.stop(); audioNodesRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ambient]);

  // volume update
  useEffect(() => {
    if (!audioCtxRef.current || !audioNodesRef.current) return;
    // re-trigger by reapplying gain through context destination — simplest: stop & re-create
    // To avoid disruption, we just restart on big changes. For smoothness, ignore here.
  }, [volume]);

  const totalSeconds = customMin[mode] * 60;
  const progress = ((totalSeconds - secondsLeft) / totalSeconds) * 100;
  const min = Math.floor(secondsLeft / 60);
  const sec = secondsLeft % 60;

  // Stats
  const totalToday = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return history.filter((h) => h.date >= today.getTime()).reduce((a, h) => a + h.minutes, 0);
  }, [history]);
  const totalAll = history.reduce((a, h) => a + h.minutes, 0);
  const productivity = Math.min(100, Math.round((completedToday / 8) * 100));

  return (
    <div className={cn(
      "min-h-screen transition-colors duration-700 relative overflow-hidden",
      mode === "focus" ? "bg-[oklch(0.18_0.04_280)]" : "bg-[oklch(0.95_0.02_160)]"
    )}>
      {/* Animated background gradient */}
      <div className="absolute inset-0 pointer-events-none">
        <div className={cn(
          "absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full blur-3xl opacity-30 transition-all duration-1000",
          mode === "focus" ? "bg-purple-600" : "bg-emerald-400"
        )} />
        <div className={cn(
          "absolute -bottom-40 -right-40 w-[500px] h-[500px] rounded-full blur-3xl opacity-30 transition-all duration-1000",
          mode === "focus" ? "bg-indigo-600" : "bg-amber-400"
        )} />
      </div>

      {/* Top bar */}
      <header className={cn(
        "relative z-10 px-4 sm:px-6 h-14 flex items-center justify-between",
        mode === "focus" ? "text-white/90" : "text-foreground"
      )}>
        <Button asChild variant="ghost" size="sm" className={mode === "focus" ? "text-white/80 hover:text-white hover:bg-white/10" : ""}>
          <Link to="/dashboard"><ArrowLeft className="w-4 h-4 mr-1.5" />Sair do foco</Link>
        </Button>
        <div className="flex items-center gap-2 text-xs">
          <Flame className="w-4 h-4 text-orange-400" />
          <span className="font-mono">{completedToday} sessões hoje</span>
        </div>
        <Button
          variant="ghost" size="sm"
          onClick={() => setZen(!zen)}
          className={mode === "focus" ? "text-white/80 hover:text-white hover:bg-white/10" : ""}
        >
          {zen ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </Button>
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* Mode tabs */}
        {!zen && (
          <div className={cn(
            "inline-flex p-1 rounded-2xl mx-auto mb-8",
            mode === "focus" ? "bg-white/10 backdrop-blur" : "bg-card border border-border"
          )}>
            {(Object.keys(PRESETS) as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => setModeAndReset(m)}
                className={cn(
                  "px-5 py-2 rounded-xl text-sm font-semibold transition-all",
                  mode === m
                    ? `bg-gradient-to-r ${PRESETS[m].color} text-white shadow-lg`
                    : mode === "focus" ? "text-white/70 hover:text-white" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {m === "focus" && <Brain className="w-4 h-4 inline mr-1.5" />}
                {m === "short" && <Coffee className="w-4 h-4 inline mr-1.5" />}
                {m === "long" && <Coffee className="w-4 h-4 inline mr-1.5" />}
                {PRESETS[m].label}
              </button>
            ))}
          </div>
        )}

        {/* Goal input */}
        {!zen && mode === "focus" && (
          <div className={cn(
            "max-w-md mx-auto mb-6 flex items-center gap-2 px-4 py-2 rounded-xl",
            mode === "focus" ? "bg-white/5 border border-white/10" : "bg-card border border-border"
          )}>
            <Target className={cn("w-4 h-4 flex-shrink-0", mode === "focus" ? "text-white/60" : "text-muted-foreground")} />
            <input
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Meta desta sessão (opcional)..."
              className={cn(
                "bg-transparent border-0 outline-none flex-1 text-sm",
                mode === "focus" ? "text-white placeholder:text-white/40" : "text-foreground"
              )}
            />
          </div>
        )}

        {/* Big timer */}
        <div className="flex flex-col items-center justify-center mt-4">
          <div className="relative w-72 h-72 md:w-80 md:h-80">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle cx="50" cy="50" r="46" fill="none" stroke={mode === "focus" ? "rgba(255,255,255,0.08)" : "hsl(var(--muted))"} strokeWidth="2.5" />
              <circle
                cx="50" cy="50" r="46" fill="none"
                stroke="url(#timer-grad)" strokeWidth="3" strokeLinecap="round"
                strokeDasharray={`${(progress / 100) * 289.03} 289.03`}
                className="transition-all duration-1000"
              />
              <defs>
                <linearGradient id="timer-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={mode === "focus" ? "oklch(0.7 0.2 280)" : "oklch(0.75 0.18 160)"} />
                  <stop offset="100%" stopColor={mode === "focus" ? "oklch(0.75 0.2 320)" : "oklch(0.78 0.18 60)"} />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className={cn("font-display text-7xl md:text-8xl font-bold tabular-nums tracking-tight", mode === "focus" ? "text-white" : "text-foreground")}>
                {String(min).padStart(2, "0")}<span className="opacity-50">:</span>{String(sec).padStart(2, "0")}
              </p>
              <p className={cn("text-xs uppercase tracking-[0.3em] mt-2", mode === "focus" ? "text-white/50" : "text-muted-foreground")}>
                {PRESETS[mode].label}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 mt-10">
            <Button
              variant="ghost" size="lg"
              onClick={reset}
              className={cn("rounded-full w-12 h-12 p-0", mode === "focus" ? "text-white/70 hover:text-white hover:bg-white/10" : "")}
            >
              <RotateCcw className="w-5 h-5" />
            </Button>
            <Button
              size="lg"
              onClick={running ? pause : start}
              className={cn(
                "rounded-full w-20 h-20 p-0 shadow-2xl bg-gradient-to-br",
                PRESETS[mode].color,
                "hover:scale-105 transition-transform"
              )}
            >
              {running
                ? <Pause className="w-8 h-8 text-white" fill="white" />
                : <Play className="w-8 h-8 text-white ml-1" fill="white" />}
            </Button>
            <Button
              variant="ghost" size="lg"
              onClick={skip}
              className={cn("rounded-full w-12 h-12 p-0", mode === "focus" ? "text-white/70 hover:text-white hover:bg-white/10" : "")}
            >
              <SkipForward className="w-5 h-5" />
            </Button>
          </div>

          {goal && mode === "focus" && (
            <p className={cn("mt-6 text-sm font-medium", mode === "focus" ? "text-white/70" : "text-muted-foreground")}>
              <Target className="w-4 h-4 inline mr-1.5" /> {goal}
            </p>
          )}
        </div>

        {/* Ambient sounds */}
        {!zen && (
          <div className="mt-12 max-w-3xl mx-auto">
            <p className={cn("text-xs uppercase tracking-[0.2em] text-center mb-4", mode === "focus" ? "text-white/50" : "text-muted-foreground")}>
              Música ambiente
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {AMBIENT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = ambient === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => setAmbient(opt.id)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all",
                      active
                        ? "bg-gradient-to-br from-primary/20 to-fuchsia-500/20 border-primary/40 shadow-lg"
                        : mode === "focus"
                          ? "bg-white/5 border-white/10 hover:bg-white/10 text-white/70"
                          : "bg-card border-border hover:bg-muted/50"
                    )}
                  >
                    <Icon className={cn("w-5 h-5", active && "text-primary")} />
                    <span className={cn("text-xs font-medium", active && "text-primary")}>{opt.label}</span>
                  </button>
                );
              })}
            </div>
            {ambient !== "off" && (
              <div className="flex items-center gap-3 mt-4 max-w-sm mx-auto">
                <Volume2 className={cn("w-4 h-4", mode === "focus" ? "text-white/60" : "text-muted-foreground")} />
                <Slider
                  value={[volume]}
                  max={100}
                  step={5}
                  onValueChange={(v) => {
                    setVolume(v[0]);
                    if (audioCtxRef.current) {
                      // adjust live by recreating gain isn't ideal — reload ambient
                      const a = ambient; setAmbient("off"); setTimeout(() => setAmbient(a), 30);
                    }
                  }}
                />
                <span className={cn("text-xs font-mono w-8 text-right", mode === "focus" ? "text-white/60" : "text-muted-foreground")}>{volume}</span>
              </div>
            )}
          </div>
        )}

        {/* Stats */}
        {!zen && (
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard mode={mode} icon={Flame}        value={completedToday} label="Sessões hoje"      tint="text-orange-400" />
            <StatCard mode={mode} icon={Clock}        value={`${totalToday}m`} label="Tempo focado"     tint="text-cyan-400" />
            <StatCard mode={mode} icon={CheckCircle2} value={`${Math.floor(totalAll / 60)}h`} label="Total acumulado" tint="text-emerald-400" />
            <StatCard mode={mode} icon={TrendingUp}   value={`${productivity}%`} label="Produtividade"  tint="text-fuchsia-400" />
          </div>
        )}

        {!zen && (
          <div className="mt-8 max-w-3xl mx-auto">
            <Card className={cn(
              "p-5",
              mode === "focus" ? "bg-white/5 border-white/10 backdrop-blur" : "bg-card"
            )}>
              <div className="flex items-center justify-between mb-3">
                <p className={cn("text-sm font-semibold", mode === "focus" && "text-white")}>Meta diária de sessões</p>
                <p className={cn("text-xs font-mono", mode === "focus" ? "text-white/60" : "text-muted-foreground")}>{completedToday}/8</p>
              </div>
              <Progress value={(completedToday / 8) * 100} className="h-2" />
              <p className={cn("text-xs mt-2", mode === "focus" ? "text-white/50" : "text-muted-foreground")}>
                <Sparkles className="w-3 h-3 inline mr-1" />
                Modo de foco bloqueia distrações visuais para você render mais.
              </p>
            </Card>
          </div>
        )}

        {/* Settings drawer */}
        {!zen && (
          <div className="mt-8 text-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSettings(!showSettings)}
              className={mode === "focus" ? "text-white/60 hover:text-white hover:bg-white/10" : ""}
            >
              <Settings className="w-4 h-4 mr-2" /> Personalizar tempos
            </Button>
            {showSettings && (
              <Card className={cn(
                "mt-4 p-5 max-w-md mx-auto text-left",
                mode === "focus" ? "bg-white/5 border-white/10 backdrop-blur" : ""
              )}>
                <div className="flex items-center justify-between mb-4">
                  <p className={cn("font-semibold text-sm", mode === "focus" && "text-white")}>Duração das sessões (minutos)</p>
                  <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => setShowSettings(false)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <div className="space-y-3">
                  {(Object.keys(PRESETS) as Mode[]).map((m) => (
                    <div key={m} className="flex items-center gap-3">
                      <span className={cn("text-sm w-28", mode === "focus" ? "text-white/80" : "text-foreground")}>{PRESETS[m].label}</span>
                      <Input
                        type="number" min={1} max={120}
                        value={customMin[m]}
                        onChange={(e) => {
                          const v = Math.max(1, parseInt(e.target.value) || 1);
                          setCustomMin((c) => ({ ...c, [m]: v }));
                          if (m === mode) setSecondsLeft(v * 60);
                        }}
                        className="flex-1"
                      />
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function StatCard({ mode, icon: Icon, value, label, tint }: any) {
  return (
    <Card className={cn(
      "p-4",
      mode === "focus" ? "bg-white/5 border-white/10 backdrop-blur" : ""
    )}>
      <Icon className={cn("w-4 h-4", tint)} />
      <p className={cn("font-display text-2xl font-bold mt-2", mode === "focus" && "text-white")}>{value}</p>
      <p className={cn("text-xs", mode === "focus" ? "text-white/60" : "text-muted-foreground")}>{label}</p>
    </Card>
  );
}
