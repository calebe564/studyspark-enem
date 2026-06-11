import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  Play, Pause, Volume2, VolumeX, Maximize, Minimize, SkipBack, SkipForward,
  Bookmark, BookmarkPlus, FileText, MessageSquare, Download, CheckCircle2,
  Gauge, ListVideo, Clock, ChevronRight, StickyNote, Send, Sparkles, Lock,
  Loader2, AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { RequireAuth } from "@/components/RequireAuth";
import { PremiumGate } from "@/components/PremiumGate";
import { getPremiumLesson } from "@/lib/lessons.functions";
import { Premium402Notice, isPremium402Error } from "@/components/Premium402Notice";

export const Route = createFileRoute("/aula")({
  head: () => ({
    meta: [
      { title: "Player de Aula — Norta Academy" },
      { name: "description", content: "Player premium com velocidade, anotações, bookmarks, comentários e materiais." },
      { property: "og:title", content: "Player de Aula — Norta Academy" },
      { property: "og:description", content: "Assista, anote e domine cada aula com o player premium." },
    ],
  }),
  component: () => (
    <RequireAuth>
      <PremiumGate
        context="Aulas Premium"
        title="Esta aula é Premium"
        description="Acesse o player completo com anotações, bookmarks, materiais e velocidade ajustável — exclusivo do plano Premium."
        source="aulas"
      >
        <AulaPage />
      </PremiumGate>
    </RequireAuth>
  ),
});

// Video URL is fetched from the premium-gated server fn (see getPremiumLesson).

type Lesson = { id: string; title: string; duration: string; module: string; locked?: boolean; done?: boolean };
const LESSONS: Lesson[] = [
  { id: "l1", title: "Funções: introdução e domínio", duration: "12:40", module: "Matemática · Módulo 3", done: true },
  { id: "l2", title: "Função afim e gráficos", duration: "18:22", module: "Matemática · Módulo 3" },
  { id: "l3", title: "Função quadrática — vértice e raízes", duration: "21:05", module: "Matemática · Módulo 3" },
  { id: "l4", title: "Função exponencial aplicada", duration: "16:48", module: "Matemática · Módulo 3", locked: true },
  { id: "l5", title: "Logaritmos no ENEM", duration: "19:30", module: "Matemática · Módulo 3", locked: true },
];

const MATERIALS = [
  { name: "Resumo em PDF — Função Afim", size: "1.2 MB", type: "PDF" },
  { name: "Lista de exercícios (20 questões ENEM)", size: "640 KB", type: "PDF" },
  { name: "Mapa mental — Funções", size: "320 KB", type: "PNG" },
  { name: "Slides da aula", size: "2.8 MB", type: "PDF" },
];

type Bookmark = { id: string; t: number; label: string };
type Note = { id: string; t: number; text: string };
type Comment = { id: string; user: string; avatar: string; t: number; text: string; likes: number };

const STORAGE = "bomestudo:player:v1";
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

function fmt(s: number) {
  if (!isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}

function loadState() {
  try { return JSON.parse(localStorage.getItem(STORAGE) || "{}"); } catch { return {}; }
}
function saveState(s: any) {
  localStorage.setItem(STORAGE, JSON.stringify(s));
}

function AulaPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [showSpeed, setShowSpeed] = useState(false);
  const [tab, setTab] = useState<"notes" | "comments" | "materials">("notes");
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [noteDraft, setNoteDraft] = useState("");
  const [bmLabel, setBmLabel] = useState("");
  const [resumed, setResumed] = useState(false);
  const [comments, setComments] = useState<Comment[]>([
    { id: "c1", user: "Marina S.", avatar: "MS", t: 124, text: "A explicação do vértice salvou minha vida 🙌", likes: 24 },
    { id: "c2", user: "Pedro R.", avatar: "PR", t: 320, text: "Alguém pode explicar o passo do delta de novo?", likes: 6 },
    { id: "c3", user: "Profa. Helena", avatar: "PH", t: 322, text: "Pedro, é Δ = b² − 4ac. Vou gravar uma extra!", likes: 41 },
  ]);
  const [commentDraft, setCommentDraft] = useState("");
  const [completed, setCompleted] = useState(false);

  // Fetch premium-gated lesson (videoUrl is only returned to active subscribers).
  const fetchPremiumLesson = useServerFn(getPremiumLesson);
  const lessonQuery = useQuery({
    queryKey: ["premium-lesson", "l1"],
    queryFn: () => fetchPremiumLesson({ data: { lessonId: "l1" } }),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  const videoUrl = lessonQuery.data?.videoUrl ?? null;

  const lesson = LESSONS[1];
  const progress = duration ? (time / duration) * 100 : 0;

  // Load persisted state
  useEffect(() => {
    const s = loadState();
    if (s.bookmarks) setBookmarks(s.bookmarks);
    if (s.notes) setNotes(s.notes);
    if (s.lastTime && videoRef.current) {
      const t = Number(s.lastTime);
      if (t > 5) {
        videoRef.current.currentTime = t;
        setResumed(true);
        setTimeout(() => setResumed(false), 4500);
      }
    }
    if (s.speed) setSpeed(s.speed);
  }, []);

  // Persist progress
  useEffect(() => {
    const id = setInterval(() => {
      const s = loadState();
      saveState({ ...s, lastTime: time, speed });
    }, 2500);
    return () => clearInterval(id);
  }, [time, speed]);

  // Apply speed
  useEffect(() => { if (videoRef.current) videoRef.current.playbackRate = speed; }, [speed]);
  useEffect(() => { if (videoRef.current) { videoRef.current.muted = muted; videoRef.current.volume = volume; } }, [muted, volume]);

  // Fullscreen listener
  useEffect(() => {
    const h = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName?.match(/INPUT|TEXTAREA/)) return;
      if (e.code === "Space") { e.preventDefault(); toggle(); }
      if (e.code === "ArrowRight") seek(10);
      if (e.code === "ArrowLeft") seek(-10);
      if (e.key === "f") toggleFs();
      if (e.key === "m") setMuted(m => !m);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  function toggle() {
    const v = videoRef.current; if (!v) return;
    if (v.paused) { v.play(); setPlaying(true); } else { v.pause(); setPlaying(false); }
  }
  function seek(delta: number) {
    const v = videoRef.current; if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta));
  }
  function seekTo(t: number) {
    const v = videoRef.current; if (!v) return;
    v.currentTime = t;
  }
  function toggleFs() {
    if (!document.fullscreenElement) wrapRef.current?.requestFullscreen?.();
    else document.exitFullscreen?.();
  }
  function addBookmark() {
    const bm: Bookmark = { id: crypto.randomUUID(), t: time, label: bmLabel || `Marcador em ${fmt(time)}` };
    const list = [...bookmarks, bm].sort((a, b) => a.t - b.t);
    setBookmarks(list); setBmLabel("");
    saveState({ ...loadState(), bookmarks: list });
  }
  function removeBookmark(id: string) {
    const list = bookmarks.filter(b => b.id !== id);
    setBookmarks(list);
    saveState({ ...loadState(), bookmarks: list });
  }
  function addNote() {
    if (!noteDraft.trim()) return;
    const n: Note = { id: crypto.randomUUID(), t: time, text: noteDraft.trim() };
    const list = [...notes, n].sort((a, b) => a.t - b.t);
    setNotes(list); setNoteDraft("");
    saveState({ ...loadState(), notes: list });
  }
  function exportNotes() {
    const text = notes.map(n => `[${fmt(n.t)}] ${n.text}`).join("\n");
    const blob = new Blob([`Anotações — ${lesson.title}\n\n${text}`], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "anotacoes.txt"; a.click();
  }
  function postComment() {
    if (!commentDraft.trim()) return;
    setComments([{ id: crypto.randomUUID(), user: "Você", avatar: "VC", t: time, text: commentDraft.trim(), likes: 0 }, ...comments]);
    setCommentDraft("");
  }

  const upNext = LESSONS.filter(l => l.id !== lesson.id);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-[1500px] mx-auto px-4 sm:px-6 py-6">
        {/* Header */}
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{lesson.module}</span>
          <ChevronRight className="w-3 h-3" />
          <span className="text-foreground font-medium">{lesson.title}</span>
        </div>

        <div className="grid lg:grid-cols-[1fr_380px] gap-6">
          {/* MAIN */}
          <div className="min-w-0">
            {/* Player */}
            <div
              ref={wrapRef}
              className="relative group bg-black rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/10 aspect-video"
            >
              {videoUrl ? (
                <video
                  ref={videoRef}
                  src={videoUrl}
                  className="w-full h-full"
                  onTimeUpdate={e => setTime((e.target as HTMLVideoElement).currentTime)}
                  onLoadedMetadata={e => setDuration((e.target as HTMLVideoElement).duration)}
                  onEnded={() => { setPlaying(false); setCompleted(true); }}
                  onClick={toggle}
                  playsInline
                />
              ) : lessonQuery.isError ? (
                isPremium402Error(lessonQuery.error) ? (
                  <Premium402Notice
                    variant="overlay"
                    context="esta aula completa"
                    source="aula_402"
                    onRetry={() => lessonQuery.refetch()}
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-white/90 gap-3 px-6 text-center">
                    <AlertTriangle className="w-8 h-8 text-amber-400" aria-hidden="true" />
                    <p className="text-sm max-w-sm">
                      Não foi possível carregar esta aula. Verifique sua conexão e tente novamente.
                    </p>
                    <Button size="sm" variant="secondary" onClick={() => lessonQuery.refetch()}>
                      Tentar novamente
                    </Button>
                  </div>
                )
              ) : (
                <div
                  className="absolute inset-0 flex items-center justify-center text-white/80"
                  aria-busy="true"
                  aria-live="polite"
                >
                  <Loader2 className="w-8 h-8 animate-spin" aria-hidden="true" />
                  <span className="sr-only">Carregando aula…</span>
                </div>
              )}

              {/* Resumed toast */}
              {resumed && (
                <div className="absolute top-4 left-4 bg-black/70 backdrop-blur text-white text-xs px-3 py-2 rounded-lg flex items-center gap-2 animate-in fade-in slide-in-from-left-2">
                  <Clock className="w-3.5 h-3.5" /> Continuando de onde parou
                </div>
              )}

              {/* Center play */}
              {!playing && (
                <button onClick={toggle} className="absolute inset-0 flex items-center justify-center group/play">
                  <div className="w-20 h-20 rounded-full bg-white/95 flex items-center justify-center shadow-2xl group-hover/play:scale-110 transition-transform">
                    <Play className="w-9 h-9 text-black ml-1" fill="currentColor" />
                  </div>
                </button>
              )}

              {/* Controls overlay */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-4 opacity-100 transition-opacity">
                {/* Progress bar */}
                <div className="relative mb-3">
                  <input
                    type="range"
                    min={0}
                    max={duration || 0}
                    step={0.1}
                    value={time}
                    onChange={e => seekTo(Number(e.target.value))}
                    className="w-full h-1.5 accent-primary cursor-pointer"
                    style={{ background: `linear-gradient(to right, hsl(var(--primary)) ${progress}%, rgba(255,255,255,0.2) ${progress}%)` }}
                  />
                  {/* Bookmark markers */}
                  {bookmarks.map(b => (
                    <button
                      key={b.id}
                      onClick={() => seekTo(b.t)}
                      title={b.label}
                      className="absolute -top-0.5 w-1 h-2.5 bg-amber-400 rounded-sm hover:scale-150 transition-transform"
                      style={{ left: `${(b.t / (duration || 1)) * 100}%` }}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2 text-white">
                  <button onClick={toggle} className="p-1.5 hover:bg-white/10 rounded-lg">
                    {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" fill="currentColor" />}
                  </button>
                  <button onClick={() => seek(-10)} className="p-1.5 hover:bg-white/10 rounded-lg" title="-10s">
                    <SkipBack className="w-5 h-5" />
                  </button>
                  <button onClick={() => seek(10)} className="p-1.5 hover:bg-white/10 rounded-lg" title="+10s">
                    <SkipForward className="w-5 h-5" />
                  </button>

                  <div className="flex items-center gap-2 ml-1">
                    <button onClick={() => setMuted(m => !m)} className="p-1.5 hover:bg-white/10 rounded-lg">
                      {muted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                    </button>
                    <input
                      type="range" min={0} max={1} step={0.05}
                      value={muted ? 0 : volume}
                      onChange={e => { setVolume(Number(e.target.value)); setMuted(false); }}
                      className="w-20 accent-white hidden sm:block"
                    />
                  </div>

                  <span className="text-xs tabular-nums ml-1">{fmt(time)} / {fmt(duration)}</span>

                  <div className="ml-auto flex items-center gap-1">
                    {/* Bookmark */}
                    <button onClick={addBookmark} title="Adicionar marcador" className="p-1.5 hover:bg-white/10 rounded-lg">
                      <BookmarkPlus className="w-5 h-5" />
                    </button>

                    {/* Speed */}
                    <div className="relative">
                      <button onClick={() => setShowSpeed(s => !s)} className="px-2 py-1 hover:bg-white/10 rounded-lg text-xs font-medium flex items-center gap-1">
                        <Gauge className="w-4 h-4" /> {speed}x
                      </button>
                      {showSpeed && (
                        <div className="absolute bottom-full right-0 mb-2 bg-black/95 backdrop-blur border border-white/10 rounded-lg overflow-hidden">
                          {SPEEDS.map(s => (
                            <button
                              key={s}
                              onClick={() => { setSpeed(s); setShowSpeed(false); }}
                              className={`block w-full px-4 py-1.5 text-xs text-left hover:bg-white/10 ${s === speed ? "text-primary font-bold" : ""}`}
                            >{s}x</button>
                          ))}
                        </div>
                      )}
                    </div>

                    <button onClick={toggleFs} className="p-1.5 hover:bg-white/10 rounded-lg" title="Tela cheia (F)">
                      {fullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Title + meta */}
            <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-display font-bold">{lesson.title}</h1>
                <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {lesson.duration}</span>
                  <span>·</span>
                  <span>{lesson.module}</span>
                  <Badge variant="secondary" className="gap-1"><Sparkles className="w-3 h-3" /> Premium</Badge>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={addBookmark}><Bookmark className="w-4 h-4 mr-1" /> Marcar</Button>
                <Button size="sm" className={completed ? "bg-emerald-600 hover:bg-emerald-600" : "bg-gradient-cta"} onClick={() => setCompleted(c => !c)}>
                  <CheckCircle2 className="w-4 h-4 mr-1" />
                  {completed ? "Concluída" : "Marcar concluída"}
                </Button>
              </div>
            </div>

            {/* Progress bar of lesson */}
            <div className="mt-4 p-4 bg-card border border-border rounded-xl">
              <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
                <span>Progresso desta aula</span>
                <span className="font-bold text-foreground">{Math.round(progress)}%</span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-primary to-fuchsia-500 transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>

            {/* Tabs: notes / comments / materials */}
            <div className="mt-6">
              <div className="flex gap-1 border-b border-border mb-4">
                {[
                  { k: "notes", label: "Anotações", icon: StickyNote, count: notes.length },
                  { k: "comments", label: "Comentários", icon: MessageSquare, count: comments.length },
                  { k: "materials", label: "Materiais", icon: FileText, count: MATERIALS.length },
                ].map(t => {
                  const Active = tab === t.k;
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.k}
                      onClick={() => setTab(t.k as any)}
                      className={`px-4 py-2.5 text-sm font-medium flex items-center gap-2 border-b-2 -mb-px transition-colors ${Active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                    >
                      <Icon className="w-4 h-4" /> {t.label}
                      <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full">{t.count}</span>
                    </button>
                  );
                })}
              </div>

              {tab === "notes" && (
                <div>
                  <div className="flex gap-2 mb-3">
                    <Textarea
                      value={noteDraft}
                      onChange={e => setNoteDraft(e.target.value)}
                      placeholder={`Anotação no minuto ${fmt(time)}...`}
                      className="min-h-[80px] resize-none"
                    />
                    <div className="flex flex-col gap-2">
                      <Button onClick={addNote} className="bg-gradient-cta"><Send className="w-4 h-4" /></Button>
                      <Button variant="outline" size="sm" onClick={exportNotes} disabled={!notes.length}><Download className="w-4 h-4" /></Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {notes.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">Nenhuma anotação ainda. Pause o vídeo e capture insights.</p>}
                    {notes.map(n => (
                      <div key={n.id} className="p-3 bg-card border border-border rounded-lg flex gap-3">
                        <button onClick={() => seekTo(n.t)} className="text-xs font-mono font-bold text-primary hover:underline shrink-0 mt-0.5">
                          {fmt(n.t)}
                        </button>
                        <p className="text-sm flex-1">{n.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === "comments" && (
                <div>
                  <div className="flex gap-2 mb-4">
                    <Input value={commentDraft} onChange={e => setCommentDraft(e.target.value)} placeholder="Pergunte algo sobre a aula..." />
                    <Button onClick={postComment} className="bg-gradient-cta"><Send className="w-4 h-4" /></Button>
                  </div>
                  <div className="space-y-3">
                    {comments.map(c => (
                      <div key={c.id} className="p-3 bg-card border border-border rounded-lg flex gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-fuchsia-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                          {c.avatar}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-0.5">
                            <span className="font-bold text-foreground">{c.user}</span>
                            <button onClick={() => seekTo(c.t)} className="font-mono text-primary hover:underline">{fmt(c.t)}</button>
                          </div>
                          <p className="text-sm">{c.text}</p>
                          <div className="text-xs text-muted-foreground mt-1">♥ {c.likes}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === "materials" && (
                <div className="grid sm:grid-cols-2 gap-3">
                  {MATERIALS.map((m, i) => (
                    <a key={i} href="#" className="p-4 bg-card border border-border rounded-xl hover:border-primary/50 transition-colors flex items-center gap-3 group">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{m.name}</div>
                        <div className="text-xs text-muted-foreground">{m.type} · {m.size}</div>
                      </div>
                      <Download className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* SIDEBAR */}
          <aside className="space-y-5">
            {/* Bookmarks */}
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold flex items-center gap-2"><Bookmark className="w-4 h-4 text-amber-500" /> Marcadores</h3>
                <span className="text-xs text-muted-foreground">{bookmarks.length}</span>
              </div>
              <div className="flex gap-2 mb-3">
                <Input value={bmLabel} onChange={e => setBmLabel(e.target.value)} placeholder="Nome do marcador" className="h-8 text-xs" />
                <Button size="sm" onClick={addBookmark} className="h-8"><BookmarkPlus className="w-4 h-4" /></Button>
              </div>
              {bookmarks.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-3">Adicione marcadores nos pontos importantes.</p>
              ) : (
                <div className="space-y-1.5 max-h-[180px] overflow-auto">
                  {bookmarks.map(b => (
                    <div key={b.id} className="flex items-center gap-2 group">
                      <button onClick={() => seekTo(b.t)} className="flex-1 flex items-center gap-2 text-xs text-left p-1.5 rounded hover:bg-muted">
                        <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{fmt(b.t)}</span>
                        <span className="truncate">{b.label}</span>
                      </button>
                      <button onClick={() => removeBookmark(b.id)} className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 text-xs px-1">×</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Up next */}
            <div className="bg-card border border-border rounded-xl p-4">
              <h3 className="text-sm font-bold flex items-center gap-2 mb-3"><ListVideo className="w-4 h-4 text-primary" /> Próximas aulas</h3>
              <div className="space-y-2">
                {upNext.map((l, i) => (
                  <button key={l.id} disabled={l.locked} className="w-full text-left p-2.5 rounded-lg hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3 group">
                    <div className="w-9 h-9 rounded-md bg-gradient-to-br from-primary/20 to-fuchsia-500/20 flex items-center justify-center text-xs font-bold shrink-0 relative">
                      {l.locked ? <Lock className="w-3.5 h-3.5" /> : l.done ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium truncate">{l.title}</div>
                      <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" /> {l.duration}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Quick materials */}
            <div className="bg-gradient-to-br from-primary/10 to-fuchsia-500/10 border border-primary/20 rounded-xl p-4">
              <h3 className="text-sm font-bold flex items-center gap-2 mb-2"><FileText className="w-4 h-4" /> Materiais complementares</h3>
              <p className="text-xs text-muted-foreground mb-3">Baixe o resumo e a lista de exercícios para fixar.</p>
              <Button size="sm" variant="outline" className="w-full" onClick={() => setTab("materials")}>
                <Download className="w-4 h-4 mr-2" /> Ver {MATERIALS.length} arquivos
              </Button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
