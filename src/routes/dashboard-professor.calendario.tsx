import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Radio, ExternalLink,
  Clock, Link as LinkIcon, Trash2, Pencil,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  createLesson, listLessons, updateLesson, deleteLesson, type LessonLive,
} from "@/lib/lives.functions";

export const Route = createFileRoute("/dashboard-professor/calendario")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Calendário · Professor · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <CalendarView />
      </TeacherLayout>
    </RoleGuard>
  );
}

// ------------------------- helpers -------------------------
const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
function toLocalDatetimeInput(d: Date) {
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60_000).toISOString().slice(0, 16);
}

// ------------------------- main -------------------------
function CalendarView() {
  const listFn = useServerFn(listLessons);
  const { data: lessons } = useQuery({
    queryKey: ["teacher-calendar"],
    queryFn: () => listFn({ data: { mine: true } }),
  });

  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<Date | null>(new Date());
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<LessonLive | null>(null);

  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const startDow = first.getDay();
    const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const arr: (Date | null)[] = [];
    for (let i = 0; i < startDow; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(new Date(cursor.getFullYear(), cursor.getMonth(), d));
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [cursor]);

  const eventsByDay = useMemo(() => {
    const m = new Map<string, LessonLive[]>();
    (lessons ?? []).forEach((l) => {
      const d = new Date(l.scheduled_at);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const arr = m.get(key) ?? [];
      arr.push(l);
      m.set(key, arr);
    });
    return m;
  }, [lessons]);

  const dayEvents = useMemo(() => {
    if (!selectedDay) return [] as LessonLive[];
    const key = `${selectedDay.getFullYear()}-${selectedDay.getMonth()}-${selectedDay.getDate()}`;
    const arr = eventsByDay.get(key) ?? [];
    return [...arr].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  }, [selectedDay, eventsByDay]);

  const upcoming = useMemo(() => {
    const now = Date.now();
    return (lessons ?? [])
      .filter((l) => new Date(l.scheduled_at).getTime() >= now - 60 * 60_000)
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
      .slice(0, 6);
  }, [lessons]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] tracking-[0.25em] text-emerald-300 font-bold">FERRAMENTAS</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold mt-1">Calendário de aulas ao vivo</h1>
          <p className="text-sm text-white/50 mt-1">
            Agende lives, defina duração, adicione o link de acesso e mantenha tudo em um só lugar.
          </p>
        </div>
        <Button
          className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold"
          onClick={() => setCreating(true)}
        >
          <Plus className="w-4 h-4 mr-2" /> Nova live
        </Button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6">
        {/* Calendar grid */}
        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <button
                className="p-2 rounded-lg hover:bg-white/5 text-white/70"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
                aria-label="Mês anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="text-lg font-display font-bold">
                {MONTHS[cursor.getMonth()]} <span className="text-white/50">{cursor.getFullYear()}</span>
              </div>
              <button
                className="p-2 rounded-lg hover:bg-white/5 text-white/70"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
                aria-label="Próximo mês"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <button
              className="text-xs px-3 py-1.5 rounded-lg border border-white/10 hover:border-white/20 text-white/70 hover:text-white"
              onClick={() => {
                const n = new Date();
                setCursor(new Date(n.getFullYear(), n.getMonth(), 1));
                setSelectedDay(n);
              }}
            >
              Hoje
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-[10px] uppercase tracking-widest text-white/40 mb-2">
            {WEEKDAYS.map((d) => (
              <div key={d} className="text-center py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (!d) return <div key={i} className="aspect-square rounded-lg bg-white/[0.01]" />;
              const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
              const evs = eventsByDay.get(key) ?? [];
              const isToday = sameDay(d, new Date());
              const isSelected = selectedDay && sameDay(d, selectedDay);
              return (
                <button
                  key={i}
                  onClick={() => setSelectedDay(d)}
                  className={`aspect-square rounded-lg p-1.5 text-left transition border ${
                    isSelected
                      ? "bg-emerald-500/10 border-emerald-400/40"
                      : "bg-white/[0.02] border-white/5 hover:border-white/15"
                  }`}
                >
                  <div className={`text-xs font-medium ${isToday ? "text-emerald-300" : "text-white/80"}`}>
                    {d.getDate()}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {evs.slice(0, 2).map((e) => (
                      <div
                        key={e.id}
                        className={`truncate text-[10px] px-1 py-0.5 rounded ${
                          e.status === "live"
                            ? "bg-rose-500/20 text-rose-200"
                            : e.status === "ended"
                            ? "bg-white/5 text-white/40"
                            : "bg-emerald-500/15 text-emerald-200"
                        }`}
                      >
                        {new Date(e.scheduled_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} {e.title}
                      </div>
                    ))}
                    {evs.length > 2 && (
                      <div className="text-[10px] text-white/40">+{evs.length - 2}</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right column: selected day + upcoming */}
        <aside className="space-y-6 min-w-0">
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <div className="text-[11px] uppercase tracking-widest text-white/40">Dia selecionado</div>
            <div className="text-base font-display font-bold mt-1">
              {selectedDay
                ? selectedDay.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })
                : "—"}
            </div>
            <div className="mt-4 space-y-2">
              {dayEvents.length === 0 ? (
                <div className="text-sm text-white/40">Sem lives neste dia.</div>
              ) : (
                dayEvents.map((l) => (
                  <EventRow key={l.id} l={l} onEdit={() => setEditing(l)} />
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <div className="text-[11px] uppercase tracking-widest text-white/40">Próximas lives</div>
            <div className="mt-3 space-y-2">
              {upcoming.length === 0 ? (
                <div className="text-sm text-white/40">Nenhuma programada.</div>
              ) : (
                upcoming.map((l) => <EventRow key={l.id} l={l} compact onEdit={() => setEditing(l)} />)
              )}
            </div>
          </div>
        </aside>
      </div>

      <EventDialog
        open={creating}
        onOpenChange={setCreating}
        initialDate={selectedDay ?? new Date()}
      />
      <EventDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        lesson={editing}
      />
    </div>
  );
}

// ------------------------- row -------------------------
function EventRow({
  l, compact, onEdit,
}: { l: LessonLive; compact?: boolean; onEdit: () => void }) {
  const qc = useQueryClient();
  const del = useServerFn(deleteLesson);
  const m = useMutation({
    mutationFn: () => del({ data: { id: l.id } }),
    onSuccess: () => {
      toast.success("Live removida");
      qc.invalidateQueries({ queryKey: ["teacher-calendar"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const when = new Date(l.scheduled_at);
  const meeting = (l as LessonLive & { meeting_url?: string | null }).meeting_url ?? null;

  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">{l.title}</div>
          <div className="text-[11px] text-white/50 flex items-center gap-2 mt-0.5">
            <Clock className="w-3 h-3" />
            {when.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
            <span className={`ml-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
              l.status === "live" ? "bg-rose-500/20 text-rose-200"
              : l.status === "ended" ? "bg-white/5 text-white/50"
              : "bg-emerald-500/15 text-emerald-200"
            }`}>{l.status}</span>
          </div>
          {!compact && l.description && (
            <div className="text-[12px] text-white/55 mt-1.5 line-clamp-2">{l.description}</div>
          )}
          {meeting && (
            <a
              href={meeting}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-emerald-300 hover:text-emerald-200 mt-1.5 truncate"
            >
              <LinkIcon className="w-3 h-3" />
              <span className="truncate">{meeting}</span>
            </a>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Link
            to="/lives/$id"
            params={{ id: l.id }}
            className="p-1.5 rounded hover:bg-white/5 text-white/60 hover:text-white"
            title="Abrir sala"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button onClick={onEdit} className="p-1.5 rounded hover:bg-white/5 text-white/60 hover:text-white" title="Editar">
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => { if (confirm("Excluir esta live?")) m.mutate(); }}
            className="p-1.5 rounded hover:bg-white/5 text-white/60 hover:text-rose-300"
            title="Excluir"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ------------------------- dialog -------------------------
function EventDialog({
  open, onOpenChange, lesson, initialDate,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  lesson?: LessonLive | null;
  initialDate?: Date;
}) {
  const editing = !!lesson;
  const base = lesson ? new Date(lesson.scheduled_at) : initialDate ?? new Date(Date.now() + 30 * 60_000);
  const [title, setTitle] = useState(lesson?.title ?? "");
  const [subject, setSubject] = useState(lesson?.subject ?? "");
  const [description, setDescription] = useState(lesson?.description ?? "");
  const [scheduled, setScheduled] = useState(toLocalDatetimeInput(base));
  const [duration, setDuration] = useState<number>(
    (lesson as (LessonLive & { duration_minutes?: number | null }) | null | undefined)?.duration_minutes ?? 60,
  );
  const [meetingUrl, setMeetingUrl] = useState<string>(
    (lesson as (LessonLive & { meeting_url?: string | null }) | null | undefined)?.meeting_url ?? "",
  );

  const qc = useQueryClient();
  const createFn = useServerFn(createLesson);
  const updateFn = useServerFn(updateLesson);

  const create = useMutation({
    mutationFn: () =>
      createFn({
        data: {
          title: title.trim(),
          subject: subject.trim() || null,
          description: description.trim() || null,
          scheduled_at: new Date(scheduled).toISOString(),
          is_public: true,
        },
      }).then(async (row) => {
        // grava meeting_url e duração via patch (colunas não estão no createSchema)
        if (meetingUrl.trim() || duration) {
          await updateFn({
            data: {
              id: row.id,
              patch: {
                ...(meetingUrl.trim()
                  ? ({ meeting_url: meetingUrl.trim() } as Record<string, unknown>)
                  : {}),
                ...(duration ? ({ duration_minutes: duration } as Record<string, unknown>) : {}),
              } as never,
            },
          });
        }
        return row;
      }),
    onSuccess: () => {
      toast.success("Live agendada");
      qc.invalidateQueries({ queryKey: ["teacher-calendar"] });
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const update = useMutation({
    mutationFn: () =>
      updateFn({
        data: {
          id: lesson!.id,
          patch: {
            title: title.trim(),
            subject: subject.trim() || null,
            description: description.trim() || null,
            scheduled_at: new Date(scheduled).toISOString(),
            ...(meetingUrl.trim()
              ? ({ meeting_url: meetingUrl.trim() } as Record<string, unknown>)
              : ({ meeting_url: null } as Record<string, unknown>)),
            ...(duration ? ({ duration_minutes: duration } as Record<string, unknown>) : {}),
          } as never,
        },
      }),
    onSuccess: () => {
      toast.success("Live atualizada");
      qc.invalidateQueries({ queryKey: ["teacher-calendar"] });
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pending = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#0B1410] border-white/10 text-white max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-emerald-300" /> {editing ? "Editar live" : "Nova live"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Título *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Aula ao vivo — Redação" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Matéria</Label>
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Biologia" />
            </div>
            <div>
              <Label>Duração (min)</Label>
              <Input
                type="number"
                min={5}
                max={600}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value) || 0)}
              />
            </div>
          </div>
          <div>
            <Label>Data e hora</Label>
            <Input type="datetime-local" value={scheduled} onChange={(e) => setScheduled(e.target.value)} />
          </div>
          <div>
            <Label className="flex items-center gap-1"><LinkIcon className="w-3 h-3" /> Link de acesso</Label>
            <Input
              type="url"
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              placeholder="https://meet.google.com/... ou https://zoom.us/j/..."
            />
            <p className="text-[11px] text-white/40 mt-1">
              Cole o link do Meet, Zoom, YouTube Live ou da sala interna PROVAZ.
            </p>
          </div>
          <div>
            <Label>Descrição</Label>
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold"
            onClick={() => (editing ? update.mutate() : create.mutate())}
            disabled={!title.trim() || pending}
          >
            {pending ? "Salvando…" : editing ? "Salvar" : "Agendar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// silence unused
void CalendarIcon;
