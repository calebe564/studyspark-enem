import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  FileText,
  Link as LinkIcon,
  Loader2,
  Trash2,
  Upload,
  Video as VideoIcon,
  Play,
  Download,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  addLessonMaterial,
  attachLessonVideo,
  createLessonUploadUrl,
  deleteLessonMaterial,
  getLessonAssetUrl,
  getMyLesson,
  listLessonMaterials,
  removeLessonVideo,
} from "@/lib/teacher-studio.functions";
import { updateMyLesson } from "@/lib/teacher-courses.functions";

export const Route = createFileRoute("/dashboard-professor/aula/$lessonId")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Editor de aula · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <Editor />
      </TeacherLayout>
    </RoleGuard>
  );
}

function Editor() {
  const { lessonId } = Route.useParams();
  const qc = useQueryClient();
  const getLesson = useServerFn(getMyLesson);
  const listMats = useServerFn(listLessonMaterials);

  const lessonQ = useQuery({
    queryKey: ["studio-lesson", lessonId],
    queryFn: () => getLesson({ data: { lessonId } }),
  });
  const matsQ = useQuery({
    queryKey: ["studio-materials", lessonId],
    queryFn: () => listMats({ data: { lessonId } }),
  });

  if (lessonQ.isLoading) {
    return (
      <div className="flex items-center gap-2 text-white/60 p-6">
        <Loader2 className="w-4 h-4 animate-spin" /> Carregando aula…
      </div>
    );
  }
  if (lessonQ.error || !lessonQ.data) {
    return (
      <div className="p-6 text-red-400">
        Não foi possível carregar a aula. <Link to="/dashboard-professor/cursos" className="underline">Voltar</Link>
      </div>
    );
  }

  const { lesson, course } = lessonQ.data;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-5xl">
      <div className="flex items-center gap-2 text-sm text-white/60">
        <Link
          to="/dashboard-professor/cursos/$id"
          params={{ id: course.id }}
          className="inline-flex items-center gap-1 hover:text-cyan-300"
        >
          <ArrowLeft className="w-4 h-4" /> {course.title}
        </Link>
      </div>

      <LessonMetaForm
        lessonId={lesson.id}
        courseId={course.id}
        initialTitle={lesson.title}
        initialDescription={lesson.description ?? ""}
        initialPublished={!!lesson.is_published}
      />

      <VideoPanel
        lessonId={lesson.id}
        courseId={course.id}
        videoPath={lesson.video_url}
        durationSeconds={lesson.duration_seconds}
        onChanged={() => qc.invalidateQueries({ queryKey: ["studio-lesson", lessonId] })}
      />

      <MaterialsPanel
        lessonId={lesson.id}
        materials={matsQ.data?.materials ?? []}
        loading={matsQ.isLoading}
        onChanged={() => qc.invalidateQueries({ queryKey: ["studio-materials", lessonId] })}
      />
    </div>
  );
}

// ---------- Meta ----------
function LessonMetaForm({
  lessonId,
  courseId,
  initialTitle,
  initialDescription,
  initialPublished,
}: {
  lessonId: string;
  courseId: string;
  initialTitle: string;
  initialDescription: string;
  initialPublished: boolean;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [published, setPublished] = useState(initialPublished);
  const qc = useQueryClient();
  const update = useServerFn(updateMyLesson);
  const mut = useMutation({
    mutationFn: () =>
      update({
        data: {
          id: lessonId,
          title: title.trim(),
          description: description.trim() || null,
          is_published: published,
        },
      }),
    onSuccess: () => {
      toast.success("Aula salva");
      qc.invalidateQueries({ queryKey: ["studio-lesson", lessonId] });
      qc.invalidateQueries({ queryKey: ["my-course-tree", courseId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4 md:p-5 space-y-3">
      <h2 className="text-lg font-semibold">Detalhes da aula</h2>
      <div className="grid gap-3">
        <label className="text-xs text-white/60">Título</label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
        <label className="text-xs text-white/60">Descrição</label>
        <Textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={4000}
          placeholder="O que os alunos vão aprender nesta aula?"
        />
        <label className="inline-flex items-center gap-2 text-sm text-white/70">
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
            className="accent-cyan-400"
          />
          Publicada para alunos
        </label>
        <div className="flex justify-end">
          <Button onClick={() => mut.mutate()} disabled={mut.isPending || !title.trim()}>
            {mut.isPending ? "Salvando…" : "Salvar alterações"}
          </Button>
        </div>
      </div>
    </section>
  );
}

// ---------- Video ----------
function VideoPanel({
  lessonId,
  courseId: _courseId,
  videoPath,
  durationSeconds,
  onChanged,
}: {
  lessonId: string;
  courseId: string;
  videoPath: string | null;
  durationSeconds: number;
  onChanged: () => void;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const createUpload = useServerFn(createLessonUploadUrl);
  const attach = useServerFn(attachLessonVideo);
  const remove = useServerFn(removeLessonVideo);
  const getAsset = useServerFn(getLessonAssetUrl);

  useEffect(() => {
    let cancelled = false;
    setPreviewUrl(null);
    if (!videoPath) return;
    getAsset({ data: { lessonId, path: videoPath } })
      .then((r) => !cancelled && setPreviewUrl(r.url))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [videoPath, lessonId, getAsset]);

  async function handleFile(file: File) {
    setUploading(true);
    setProgress(0);
    try {
      const signed = await createUpload({
        data: {
          lessonId,
          filename: file.name,
          kind: "video",
          contentType: file.type || "video/mp4",
          sizeBytes: file.size,
        },
      });

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", signed.signedUrl);
        xhr.setRequestHeader("Content-Type", file.type || "video/mp4");
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onload = () =>
          xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload falhou (${xhr.status})`));
        xhr.onerror = () => reject(new Error("Erro de rede no upload"));
        xhr.send(file);
      });

      // detectar duração
      const duration = await tryReadDuration(file);
      await attach({
        data: { lessonId, path: signed.path, durationSeconds: duration ?? undefined },
      });
      toast.success("Vídeo enviado");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha no upload");
    } finally {
      setUploading(false);
      setProgress(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const removeMut = useMutation({
    mutationFn: () => remove({ data: { lessonId } }),
    onSuccess: () => {
      toast.success("Vídeo removido");
      onChanged();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4 md:p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <VideoIcon className="w-5 h-5 text-cyan-400" /> Vídeo principal
        </h2>
        {durationSeconds > 0 && (
          <span className="text-xs text-white/50">{formatDuration(durationSeconds)}</span>
        )}
      </div>

      {videoPath ? (
        <div className="space-y-3">
          {previewUrl ? (
            <video
              key={previewUrl}
              src={previewUrl}
              controls
              className="w-full rounded-lg bg-black aspect-video"
            />
          ) : (
            <div className="aspect-video rounded-lg bg-black/40 grid place-items-center text-white/40">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          )}
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()} disabled={uploading}>
              <Upload className="w-4 h-4 mr-1" /> Substituir vídeo
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-red-400 hover:text-red-300"
              onClick={() => {
                if (confirm("Remover o vídeo desta aula?")) removeMut.mutate();
              }}
              disabled={removeMut.isPending}
            >
              <Trash2 className="w-4 h-4 mr-1" /> Remover
            </Button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => fileInput.current?.click()}
          disabled={uploading}
          className="w-full aspect-video rounded-lg border-2 border-dashed border-white/10 hover:border-cyan-400/40 hover:bg-cyan-400/5 transition-colors grid place-items-center text-white/60"
        >
          <div className="flex flex-col items-center gap-2">
            <Upload className="w-8 h-8" />
            <div className="text-sm font-medium">Enviar vídeo da aula</div>
            <div className="text-xs text-white/40">MP4, MOV ou WEBM · até 500MB</div>
          </div>
        </button>
      )}

      {uploading && progress !== null && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-white/60">
            <span>Enviando vídeo…</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <input
        ref={fileInput}
        type="file"
        accept="video/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />
    </section>
  );
}

async function tryReadDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    try {
      const url = URL.createObjectURL(file);
      const v = document.createElement("video");
      v.preload = "metadata";
      v.src = url;
      v.onloadedmetadata = () => {
        const d = Math.round(v.duration);
        URL.revokeObjectURL(url);
        resolve(Number.isFinite(d) ? d : null);
      };
      v.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
}

function formatDuration(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0
    ? `${h}h ${String(m).padStart(2, "0")}m`
    : `${m}:${String(sec).padStart(2, "0")}`;
}

// ---------- Materials ----------
type Material = {
  id: string;
  title: string;
  kind: string;
  file_url: string | null;
  external_url: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
};

function MaterialsPanel({
  lessonId,
  materials,
  loading,
  onChanged,
}: {
  lessonId: string;
  materials: Material[];
  loading: boolean;
  onChanged: () => void;
}) {
  const [showLink, setShowLink] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  const createUpload = useServerFn(createLessonUploadUrl);
  const add = useServerFn(addLessonMaterial);
  const del = useServerFn(deleteLessonMaterial);
  const getAsset = useServerFn(getLessonAssetUrl);

  async function handleFile(file: File) {
    setUploading(true);
    setProgress(0);
    try {
      const kindGuess: "pdf" | "extra" =
        file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf") ? "pdf" : "extra";
      const signed = await createUpload({
        data: {
          lessonId,
          filename: file.name,
          kind: "material",
          contentType: file.type || "application/octet-stream",
          sizeBytes: file.size,
        },
      });
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", signed.signedUrl);
        xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onload = () =>
          xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload falhou (${xhr.status})`));
        xhr.onerror = () => reject(new Error("Erro de rede"));
        xhr.send(file);
      });
      await add({
        data: {
          lessonId,
          title: file.name,
          kind: kindGuess,
          path: signed.path,
          mimeType: file.type || null,
          sizeBytes: file.size,
        },
      });
      toast.success("Material anexado");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao anexar");
    } finally {
      setUploading(false);
      setProgress(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { materialId: id } }),
    onSuccess: () => {
      toast.success("Material removido");
      onChanged();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function openMaterial(m: Material) {
    try {
      if (m.external_url) {
        window.open(m.external_url, "_blank");
        return;
      }
      if (m.file_url) {
        const { url } = await getAsset({ data: { lessonId, path: m.file_url } });
        window.open(url, "_blank");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao abrir");
    }
  }

  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4 md:p-5 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <FileText className="w-5 h-5 text-violet-400" /> Materiais anexos
        </h2>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => fileInput.current?.click()} disabled={uploading}>
            <Upload className="w-4 h-4 mr-1" /> Anexar arquivo
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setShowLink((v) => !v)}>
            <LinkIcon className="w-4 h-4 mr-1" /> Adicionar link
          </Button>
        </div>
      </div>

      {showLink && (
        <AddLinkForm
          lessonId={lessonId}
          onDone={() => {
            setShowLink(false);
            onChanged();
          }}
        />
      )}

      {uploading && progress !== null && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-white/60">
            <span>Enviando arquivo…</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-400 to-fuchsia-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-white/50 text-sm flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando materiais…
        </div>
      ) : materials.length === 0 ? (
        <div className="text-sm text-white/40 border border-dashed border-white/10 rounded-lg p-6 text-center">
          Nenhum material ainda. Anexe PDFs, slides ou links de apoio.
        </div>
      ) : (
        <ul className="divide-y divide-white/5 rounded-lg border border-white/5">
          {materials.map((m) => (
            <li key={m.id} className="flex items-center gap-3 p-3">
              <div className="w-8 h-8 rounded-md bg-violet-500/10 border border-violet-500/20 grid place-items-center text-violet-300">
                {m.external_url ? <LinkIcon className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm text-white truncate">{m.title}</div>
                <div className="text-xs text-white/40">
                  {m.kind.toUpperCase()} · {formatBytes(m.file_size_bytes)}
                </div>
              </div>
              <Button size="icon" variant="ghost" onClick={() => openMaterial(m)} className="h-8 w-8">
                {m.external_url ? <Play className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-red-400 hover:text-red-300"
                onClick={() => {
                  if (confirm(`Remover "${m.title}"?`)) delMut.mutate(m.id);
                }}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={fileInput}
        type="file"
        accept="application/pdf,image/*,application/zip,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />
    </section>
  );
}

function AddLinkForm({ lessonId, onDone }: { lessonId: string; onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const add = useServerFn(addLessonMaterial);
  const mut = useMutation({
    mutationFn: () =>
      add({ data: { lessonId, title: title.trim(), kind: "link", externalUrl: url.trim() } }),
    onSuccess: () => {
      toast.success("Link adicionado");
      setTitle("");
      setUrl("");
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="grid gap-2 md:grid-cols-[1fr_1.5fr_auto] p-3 rounded-lg bg-white/[0.02] border border-white/5">
      <Input placeholder="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Input placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
      <Button
        onClick={() => mut.mutate()}
        disabled={mut.isPending || !title.trim() || !url.trim()}
      >
        Adicionar
      </Button>
    </div>
  );
}

function formatBytes(bytes: number | null | undefined) {
  if (!bytes) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n >= 10 ? 0 : 1)} ${units[i]}`;
}

// silence unused import lint
void supabase;
