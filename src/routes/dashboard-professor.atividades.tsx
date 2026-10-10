import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Loader2, Trash2, Pencil, Users, ExternalLink, Upload, ClipboardCheck, X } from "lucide-react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { supabase } from "@/integrations/supabase/client";
import {
  listTeacherActivities, saveActivity, deleteActivity, createActivityUploadUrl,
  listActivitySubmissions, gradeSubmission, getActivityFileUrl,
} from "@/lib/activities.functions";
import { KIND_META, type ActivityKind, formatDateTime } from "@/components/activities/ActivityMedia";

export const Route = createFileRoute("/dashboard-professor/atividades")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Atividades · PROVAZ" },
      { name: "description", content: "Publique vídeos, lives no Google Meet, arquivos e tarefas para seus alunos." },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type Activity = Awaited<ReturnType<typeof listTeacherActivities>>["activities"][number];

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <ActivitiesView />
      </TeacherLayout>
    </RoleGuard>
  );
}

const AUDIENCE_LABEL = { classes: "Turmas escolhidas", premium: "Alunos Premium", all: "Todos os alunos" } as const;

function ActivitiesView() {
  const qc = useQueryClient();
  const fetchList = useServerFn(listTeacherActivities);
  const runDelete = useServerFn(deleteActivity);
  const [editing, setEditing] = useState<Activity | "new" | null>(null);
  const [reviewing, setReviewing] = useState<Activity | null>(null);
  const [filter, setFilter] = useState<ActivityKind | "all">("all");

  const q = useQuery({ queryKey: ["teacher-activities"], queryFn: () => fetchList() });
  const list = (q.data?.activities ?? []).filter((a) => filter === "all" || a.kind === filter);

  const del = useMutation({
    mutationFn: (id: string) => runDelete({ data: { id } }),
    onSuccess: () => { toast.success("Atividade removida"); qc.invalidateQueries({ queryKey: ["teacher-activities"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="p-6 md:p-8 space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-[10px] tracking-[0.25em] text-amber-300 font-bold">SALA DE AULA</div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2 mt-1">
            <ClipboardCheck className="w-6 h-6 text-amber-300" /> Atividades
          </h1>
          <p className="text-sm text-white/50 mt-1">Vídeos, lives no Google Meet, arquivos e tarefas com entrega.</p>
        </div>
        <button onClick={() => setEditing("new")}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-amber-500 text-black font-semibold text-sm hover:bg-amber-400">
          <Plus className="w-4 h-4" /> Nova atividade
        </button>
      </header>

      <div className="flex gap-2 flex-wrap">
        {(["all", "video", "live", "file", "assignment"] as const).map((k) => (
          <button key={k} onClick={() => setFilter(k)}
            className={`h-8 px-3 rounded-full text-xs border ${filter === k ? "bg-amber-500/20 border-amber-400/40 text-amber-200" : "border-white/10 text-white/60 hover:bg-white/5"}`}>
            {k === "all" ? "Todas" : KIND_META[k].label}
          </button>
        ))}
      </div>

      {q.isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-white/40" /></div>
      ) : list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-sm text-white/50">
          Nenhuma atividade ainda. Clique em <b>Nova atividade</b> para publicar a primeira.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((a) => {
            const meta = KIND_META[a.kind as ActivityKind];
            const Icon = meta.icon;
            const c = q.data?.counts[a.id];
            return (
              <div key={a.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
                    <Icon className="w-4 h-4" /> {meta.label}
                    {!a.is_published && <span className="text-white/40">· Rascunho</span>}
                  </div>
                  <div className="flex gap-1">
                    <button aria-label="Editar" onClick={() => setEditing(a)} className="p-1.5 rounded hover:bg-white/10"><Pencil className="w-4 h-4" /></button>
                    <button aria-label="Excluir" onClick={() => confirm("Excluir esta atividade?") && del.mutate(a.id)} className="p-1.5 rounded hover:bg-white/10 text-red-300"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
                <h3 className="font-semibold">{a.title}</h3>
                {a.description && <p className="text-sm text-white/60 line-clamp-2">{a.description}</p>}
                <div className="text-xs text-white/50 flex flex-wrap gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" /> {AUDIENCE_LABEL[a.audience as keyof typeof AUDIENCE_LABEL]}</span>
                  {a.starts_at && <span>Live: {formatDateTime(a.starts_at)}</span>}
                  {a.due_at && <span>Prazo: {formatDateTime(a.due_at)}</span>}
                  {a.meet_url && <a href={a.meet_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-amber-300">Abrir Meet <ExternalLink className="w-3 h-3" /></a>}
                </div>
                {a.kind === "assignment" && (
                  <button onClick={() => setReviewing(a)} className="text-xs font-semibold text-amber-300 hover:underline">
                    {c?.total ?? 0} entrega(s){c?.pending ? ` · ${c.pending} para corrigir` : ""} →
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <ActivityForm
          initial={editing === "new" ? null : editing}
          classes={q.data?.classes ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); qc.invalidateQueries({ queryKey: ["teacher-activities"] }); }}
        />
      )}
      {reviewing && <SubmissionsPanel activity={reviewing} onClose={() => { setReviewing(null); qc.invalidateQueries({ queryKey: ["teacher-activities"] }); }} />}
    </div>
  );
}

const inputCls = "w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-amber-400/40";
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><div className="text-xs text-white/60 mb-1">{label}</div>{children}</label>;
}

function ActivityForm({ initial, classes, onClose, onSaved }: {
  initial: Activity | null; classes: { id: string; name: string }[]; onClose: () => void; onSaved: () => void;
}) {
  const runSave = useServerFn(saveActivity);
  const runUploadUrl = useServerFn(createActivityUploadUrl);
  const [kind, setKind] = useState<ActivityKind>((initial?.kind as ActivityKind) ?? "video");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [subject, setSubject] = useState(initial?.subject ?? "");
  const [videoUrl, setVideoUrl] = useState(initial?.video_url ?? "");
  const [thumb, setThumb] = useState(initial?.thumbnail_url ?? "");
  const [duration, setDuration] = useState(initial?.duration_minutes?.toString() ?? "");
  const [meetUrl, setMeetUrl] = useState(initial?.meet_url ?? "");
  const [startsAt, setStartsAt] = useState(toLocal(initial?.starts_at ?? null));
  const [dueAt, setDueAt] = useState(toLocal(initial?.due_at ?? null));
  const [maxScore, setMaxScore] = useState(initial?.max_score?.toString() ?? "");
  const [audience, setAudience] = useState<"classes" | "premium" | "all">((initial?.audience as "classes") ?? "classes");
  const [classIds, setClassIds] = useState<string[]>(initial?.class_ids ?? []);
  const [published, setPublished] = useState(initial?.is_published ?? true);
  const [file, setFile] = useState<File | null>(null);
  const [videoSource, setVideoSource] = useState<"link" | "upload">(initial?.file_path && !initial?.video_url ? "upload" : "link");
  const [busy, setBusy] = useState(false);

  const needsFile = kind === "file" || kind === "assignment" || (kind === "video" && videoSource === "upload");

  async function submit() {
    setBusy(true);
    try {
      let fileInfo: { filePath: string | null; fileName: string | null; fileMime: string | null; fileSize: number | null } = {
        filePath: initial?.file_path ?? null, fileName: initial?.file_name ?? null, fileMime: initial?.file_mime ?? null, fileSize: initial?.file_size ?? null,
      };
      if (file && needsFile) {
        const { path, token, bucket } = await runUploadUrl({ data: { filename: file.name, sizeBytes: file.size } });
        const { error } = await supabase.storage.from(bucket).uploadToSignedUrl(path, token, file, { contentType: file.type || "application/octet-stream" });
        if (error) throw error;
        fileInfo = { filePath: path, fileName: file.name, fileMime: file.type || null, fileSize: file.size };
      }
      if (!needsFile) fileInfo = { filePath: null, fileName: null, fileMime: null, fileSize: null };
      await runSave({
        data: {
          id: initial?.id, kind, title, description, subject: subject || null,
          videoUrl: kind === "video" && videoSource === "link" ? videoUrl || null : null,
          thumbnailUrl: thumb || null,
          durationMinutes: duration ? Number(duration) : null,
          meetUrl: meetUrl || null,
          startsAt: fromLocal(startsAt), dueAt: fromLocal(dueAt),
          maxScore: maxScore ? Number(maxScore) : null,
          ...fileInfo, audience, classIds, isPublished: published,
        },
      });
      toast.success(initial ? "Atividade atualizada" : "Atividade publicada");
      onSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao salvar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-neutral-950 border border-white/10 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-display font-bold">{initial ? "Editar atividade" : "Nova atividade"}</h3>
          <button aria-label="Fechar" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {(Object.keys(KIND_META) as ActivityKind[]).map((k) => {
            const Icon = KIND_META[k].icon;
            return (
              <button key={k} type="button" onClick={() => setKind(k)}
                className={`rounded-lg border p-2 text-xs flex flex-col items-center gap-1 ${kind === k ? "border-amber-400/60 bg-amber-500/10 text-amber-200" : "border-white/10 text-white/60"}`}>
                <Icon className="w-4 h-4" /> {KIND_META[k].label}
              </button>
            );
          })}
        </div>
        <Field label="Título *"><input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} maxLength={160} /></Field>
        <Field label={kind === "video" ? "Descrição * (o que o aluno vai aprender, tópicos, links úteis)" : "Descrição / instruções"}>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={5000}
            className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-amber-400/40" />
        </Field>
        <Field label="Matéria"><input value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls} placeholder="Ex.: Matemática" /></Field>

        {kind === "video" && (
          <>
            <div className="flex gap-2 text-xs">
              {(["link", "upload"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setVideoSource(s)}
                  className={`h-8 px-3 rounded-full border ${videoSource === s ? "border-amber-400/60 text-amber-200" : "border-white/10 text-white/60"}`}>
                  {s === "link" ? "Link (YouTube, Vimeo...)" : "Enviar arquivo de vídeo"}
                </button>
              ))}
            </div>
            {videoSource === "link" && <Field label="Link do vídeo *"><input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} className={inputCls} placeholder="https://youtube.com/watch?v=..." /></Field>}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Duração (minutos)"><input type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} className={inputCls} /></Field>
              <Field label="Link da capa (opcional)"><input value={thumb} onChange={(e) => setThumb(e.target.value)} className={inputCls} placeholder="https://..." /></Field>
            </div>
          </>
        )}

        {kind === "live" && (
          <>
            <Field label="Link do Google Meet *"><input value={meetUrl} onChange={(e) => setMeetUrl(e.target.value)} className={inputCls} placeholder="https://meet.google.com/abc-defg-hij" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Data e horário *"><input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={inputCls} /></Field>
              <Field label="Duração (minutos)"><input type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} className={inputCls} /></Field>
            </div>
          </>
        )}

        {kind === "assignment" && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Prazo de entrega"><input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className={inputCls} /></Field>
            <Field label="Nota máxima"><input type="number" min={0} value={maxScore} onChange={(e) => setMaxScore(e.target.value)} className={inputCls} placeholder="10" /></Field>
          </div>
        )}

        {needsFile && (
          <Field label={kind === "assignment" ? "Arquivo de apoio (opcional)" : "Arquivo *"}>
            <label className="flex items-center gap-2 h-10 px-3 rounded-lg bg-white/5 border border-dashed border-white/15 text-sm cursor-pointer">
              <Upload className="w-4 h-4" />
              <span className="truncate">{file?.name ?? initial?.file_name ?? "Escolher arquivo"}</span>
              <input type="file" className="hidden" accept={kind === "video" ? "video/*" : undefined} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
          </Field>
        )}

        <Field label="Quem pode ver">
          <select value={audience} onChange={(e) => setAudience(e.target.value as typeof audience)} className={inputCls}>
            <option value="classes">Alunos das turmas escolhidas</option>
            <option value="premium">Todos os alunos Premium</option>
            <option value="all">Todos os alunos</option>
          </select>
        </Field>
        {audience === "classes" && (
          <div className="space-y-1">
            {classes.length === 0 && <p className="text-xs text-white/50">Você ainda não tem turmas. Crie uma em Turmas.</p>}
            {classes.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={classIds.includes(c.id)}
                  onChange={(e) => setClassIds((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id)))} />
                {c.name}
              </label>
            ))}
          </div>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Publicar agora (desmarque para salvar como rascunho)
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="h-10 px-4 rounded-lg border border-white/10 text-sm">Cancelar</button>
          <button disabled={busy} onClick={submit} className="h-10 px-4 rounded-lg bg-amber-500 text-black font-semibold text-sm disabled:opacity-50 inline-flex items-center gap-2">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Salvar
          </button>
        </div>
      </div>
    </div>
  );
}

function SubmissionsPanel({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const qc = useQueryClient();
  const fetchSubs = useServerFn(listActivitySubmissions);
  const runGrade = useServerFn(gradeSubmission);
  const runUrl = useServerFn(getActivityFileUrl);
  const q = useQuery({ queryKey: ["activity-subs", activity.id], queryFn: () => fetchSubs({ data: { activityId: activity.id } }) });
  const [drafts, setDrafts] = useState<Record<string, { score: string; feedback: string }>>({});

  const grade = useMutation({
    mutationFn: (id: string) => {
      const d = drafts[id] ?? { score: "", feedback: "" };
      return runGrade({ data: { submissionId: id, score: d.score ? Number(d.score) : null, feedback: d.feedback || null } });
    },
    onSuccess: () => { toast.success("Correção salva"); qc.invalidateQueries({ queryKey: ["activity-subs", activity.id] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-neutral-950 border border-white/10 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-display font-bold">Entregas · {activity.title}</h3>
          <button aria-label="Fechar" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        {q.isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (q.data?.submissions ?? []).length === 0 ? (
          <p className="text-sm text-white/50">Nenhum aluno entregou ainda.</p>
        ) : q.data!.submissions.map((s) => {
          const d = drafts[s.id] ?? { score: s.score?.toString() ?? "", feedback: s.feedback ?? "" };
          return (
            <div key={s.id} className="rounded-xl border border-white/10 p-3 space-y-2">
              <div className="flex justify-between text-sm">
                <b>{s.student_name}</b>
                <span className="text-white/50 text-xs">{formatDateTime(s.submitted_at)} · {s.status === "graded" ? "Corrigida" : "Aguardando correção"}</span>
              </div>
              {s.content && <p className="text-sm whitespace-pre-wrap text-white/80">{s.content}</p>}
              {s.file_path && (
                <button onClick={async () => { const { url } = await runUrl({ data: { activityId: activity.id, submissionId: s.id } }); window.open(url, "_blank", "noopener,noreferrer"); }}
                  className="text-xs text-amber-300 inline-flex items-center gap-1">{s.file_name ?? "Arquivo"} <ExternalLink className="w-3 h-3" /></button>
              )}
              <div className="grid grid-cols-[100px_1fr_auto] gap-2">
                <input type="number" placeholder={`Nota${activity.max_score ? ` /${activity.max_score}` : ""}`} value={d.score}
                  onChange={(e) => setDrafts((p) => ({ ...p, [s.id]: { ...d, score: e.target.value } }))} className={inputCls} />
                <input placeholder="Comentário para o aluno" value={d.feedback}
                  onChange={(e) => setDrafts((p) => ({ ...p, [s.id]: { ...d, feedback: e.target.value } }))} className={inputCls} />
                <button onClick={() => { setDrafts((p) => ({ ...p, [s.id]: d })); grade.mutate(s.id); }}
                  className="h-10 px-3 rounded-lg bg-amber-500 text-black text-sm font-semibold">Salvar</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
