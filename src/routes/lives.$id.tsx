import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Pin,
  PinOff,
  Sparkles,
  Send,
  Radio,
  PlayCircle,
  Trash2,
  HelpCircle,
  Star,
  Lock,
  ExternalLink,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  getLesson,
  startLive,
  endLive,
  generateLessonAi,
  moderateMessage,
  type LessonLive,
} from "@/lib/lives.functions";

export const Route = createFileRoute("/lives/$id")({
  component: LessonRoom,
  head: () => ({
    meta: [{ title: "Aula ao vivo · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }],
  }),
});

const EMOJIS = ["🔥", "👏", "❤️", "🤯", "😂", "🎯", "🚀", "💡"];

type Msg = {
  id: string;
  lesson_id: string;
  user_id: string;
  kind: string;
  body: string;
  emoji: string | null;
  is_pinned: boolean;
  is_highlighted: boolean;
  created_at: string;
};

function LessonRoom() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const fetchLesson = useServerFn(getLesson);

  const { data, isLoading } = useQuery({
    queryKey: ["live", id],
    queryFn: () => fetchLesson({ data: { id } }),
    refetchInterval: 10_000,
  });

  if (isLoading || !data) {
    return (
      <main className="min-h-screen bg-[#070A14] text-white p-10 text-white/40">Carregando…</main>
    );
  }
  if (!user) {
    return (
      <main className="min-h-screen bg-[#070A14] text-white p-10">
        <div className="max-w-md mx-auto text-center space-y-3">
          <Lock className="w-8 h-8 mx-auto text-fuchsia-400" />
          <div>Você precisa entrar para acessar a aula.</div>
          <Button asChild>
            <Link to="/auth">Entrar</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <Room
      lesson={data.lesson}
      recordingUrl={data.recording_url}
      recordingError={data.recording_error}
      userId={user.id}
      onRefetch={() => qc.invalidateQueries({ queryKey: ["live", id] })}
    />
  );
}

function Room({
  lesson,
  recordingUrl,
  recordingError,
  userId,
  onRefetch,
}: {
  lesson: LessonLive;
  recordingUrl: string | null;
  recordingError: string | null;
  userId: string;
  onRefetch: () => void;
}) {
  const isOwner = lesson.owner_id === userId;
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Carrega histórico inicial
  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("lesson_messages")
        .select("*")
        .eq("lesson_id", lesson.id)
        .order("created_at", { ascending: true })
        .limit(500);
      if (active && data) setMessages(data as Msg[]);
    })();
    return () => {
      active = false;
    };
  }, [lesson.id]);

  // Realtime
  useEffect(() => {
    const channel = supabase
      .channel(`lesson-${lesson.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "lesson_messages",
          filter: `lesson_id=eq.${lesson.id}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setMessages((m) => [...m, payload.new as Msg]);
          } else if (payload.eventType === "UPDATE") {
            setMessages((m) =>
              m.map((x) => (x.id === (payload.new as Msg).id ? (payload.new as Msg) : x)),
            );
          } else if (payload.eventType === "DELETE") {
            setMessages((m) => m.filter((x) => x.id !== (payload.old as Msg).id));
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [lesson.id]);

  // Autoscroll
  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight });
  }, [messages.length]);

  const pinned = useMemo(() => messages.filter((m) => m.is_pinned), [messages]);
  const highlighted = useMemo(
    () => messages.filter((m) => m.is_highlighted && !m.is_pinned),
    [messages],
  );

  async function sendMessage(body: string, emoji?: string, kind = "message") {
    const clean = body.trim().slice(0, 500);
    if (!clean && !emoji) return;
    await supabase.from("lesson_messages").insert({
      lesson_id: lesson.id,
      user_id: userId,
      kind,
      body: clean,
      emoji: emoji ?? null,
    });
  }

  return (
    <main className="min-h-screen bg-[#070A14] text-white">
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-4">
        <Link
          to="/lives"
          className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar para lives
        </Link>

        <div className="grid lg:grid-cols-[1fr_360px] gap-4">
          {/* Coluna principal */}
          <section className="space-y-4">
            <Stage lesson={lesson} recordingUrl={recordingUrl} recordingError={recordingError} />
            <Header lesson={lesson} isOwner={isOwner} onRefetch={onRefetch} />
            {pinned.length > 0 && (
              <PinnedStack
                title="📌 Avisos fixados"
                items={pinned}
                accent="border-amber-500/40 bg-amber-500/10"
                isOwner={isOwner}
                onRefetch={onRefetch}
              />
            )}
            {highlighted.length > 0 && (
              <PinnedStack
                title="⭐ Perguntas destacadas"
                items={highlighted}
                accent="border-fuchsia-500/40 bg-fuchsia-500/10"
                isOwner={isOwner}
                onRefetch={onRefetch}
              />
            )}
            {(lesson.summary || (lesson.flashcards?.length ?? 0) > 0) && (
              <AiResults lesson={lesson} />
            )}
          </section>

          {/* Chat */}
          <aside className="rounded-2xl border border-white/10 bg-white/[0.02] flex flex-col h-[640px] lg:sticky lg:top-4 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="text-xs font-bold tracking-widest text-fuchsia-300">CHAT AO VIVO</div>
              <div className="text-[10px] text-white/40">{messages.length} mensagens</div>
            </div>
            <div ref={scrollerRef} className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5 text-sm">
              {messages.length === 0 ? (
                <div className="text-white/30 italic text-xs text-center mt-8">
                  Seja o primeiro a comentar
                </div>
              ) : (
                messages.map((m) => (
                  <ChatLine
                    key={m.id}
                    m={m}
                    self={m.user_id === userId}
                    canModerate={isOwner}
                    onModerated={onRefetch}
                  />
                ))
              )}
            </div>
            <div className="border-t border-white/10 p-2 space-y-2">
              <div className="flex flex-wrap gap-1">
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    onClick={() => sendMessage("", e, "reaction")}
                    className="text-lg hover:scale-125 transition px-1.5"
                    aria-label={`Reagir com ${e}`}
                  >
                    {e}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Textarea
                  rows={1}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage(text);
                      setText("");
                    }
                  }}
                  placeholder="Mensagem… (Shift+Enter quebra linha)"
                  className="min-h-[40px] resize-none bg-white/5 border-white/10"
                />
                <Button
                  size="sm"
                  className="bg-fuchsia-500 hover:bg-fuchsia-400 text-black"
                  onClick={() => {
                    sendMessage(text);
                    setText("");
                  }}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              <button
                className="w-full text-[11px] text-white/50 hover:text-fuchsia-300 inline-flex items-center justify-center gap-1"
                onClick={() => {
                  const q = text.trim();
                  if (!q) {
                    toast.info("Digite sua pergunta primeiro");
                    return;
                  }
                  supabase.from("lesson_messages").insert({
                    lesson_id: lesson.id,
                    user_id: userId,
                    kind: "question",
                    body: `❓ ${q.slice(0, 480)}`,
                  });
                  setText("");
                }}
              >
                <HelpCircle className="w-3 h-3" /> Enviar como pergunta
              </button>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

function Stage({
  lesson,
  recordingUrl,
  recordingError,
}: {
  lesson: LessonLive;
  recordingUrl: string | null;
  recordingError: string | null;
}) {
  if (lesson.status === "ended" && recordingUrl) {
    return (
      <div className="rounded-2xl overflow-hidden border border-white/10 bg-black aspect-video">
        <video src={recordingUrl} controls playsInline className="w-full h-full" />
      </div>
    );
  }
  if (lesson.status === "live") {
    return (
      <div className="relative rounded-2xl border border-rose-500/30 bg-gradient-to-br from-rose-500/15 via-fuchsia-500/10 to-indigo-500/15 aspect-video grid place-items-center overflow-hidden">
        <div className="absolute inset-0 [background-image:radial-gradient(circle_at_30%_30%,rgba(244,63,94,0.25),transparent_60%),radial-gradient(circle_at_70%_70%,rgba(168,85,247,0.25),transparent_60%)]" />
        <div className="relative text-center space-y-3 px-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-bold tracking-widest">
            <Radio className="w-3 h-3 animate-pulse" /> AO VIVO
          </div>
          <div className="font-display text-2xl font-bold">A aula está acontecendo agora</div>
          {lesson.meeting_url ? (
            <>
              <div className="text-white/60 text-sm max-w-md mx-auto">
                Clique abaixo para entrar na transmissão ao vivo compartilhada pelo professor.
              </div>
              <a
                href={lesson.meeting_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-semibold text-sm transition-colors"
              >
                Entrar na transmissão <ExternalLink className="w-4 h-4" />
              </a>
            </>
          ) : (
            <div className="text-white/60 text-sm max-w-md mx-auto">
              A transmissão de vídeo é compartilhada pelo professor. A gravação ficará disponível
              como replay ao final.
            </div>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] aspect-video grid place-items-center">
      <div className="text-center space-y-3 px-6">
        <PlayCircle className="w-10 h-10 mx-auto text-cyan-300" />
        <div className="font-display text-xl font-bold">
          {lesson.status === "scheduled"
            ? "Aula agendada"
            : recordingError
              ? "Gravação indisponível"
              : "Aula sem gravação"}
        </div>
        <div className="text-sm text-white/50">
          {lesson.status === "scheduled"
            ? `Começa em ${new Date(lesson.scheduled_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`
            : recordingError
              ? recordingError
              : "Aguardando publicação da gravação."}
        </div>
        {lesson.status === "scheduled" && lesson.meeting_url && (
          <a
            href={lesson.meeting_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold text-sm transition-colors"
          >
            Reservar meu lugar <ExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>
    </div>
  );
}

function Header({
  lesson,
  isOwner,
  onRefetch,
}: {
  lesson: LessonLive;
  isOwner: boolean;
  onRefetch: () => void;
}) {
  const qc = useQueryClient();
  const startFn = useServerFn(startLive);
  const endFn = useServerFn(endLive);
  const start = useMutation({
    mutationFn: () => startFn({ data: { id: lesson.id } }),
    onSuccess: () => {
      toast.success("Live iniciada");
      qc.invalidateQueries({ queryKey: ["live", lesson.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const end = useMutation({
    mutationFn: () => endFn({ data: { id: lesson.id } }),
    onSuccess: () => {
      toast.success("Live finalizada");
      qc.invalidateQueries({ queryKey: ["live", lesson.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {lesson.subject ? (
          <div className="text-[11px] tracking-[0.25em] text-fuchsia-300 font-bold">
            {lesson.subject}
          </div>
        ) : null}
        <h1 className="font-display text-2xl font-bold mt-1">{lesson.title}</h1>
        {lesson.description ? (
          <p className="text-sm text-white/60 mt-1 max-w-2xl">{lesson.description}</p>
        ) : null}
      </div>
      {isOwner && (
        <div className="flex gap-2">
          {lesson.status !== "live" && lesson.status !== "ended" && (
            <Button
              size="sm"
              className="bg-rose-500 hover:bg-rose-400"
              onClick={() => start.mutate()}
            >
              <Radio className="w-4 h-4 mr-1" /> Iniciar live
            </Button>
          )}
          {lesson.status === "live" && (
            <Button size="sm" variant="secondary" onClick={() => end.mutate()}>
              Encerrar live
            </Button>
          )}
          <Button asChild size="sm" variant="outline">
            <Link to="/dashboard-professor/lives">Gerenciar</Link>
          </Button>
        </div>
      )}
      {isOwner && lesson.status === "ended" && (
        <div className="w-full">
          <AiPanel lesson={lesson} onDone={onRefetch} />
        </div>
      )}
    </div>
  );
}

function AiPanel({ lesson, onDone }: { lesson: LessonLive; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [transcript, setTranscript] = useState("");
  const fn = useServerFn(generateLessonAi);
  const m = useMutation({
    mutationFn: () =>
      fn({ data: { lesson_id: lesson.id, transcript: transcript.trim() || undefined } }),
    onSuccess: () => {
      toast.success("Resumo gerado!");
      setOpen(false);
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="border-fuchsia-400/40 text-fuchsia-200"
        onClick={() => setOpen(true)}
      >
        <Sparkles className="w-4 h-4 mr-1" />
        {lesson.ai_processed_at ? "Regerar resumo IA" : "Gerar resumo + flashcards"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-[#0B1020] border-white/10 text-white max-w-xl">
          <DialogHeader>
            <DialogTitle>IA pós-aula</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p className="text-white/70">
              Se a gravação tem áudio (até ~18MB), a IA transcreve automaticamente. Caso contrário,
              cole a transcrição abaixo.
            </p>
            <Textarea
              rows={10}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Cole aqui a transcrição (opcional)…"
              className="bg-white/5 border-white/10"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              className="bg-fuchsia-500 hover:bg-fuchsia-400 text-black"
              onClick={() => m.mutate()}
              disabled={m.isPending}
            >
              {m.isPending ? "Processando…" : "Gerar com IA"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function AiResults({ lesson }: { lesson: LessonLive }) {
  return (
    <section className="rounded-2xl border border-fuchsia-500/30 bg-gradient-to-br from-fuchsia-500/10 via-indigo-500/5 to-cyan-500/10 p-5 space-y-4">
      <div className="flex items-center gap-2 text-fuchsia-200 text-xs font-bold tracking-widest">
        <Sparkles className="w-4 h-4" /> RESUMO IA · ZURI
      </div>
      {lesson.summary && (
        <div className="prose prose-invert prose-sm max-w-none whitespace-pre-wrap text-white/85">
          {lesson.summary}
        </div>
      )}
      {lesson.flashcards && lesson.flashcards.length > 0 && (
        <div>
          <div className="text-xs font-bold tracking-widest text-cyan-300 mb-2">FLASHCARDS</div>
          <div className="grid sm:grid-cols-2 gap-2">
            {lesson.flashcards.map((f, i) => (
              <details key={i} className="group rounded-lg bg-black/30 border border-white/10 p-3">
                <summary className="cursor-pointer font-medium text-sm text-white">{f.q}</summary>
                <div className="text-xs text-white/70 mt-2">{f.a}</div>
              </details>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function PinnedStack({
  title,
  items,
  accent,
  isOwner,
  onRefetch,
}: {
  title: string;
  items: Msg[];
  accent: string;
  isOwner: boolean;
  onRefetch: () => void;
}) {
  return (
    <div className={`rounded-xl border ${accent} p-3 space-y-2`}>
      <div className="text-xs font-bold tracking-widest text-white/80">{title}</div>
      {items.map((m) => (
        <div key={m.id} className="text-sm flex items-start justify-between gap-3">
          <div className="text-white/90">{m.body}</div>
          {isOwner && <ModerationButtons m={m} onDone={onRefetch} compact />}
        </div>
      ))}
    </div>
  );
}

function ChatLine({
  m,
  self,
  canModerate,
  onModerated,
}: {
  m: Msg;
  self: boolean;
  canModerate: boolean;
  onModerated: () => void;
}) {
  const isQuestion = m.kind === "question" || m.body.startsWith("❓");
  return (
    <div
      className={`group rounded-lg px-2 py-1 ${
        m.is_pinned
          ? "bg-amber-500/10 border border-amber-500/30"
          : m.is_highlighted
            ? "bg-fuchsia-500/10 border border-fuchsia-500/30"
            : ""
      }`}
    >
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-[10px] uppercase tracking-widest text-white/30">
            {self ? "Você" : m.user_id.slice(0, 8)} ·{" "}
            {new Date(m.created_at).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </div>
          {m.emoji ? (
            <div className="text-2xl leading-tight">{m.emoji}</div>
          ) : (
            <div
              className={`text-sm ${isQuestion ? "font-medium text-cyan-200" : "text-white/85"} break-words`}
            >
              {m.body}
            </div>
          )}
        </div>
        {canModerate && <ModerationButtons m={m} onDone={onModerated} />}
      </div>
    </div>
  );
}

function ModerationButtons({
  m,
  onDone,
  compact,
}: {
  m: Msg;
  onDone: () => void;
  compact?: boolean;
}) {
  const fn = useServerFn(moderateMessage);
  const togglePin = useMutation({
    mutationFn: () => fn({ data: { id: m.id, is_pinned: !m.is_pinned } }),
    onSuccess: onDone,
    onError: (e: Error) => toast.error(e.message),
  });
  const toggleHi = useMutation({
    mutationFn: () => fn({ data: { id: m.id, is_highlighted: !m.is_highlighted } }),
    onSuccess: onDone,
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div
      className={`flex gap-0.5 ${compact ? "" : "opacity-0 group-hover:opacity-100 transition"}`}
    >
      <button
        className="p-1 text-white/50 hover:text-amber-300"
        onClick={() => togglePin.mutate()}
        aria-label={m.is_pinned ? "Desafixar" : "Fixar"}
      >
        {m.is_pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
      </button>
      <button
        className="p-1 text-white/50 hover:text-fuchsia-300"
        onClick={() => toggleHi.mutate()}
        aria-label="Destacar"
      >
        <Star
          className={`w-3.5 h-3.5 ${m.is_highlighted ? "fill-fuchsia-300 text-fuchsia-300" : ""}`}
        />
      </button>
      <button
        className="p-1 text-white/40 hover:text-rose-300"
        onClick={async () => {
          if (!confirm("Apagar mensagem?")) return;
          await supabase.from("lesson_messages").delete().eq("id", m.id);
          onDone();
        }}
        aria-label="Apagar"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
