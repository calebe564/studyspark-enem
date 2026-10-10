import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, ExternalLink, Download, Upload, CheckCircle2, Clock } from "lucide-react";
import { toast } from "sonner";
import { Navbar } from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  listMyActivities, getActivityFileUrl, createSubmissionUploadUrl, submitAssignment,
} from "@/lib/activities.functions";
import { KIND_META, type ActivityKind, VideoEmbed, formatDateTime } from "@/components/activities/ActivityMedia";

export const Route = createFileRoute("/atividades")({
  head: () => ({
    meta: [
      { title: "Atividades dos professores - PROVAZ" },
      { name: "description", content: "Vídeos, lives no Google Meet, materiais e tarefas publicados pelos seus professores." },
      { property: "og:title", content: "Atividades dos professores - PROVAZ" },
      { property: "og:description", content: "Vídeos, lives, materiais e tarefas dos seus professores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AtividadesPage,
});

type Data = Awaited<ReturnType<typeof listMyActivities>>;
type Act = Data["activities"][number];

function AtividadesPage() {
  const { user, loading } = useAuth();
  const fetchList = useServerFn(listMyActivities);
  const [filter, setFilter] = useState<ActivityKind | "all">("all");
  const q = useQuery({ queryKey: ["my-activities"], queryFn: () => fetchList(), enabled: !!user });
  const list = (q.data?.activities ?? []).filter((a) => filter === "all" || a.kind === filter);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <div>
          <h1 className="text-3xl font-display font-bold">Atividades</h1>
          <p className="text-muted-foreground mt-1">Vídeos, lives, materiais e tarefas dos seus professores.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {(["all", "video", "live", "file", "assignment"] as const).map((k) => (
            <Button key={k} size="sm" variant={filter === k ? "default" : "outline"} onClick={() => setFilter(k)}>
              {k === "all" ? "Todas" : KIND_META[k].label}
            </Button>
          ))}
        </div>
        {loading || q.isLoading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : !user ? (
          <Card className="p-8 text-center text-muted-foreground">Entre na sua conta para ver as atividades.</Card>
        ) : list.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">Nenhuma atividade por aqui ainda.</Card>
        ) : (
          list.map((a) => <ActivityCard key={a.id} a={a} submission={q.data?.submissions[a.id]} />)
        )}
      </main>
    </div>
  );
}

function ActivityCard({ a, submission }: { a: Act; submission?: Data["submissions"][string] }) {
  const runUrl = useServerFn(getActivityFileUrl);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const meta = KIND_META[a.kind as ActivityKind];
  const Icon = meta.icon;
  const liveSoon = a.kind === "live" && a.starts_at && new Date(a.starts_at).getTime() > Date.now() - 3 * 3600_000;

  async function openFile() {
    try {
      const { url } = await runUrl({ data: { activityId: a.id } });
      if (a.kind === "video") setFileUrl(url);
      else window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao abrir");
    }
  }

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Badge variant="secondary" className="gap-1"><Icon className="h-3.5 w-3.5" /> {meta.label}</Badge>
        <span className="text-xs text-muted-foreground">{a.teacher_name}{a.subject ? ` · ${a.subject}` : ""} · {formatDateTime(a.created_at)}</span>
      </div>
      <h2 className="text-xl font-semibold">{a.title}</h2>
      {a.kind === "video" && (a.video_url || fileUrl) && <VideoEmbed url={a.video_url} fileUrl={fileUrl} title={a.title} />}
      {a.kind === "video" && !a.video_url && !fileUrl && a.file_path && <Button variant="outline" onClick={openFile}>Carregar vídeo</Button>}
      {a.description && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{a.description}</p>}
      {a.duration_minutes && <p className="text-xs text-muted-foreground">Duração: {a.duration_minutes} min</p>}

      {a.kind === "live" && (
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-sm font-medium">{formatDateTime(a.starts_at)}</span>
          {a.meet_url && liveSoon && (
            <Button asChild><a href={a.meet_url} target="_blank" rel="noopener noreferrer">Entrar no Google Meet <ExternalLink className="ml-1 h-4 w-4" /></a></Button>
          )}
          {!liveSoon && <span className="text-xs text-muted-foreground">Live encerrada</span>}
        </div>
      )}

      {a.kind !== "video" && a.file_path && (
        <Button variant="outline" onClick={openFile}><Download className="mr-1 h-4 w-4" /> {a.file_name ?? "Baixar arquivo"}</Button>
      )}

      {a.kind === "assignment" && <AssignmentBox a={a} submission={submission} />}
    </Card>
  );
}

function AssignmentBox({ a, submission }: { a: Act; submission?: Data["submissions"][string] }) {
  const qc = useQueryClient();
  const runUploadUrl = useServerFn(createSubmissionUploadUrl);
  const runSubmit = useServerFn(submitAssignment);
  const [content, setContent] = useState(submission?.content ?? "");
  const [file, setFile] = useState<File | null>(null);
  const late = a.due_at && new Date(a.due_at).getTime() < Date.now();

  const send = useMutation({
    mutationFn: async () => {
      let filePath: string | null = submission?.file_path ?? null;
      let fileName: string | null = submission?.file_name ?? null;
      if (file) {
        const { path, token, bucket } = await runUploadUrl({ data: { activityId: a.id, filename: file.name, sizeBytes: file.size } });
        const { error } = await supabase.storage.from(bucket).uploadToSignedUrl(path, token, file, { contentType: file.type || "application/octet-stream" });
        if (error) throw error;
        filePath = path; fileName = file.name;
      }
      return runSubmit({ data: { activityId: a.id, content: content || null, filePath, fileName } });
    },
    onSuccess: () => { toast.success("Tarefa entregue!"); qc.invalidateQueries({ queryKey: ["my-activities"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (submission?.status === "graded") {
    return (
      <div className="rounded-lg border p-3 space-y-1">
        <div className="flex items-center gap-2 text-sm font-semibold"><CheckCircle2 className="h-4 w-4 text-primary" /> Corrigida
          {submission.score != null && <span>· Nota {submission.score}{a.max_score ? `/${a.max_score}` : ""}</span>}
        </div>
        {submission.feedback && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{submission.feedback}</p>}
      </div>
    );
  }

  return (
    <div className="rounded-lg border p-3 space-y-2">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Clock className="h-3.5 w-3.5" />
        {a.due_at ? `Prazo: ${formatDateTime(a.due_at)}${late ? " (encerrado)" : ""}` : "Sem prazo"}
        {submission && <Badge variant="outline">Entregue em {formatDateTime(submission.submitted_at)}</Badge>}
      </div>
      <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Escreva sua resposta..." rows={4} maxLength={10000} />
      <div className="flex items-center gap-2 flex-wrap">
        <label className="inline-flex items-center gap-2 text-sm cursor-pointer rounded-md border px-3 h-9">
          <Upload className="h-4 w-4" /> {file?.name ?? submission?.file_name ?? "Anexar arquivo"}
          <input type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <Button onClick={() => send.mutate()} disabled={send.isPending}>
          {send.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} {submission ? "Reenviar" : "Entregar"}
        </Button>
      </div>
    </div>
  );
}
