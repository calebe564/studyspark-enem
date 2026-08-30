import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Radio, Upload, Trash2, ExternalLink, Video } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  createLesson,
  listLessons,
  deleteLesson,
  updateLesson,
  getRecordingUploadUrl,
  finalizeRecording,
  type LessonLive,
} from "@/lib/lives.functions";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";

export const Route = createFileRoute("/dashboard-professor/lives")({
  component: () => (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <Page />
    </RoleGuard>
  ),
  head: () => ({
    meta: [{ title: "Minhas lives · Professor" }, { name: "robots", content: "noindex,nofollow" }],
  }),
});

function Page() {
  const fn = useServerFn(listLessons);
  const { data, isLoading } = useQuery({
    queryKey: ["my-lives"],
    queryFn: () => fn({ data: { mine: true } }),
  });

  return (
    <TeacherLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4 sm:flex sm:flex-wrap sm:justify-between">
          <div className="min-w-0">
            <div className="text-[11px] tracking-[0.25em] text-fuchsia-400 font-bold">
              PROFESSOR
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold mt-1">Minhas lives</h1>
            <p className="text-sm text-white/50 mt-1">
              Agende lives, faça upload de gravações e gere resumos com IA.
            </p>
          </div>
          <CreateDialog />
        </header>

        {isLoading ? (
          <div className="text-white/40">Carregando…</div>
        ) : !data || data.length === 0 ? (
          <div className="p-10 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
            <Video className="w-10 h-10 mx-auto text-fuchsia-400" />
            <div className="font-semibold mt-3">Nenhuma aula ainda</div>
            <div className="text-sm text-white/50 mt-1">Crie sua primeira live.</div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.map((l) => (
              <Card key={l.id} l={l} />
            ))}
          </div>
        )}
      </div>
    </TeacherLayout>
  );
}

function Card({ l }: { l: LessonLive }) {
  const qc = useQueryClient();
  const del = useServerFn(deleteLesson);
  const update = useServerFn(updateLesson);
  const [editingUrl, setEditingUrl] = useState(false);
  const [urlDraft, setUrlDraft] = useState(l.meeting_url ?? "");
  const m = useMutation({
    mutationFn: () => del({ data: { id: l.id } }),
    onSuccess: () => {
      toast.success("Removida");
      qc.invalidateQueries({ queryKey: ["my-lives"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const saveUrl = useMutation({
    mutationFn: () =>
      update({ data: { id: l.id, patch: { meeting_url: urlDraft.trim() || null } } }),
    onSuccess: () => {
      toast.success("Link salvo");
      setEditingUrl(false);
      qc.invalidateQueries({ queryKey: ["my-lives"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-white/20 transition space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-widest text-white/50">{l.status}</span>
        <button
          onClick={() => {
            if (confirm("Apagar?")) m.mutate();
          }}
          className="text-white/40 hover:text-rose-300"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      <div className="font-semibold">{l.title}</div>
      <div className="text-[11px] text-white/40">
        {new Date(l.scheduled_at).toLocaleString("pt-BR", {
          dateStyle: "short",
          timeStyle: "short",
        })}
      </div>
      {editingUrl ? (
        <div className="space-y-1.5">
          <Input
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://meet.google.com/..."
            className="h-8 text-xs"
          />
          <div className="flex gap-1.5">
            <Button
              size="sm"
              className="h-7 text-xs"
              onClick={() => saveUrl.mutate()}
              disabled={saveUrl.isPending}
            >
              Salvar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs"
              onClick={() => setEditingUrl(false)}
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setEditingUrl(true)}
          className="text-[11px] text-white/40 hover:text-white/70 flex items-center gap-1 truncate w-full text-left"
        >
          {l.meeting_url ? `Link: ${l.meeting_url}` : "+ Adicionar link da transmissão"}
        </button>
      )}
      <div className="flex gap-2 pt-1">
        <Button asChild size="sm" variant="secondary" className="flex-1">
          <Link to="/lives/$id" params={{ id: l.id }}>
            <ExternalLink className="w-3 h-3 mr-1" /> Abrir
          </Link>
        </Button>
        <UploadButton lesson={l} />
      </div>
    </div>
  );
}

function UploadButton({ lesson }: { lesson: LessonLive }) {
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const getUrl = useServerFn(getRecordingUploadUrl);
  const finalize = useServerFn(finalizeRecording);

  async function handleFile(file: File) {
    if (!/\.(mp4|webm|mov|m4a|mp3|wav|ogg)$/i.test(file.name)) {
      toast.error("Use mp4/webm/mov/m4a/mp3/wav/ogg");
      return;
    }
    setBusy(true);
    try {
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const { path, token } = await getUrl({ data: { lesson_id: lesson.id, filename: safe } });
      const { error } = await supabase.storage
        .from("lesson-recordings")
        .uploadToSignedUrl(path, token, file, {
          contentType: file.type || "video/mp4",
        });
      if (error) throw error;
      await finalize({
        data: {
          lesson_id: lesson.id,
          recording_path: path,
          recording_mime: file.type || null,
          recording_size: file.size,
          mark_ended: true,
        },
      });
      toast.success("Gravação publicada");
      qc.invalidateQueries({ queryKey: ["my-lives"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha no upload");
    } finally {
      setBusy(false);
    }
  }

  return (
    <label className="inline-flex items-center justify-center px-3 h-9 text-xs rounded-md bg-fuchsia-500 hover:bg-fuchsia-400 text-black cursor-pointer font-medium">
      <Upload className="w-3.5 h-3.5 mr-1" />
      {busy ? "Enviando…" : "Gravação"}
      <input
        type="file"
        accept="video/*,audio/*"
        className="hidden"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.currentTarget.value = "";
        }}
      />
    </label>
  );
}

function CreateDialog() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [scheduled, setScheduled] = useState(() =>
    new Date(Date.now() + 30 * 60_000).toISOString().slice(0, 16),
  );
  const [meetingUrl, setMeetingUrl] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const qc = useQueryClient();
  const fn = useServerFn(createLesson);
  const m = useMutation({
    mutationFn: () =>
      fn({
        data: {
          title: title.trim(),
          subject: subject.trim() || null,
          description: description.trim() || null,
          scheduled_at: new Date(scheduled).toISOString(),
          is_public: isPublic,
          meeting_url: meetingUrl.trim() || null,
        },
      }),
    onSuccess: () => {
      toast.success("Live criada!");
      setOpen(false);
      setTitle("");
      setSubject("");
      setDescription("");
      setMeetingUrl("");
      qc.invalidateQueries({ queryKey: ["my-lives"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-fuchsia-500 hover:bg-fuchsia-400 text-black">
          <Plus className="w-4 h-4 mr-2" /> Nova live
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-[#0B1020] border-white/10 text-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-rose-400" /> Agendar live
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Título *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Matéria</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Biologia…"
              />
            </div>
            <div>
              <Label>Data e hora</Label>
              <Input
                type="datetime-local"
                value={scheduled}
                onChange={(e) => setScheduled(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label>Descrição</Label>
            <Textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <Label>Link da transmissão</Label>
            <Input
              type="url"
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              placeholder="https://meet.google.com/... ou link do YouTube Live/Zoom"
            />
            <p className="text-[11px] text-white/40 mt-1">
              Cole aqui o link da sua videochamada ou transmissão (Google Meet, Zoom, YouTube Live).
              O aluno vai ver um botão para entrar quando a live começar.
            </p>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-2">
            <div>
              <div className="text-sm font-medium">Visível para todos</div>
              <div className="text-[11px] text-white/50">
                Desative para restringir a uma turma específica (em breve).
              </div>
            </div>
            <Switch checked={isPublic} onCheckedChange={setIsPublic} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button
            className="bg-fuchsia-500 hover:bg-fuchsia-400 text-black"
            onClick={() => m.mutate()}
            disabled={!title.trim() || m.isPending}
          >
            {m.isPending ? "Criando…" : "Agendar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
