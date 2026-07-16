import { useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  FolderOpen, Upload, Link2, Trash2, Search, Loader2, FileText, Image as ImageIcon,
  Video, ExternalLink, Plus, Download,
} from "lucide-react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { supabase } from "@/integrations/supabase/client";
import {
  listMyFiles, createFileUploadUrl, createFile, deleteFile, getFileSignedUrl,
} from "@/lib/teacher-files.functions";

export const Route = createFileRoute("/dashboard-professor/arquivos")({
  component: Page,
  head: () => ({ meta: [{ title: "Arquivos · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

type TFile = {
  id: string; teacher_id: string; folder: string; title: string;
  description: string | null; kind: string; file_url: string | null;
  external_url: string | null; mime_type: string | null; size_bytes: number | null;
  tags: string[]; created_at: string;
};

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <FilesView />
      </TeacherLayout>
    </RoleGuard>
  );
}

function iconFor(kind: string, mime: string | null) {
  if (kind === "image" || (mime && mime.startsWith("image/"))) return ImageIcon;
  if (kind === "video" || (mime && mime.startsWith("video/"))) return Video;
  if (kind === "link") return Link2;
  return FileText;
}

function formatSize(n: number | null) {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function FilesView() {
  const qc = useQueryClient();
  const fetchList = useServerFn(listMyFiles);
  const runCreateUrl = useServerFn(createFileUploadUrl);
  const runCreate = useServerFn(createFile);
  const runDelete = useServerFn(deleteFile);
  const runSignedUrl = useServerFn(getFileSignedUrl);

  const [folder, setFolder] = useState<string>("todos");
  const [search, setSearch] = useState("");
  const [openUpload, setOpenUpload] = useState(false);
  const [openLink, setOpenLink] = useState(false);

  const q = useQuery({
    queryKey: ["teacher-files", folder, search],
    queryFn: () => fetchList({ data: { folder, search: search || undefined } }),
  });

  const files = (q.data?.files ?? []) as TFile[];
  const folders = q.data?.folders ?? {};
  const total = useMemo(() => Object.values(folders).reduce((a, b) => a + b, 0), [folders]);

  const delMut = useMutation({
    mutationFn: (id: string) => runDelete({ data: { id } }),
    onSuccess: () => { toast.success("Removido"); qc.invalidateQueries({ queryKey: ["teacher-files"] }); },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Falha"),
  });

  async function openFile(f: TFile) {
    const { url } = await runSignedUrl({ data: { id: f.id } });
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="p-6 md:p-8 space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-[10px] tracking-[0.25em] text-amber-300 font-bold">FERRAMENTAS</div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2 mt-1">
            <FolderOpen className="w-6 h-6 text-amber-300" /> Central de arquivos
          </h1>
          <p className="text-sm text-white/50 mt-1">
            Todos os PDFs, slides, imagens e vídeos que você usa nas aulas em um só lugar.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setOpenLink(true)}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-white/5 border border-white/10 text-sm hover:bg-white/10"
          >
            <Link2 className="w-4 h-4" /> Adicionar link
          </button>
          <button
            onClick={() => setOpenUpload(true)}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-amber-500 text-black font-semibold text-sm hover:bg-amber-400"
          >
            <Upload className="w-4 h-4" /> Enviar arquivo
          </button>
        </div>
      </header>

      <div className="grid grid-cols-12 gap-4">
        <aside className="col-span-12 lg:col-span-3 space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-white/40 font-bold mb-2 px-2">Pastas</div>
          <FolderChip label="Todos" count={total} active={folder === "todos"} onClick={() => setFolder("todos")} />
          {Object.entries(folders).sort().map(([f, n]) => (
            <FolderChip key={f} label={f} count={n} active={folder === f} onClick={() => setFolder(f)} />
          ))}
        </aside>

        <section className="col-span-12 lg:col-span-9 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título..."
              className="w-full h-10 pl-10 pr-3 rounded-lg bg-white/[0.03] border border-white/10 text-sm outline-none focus:border-amber-400/40"
            />
          </div>

          {q.isLoading ? (
            <div className="flex items-center justify-center py-16 text-white/40">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : files.length === 0 ? (
            <div className="border border-dashed border-white/10 rounded-2xl p-12 text-center bg-white/[0.02]">
              <FolderOpen className="w-8 h-8 text-white/30 mx-auto mb-3" />
              <div className="text-white/60 text-sm">Nenhum arquivo ainda</div>
              <button
                onClick={() => setOpenUpload(true)}
                className="mt-4 inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-amber-500 text-black font-semibold text-xs hover:bg-amber-400"
              >
                <Plus className="w-3.5 h-3.5" /> Enviar primeiro arquivo
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {files.map((f) => {
                const Icon = iconFor(f.kind, f.mime_type);
                return (
                  <div key={f.id} className="rounded-2xl bg-white/[0.03] border border-white/5 p-4 hover:bg-white/[0.05] transition group">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-400/20 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-amber-300" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{f.title}</div>
                        <div className="text-[11px] text-white/40 mt-0.5 flex items-center gap-1.5">
                          <span className="uppercase">{f.folder}</span>
                          <span>·</span>
                          <span>{formatSize(f.size_bytes)}</span>
                        </div>
                      </div>
                    </div>
                    {f.description && (
                      <div className="text-xs text-white/60 mt-2 line-clamp-2">{f.description}</div>
                    )}
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/5">
                      <button
                        onClick={() => openFile(f)}
                        className="text-xs text-amber-300 hover:text-amber-200 inline-flex items-center gap-1"
                      >
                        {f.external_url ? <ExternalLink className="w-3 h-3" /> : <Download className="w-3 h-3" />}
                        Abrir
                      </button>
                      <button
                        onClick={() => { if (confirm("Excluir este arquivo?")) delMut.mutate(f.id); }}
                        className="text-xs text-white/40 hover:text-rose-300 inline-flex items-center gap-1"
                        disabled={delMut.isPending}
                      >
                        <Trash2 className="w-3 h-3" /> Excluir
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {openUpload && (
        <UploadDialog
          onClose={() => setOpenUpload(false)}
          onCreated={() => { setOpenUpload(false); qc.invalidateQueries({ queryKey: ["teacher-files"] }); }}
          runCreateUrl={runCreateUrl}
          runCreate={runCreate}
        />
      )}
      {openLink && (
        <LinkDialog
          onClose={() => setOpenLink(false)}
          onCreated={() => { setOpenLink(false); qc.invalidateQueries({ queryKey: ["teacher-files"] }); }}
          runCreate={runCreate}
        />
      )}
    </div>
  );
}

function FolderChip({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition ${
        active ? "bg-amber-500/10 border border-amber-400/30 text-white" : "bg-white/[0.02] border border-white/5 text-white/70 hover:bg-white/[0.05]"
      }`}
    >
      <span className="flex items-center gap-2 capitalize">
        <FolderOpen className="w-3.5 h-3.5 opacity-60" /> {label}
      </span>
      <span className="text-[11px] text-white/40">{count}</span>
    </button>
  );
}

function UploadDialog({
  onClose, onCreated, runCreateUrl, runCreate,
}: {
  onClose: () => void; onCreated: () => void;
  runCreateUrl: ReturnType<typeof useServerFn<typeof createFileUploadUrl>>;
  runCreate: ReturnType<typeof useServerFn<typeof createFile>>;
}) {
  const [title, setTitle] = useState("");
  const [folder, setFolder] = useState("geral");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function kindFor(mime: string): "pdf" | "image" | "video" | "slide" | "file" {
    if (mime.startsWith("image/")) return "image";
    if (mime.startsWith("video/")) return "video";
    if (mime === "application/pdf") return "pdf";
    if (mime.includes("presentation")) return "slide";
    return "file";
  }

  async function submit() {
    if (!file || !title.trim()) return toast.error("Título e arquivo são obrigatórios");
    setBusy(true); setProgress(5);
    try {
      const { path, token, bucket } = await runCreateUrl({
        data: { filename: file.name, contentType: file.type || "application/octet-stream", sizeBytes: file.size },
      });
      setProgress(20);
      const { error: upErr } = await supabase.storage.from(bucket).uploadToSignedUrl(path, token, file, {
        contentType: file.type || "application/octet-stream",
      });
      if (upErr) throw upErr;
      setProgress(80);
      await runCreate({
        data: {
          title: title.trim(),
          description: description.trim() || null,
          folder: folder.trim() || "geral",
          kind: kindFor(file.type || ""),
          path,
          mimeType: file.type || null,
          sizeBytes: file.size,
        },
      });
      setProgress(100);
      toast.success("Arquivo enviado");
      onCreated();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha no upload");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl bg-neutral-950 border border-white/10 p-5">
        <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold mb-1">Enviar arquivo</div>
        <h3 className="text-lg font-display font-bold mb-4">Novo arquivo</h3>
        <div className="space-y-3">
          <label className="block">
            <div className="text-xs text-white/60 mb-1">Título</div>
            <input value={title} onChange={(e) => setTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-amber-400/40" />
          </label>
          <label className="block">
            <div className="text-xs text-white/60 mb-1">Pasta</div>
            <input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="geral"
              className="w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-amber-400/40" />
          </label>
          <label className="block">
            <div className="text-xs text-white/60 mb-1">Descrição (opcional)</div>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2}
              className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm outline-none focus:border-amber-400/40 resize-none" />
          </label>
          <div>
            <input ref={inputRef} type="file" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <button
              onClick={() => inputRef.current?.click()}
              className="w-full h-20 rounded-lg border border-dashed border-white/15 bg-white/[0.02] text-sm text-white/70 hover:bg-white/[0.05] flex flex-col items-center justify-center gap-1"
            >
              <Upload className="w-4 h-4" />
              {file ? <span className="truncate max-w-full px-4">{file.name}</span> : "Selecionar arquivo (até 200MB)"}
            </button>
          </div>
          {busy && (
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full bg-amber-400 transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>
        <div className="flex gap-2 mt-5">
          <button onClick={onClose} disabled={busy}
            className="flex-1 h-10 rounded-lg bg-white/5 border border-white/10 text-sm hover:bg-white/10">Cancelar</button>
          <button onClick={submit} disabled={busy}
            className="flex-1 h-10 rounded-lg bg-amber-500 text-black font-semibold text-sm hover:bg-amber-400 disabled:opacity-50 inline-flex items-center justify-center gap-2">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} Enviar
          </button>
        </div>
      </div>
    </div>
  );
}

function LinkDialog({
  onClose, onCreated, runCreate,
}: {
  onClose: () => void; onCreated: () => void;
  runCreate: ReturnType<typeof useServerFn<typeof createFile>>;
}) {
  const [title, setTitle] = useState("");
  const [folder, setFolder] = useState("geral");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!title.trim() || !url.trim()) return toast.error("Título e URL são obrigatórios");
    setBusy(true);
    try {
      await runCreate({
        data: {
          title: title.trim(),
          description: description.trim() || null,
          folder: folder.trim() || "geral",
          kind: "link",
          externalUrl: url.trim(),
        },
      });
      toast.success("Link adicionado");
      onCreated();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl bg-neutral-950 border border-white/10 p-5">
        <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold mb-1">Adicionar link</div>
        <h3 className="text-lg font-display font-bold mb-4">Novo link</h3>
        <div className="space-y-3">
          <label className="block">
            <div className="text-xs text-white/60 mb-1">Título</div>
            <input value={title} onChange={(e) => setTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-amber-400/40" />
          </label>
          <label className="block">
            <div className="text-xs text-white/60 mb-1">URL</div>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..."
              className="w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-amber-400/40" />
          </label>
          <label className="block">
            <div className="text-xs text-white/60 mb-1">Pasta</div>
            <input value={folder} onChange={(e) => setFolder(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-amber-400/40" />
          </label>
          <label className="block">
            <div className="text-xs text-white/60 mb-1">Descrição (opcional)</div>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2}
              className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm outline-none focus:border-amber-400/40 resize-none" />
          </label>
        </div>
        <div className="flex gap-2 mt-5">
          <button onClick={onClose} disabled={busy}
            className="flex-1 h-10 rounded-lg bg-white/5 border border-white/10 text-sm hover:bg-white/10">Cancelar</button>
          <button onClick={submit} disabled={busy}
            className="flex-1 h-10 rounded-lg bg-amber-500 text-black font-semibold text-sm hover:bg-amber-400 disabled:opacity-50 inline-flex items-center justify-center gap-2">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />} Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
