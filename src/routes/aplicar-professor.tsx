// Página pública (autenticada) para o aluno se candidatar a professor.
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import {
  getMyApplication,
  upsertMyApplication,
  createUploadUrl,
  getSignedFileUrl,
  recordApplicationFile,
  listMyApplicationFiles,
  type TeacherApplicationFile,
} from "@/lib/teacher-applications.functions";
import { toast } from "sonner";
import { GraduationCap, Upload, CheckCircle2, Clock, XCircle, ShieldAlert, FileText, Video, ExternalLink, X, History } from "lucide-react";

export const Route = createFileRoute("/aplicar-professor")({
  component: ApplyTeacherPage,
  head: () => ({
    meta: [
      { title: "Aplicar para Professor · Norta Academy" },
      { name: "description", content: "Candidate-se para ser professor na plataforma Norta Academy." },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function ApplyTeacherPage() {
  const navigate = useNavigate();
  const [authReady, setAuthReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSignedIn(!!data.session);
      setAuthReady(true);
      if (!data.session) navigate({ to: "/auth", replace: true });
    });
    return () => {
      mounted = false;
    };
  }, [navigate]);

  if (!authReady) return <PageShell><div className="text-white/60 text-sm">Carregando…</div></PageShell>;
  if (!signedIn) return null;
  return <Inner />;
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#070A14] text-white">
      <div className="max-w-3xl mx-auto px-6 py-12">{children}</div>
    </main>
  );
}

function Inner() {
  const qc = useQueryClient();
  const fetchApp = useServerFn(getMyApplication);
  const upsertApp = useServerFn(upsertMyApplication);
  const signUpload = useServerFn(createUploadUrl);
  const signView = useServerFn(getSignedFileUrl);
  const recordFile = useServerFn(recordApplicationFile);
  const listFiles = useServerFn(listMyApplicationFiles);

  const { data, isLoading } = useQuery({
    queryKey: ["my-teacher-application"],
    queryFn: () => fetchApp(),
  });

  const filesQuery = useQuery({
    queryKey: ["my-teacher-application-files"],
    queryFn: () => listFiles(),
    enabled: !!data?.application,
  });

  const app = data?.application ?? null;
  const readOnly = !!app && app.status !== "em_analise";

  const [form, setForm] = useState({
    full_name: "",
    specialty: "",
    experience_years: 0,
    experience_summary: "",
    education: "",
    resume_url: "" as string,
    video_url: "" as string,
  });

  useEffect(() => {
    if (app) {
      setForm({
        full_name: app.full_name,
        specialty: app.specialty,
        experience_years: app.experience_years,
        experience_summary: app.experience_summary,
        education: app.education,
        resume_url: app.resume_url ?? "",
        video_url: app.video_url ?? "",
      });
    }
  }, [app]);

  const save = useMutation({
    mutationFn: () =>
      upsertApp({
        data: {
          ...form,
          experience_years: Number(form.experience_years) || 0,
          resume_url: form.resume_url || null,
          video_url: form.video_url || null,
        },
      }),
    onSuccess: () => {
      toast.success("Candidatura enviada para análise.");
      qc.invalidateQueries({ queryKey: ["my-teacher-application"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function handleUpload(kind: "resume" | "video", file: File) {
    try {
      const safe = file.name.replace(/[^\w.\-]/g, "_");
      const { path, token } = await signUpload({ data: { kind, filename: safe } });
      const { error } = await supabase.storage
        .from("teacher-applications")
        .uploadToSignedUrl(path, token, file, { contentType: file.type });
      if (error) throw error;
      const stored = `https://storage.local/${path}`;
      setForm((f) => ({ ...f, [kind === "resume" ? "resume_url" : "video_url"]: stored }));
      try {
        await recordFile({ data: { kind, path, filename: file.name } });
        qc.invalidateQueries({ queryKey: ["my-teacher-application-files"] });
      } catch (err) {
        console.warn("[teacher-application] history record failed", err);
      }
      toast.success(`${kind === "resume" ? "Currículo" : "Vídeo"} enviado.`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function openStoredPath(path: string) {
    try {
      const { url } = await signView({ data: { path } });
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function openFile(kind: "resume" | "video") {
    const stored = kind === "resume" ? form.resume_url : form.video_url;
    if (!stored) return;
    await openStoredPath(stored.replace(/^https:\/\/storage\.local\//, ""));
  }

  function clearFile(kind: "resume" | "video") {
    setForm((f) => ({ ...f, [kind === "resume" ? "resume_url" : "video_url"]: "" }));
    toast.info(`${kind === "resume" ? "Currículo" : "Vídeo"} removido. Envie um novo e salve.`);
  }

  if (isLoading) return <PageShell><div className="text-white/60 text-sm">Carregando…</div></PageShell>;



  return (
    <PageShell>
      <header className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-fuchsia-500 to-violet-500 grid place-items-center">
          <GraduationCap className="w-6 h-6" />
        </div>
        <div>
          <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold">CANDIDATURA</div>
          <h1 className="text-2xl font-display font-bold">Aplicar para Professor</h1>
          <p className="text-sm text-white/60 mt-1">
            Preencha seus dados. Nossa equipe revisa em até 5 dias úteis.
          </p>
        </div>
      </header>

      {app && <StatusBanner status={app.status} notes={app.review_notes} />}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
        className="space-y-5 mt-6"
      >
        <Field label="Nome completo" required>
          <input
            disabled={readOnly}
            required
            maxLength={120}
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className={inputCls}
          />
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Especialidade" required>
            <input
              disabled={readOnly}
              required
              maxLength={120}
              placeholder="Ex.: Matemática ENEM"
              value={form.specialty}
              onChange={(e) => setForm({ ...form, specialty: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="Anos de experiência" required>
            <input
              disabled={readOnly}
              type="number"
              min={0}
              max={80}
              required
              value={form.experience_years}
              onChange={(e) =>
                setForm({ ...form, experience_years: Number(e.target.value) })
              }
              className={inputCls}
            />
          </Field>
        </div>
        <Field label="Formação" required>
          <input
            disabled={readOnly}
            required
            maxLength={500}
            placeholder="Ex.: Licenciatura em Matemática — USP"
            value={form.education}
            onChange={(e) => setForm({ ...form, education: e.target.value })}
            className={inputCls}
          />
        </Field>
        <Field label="Experiência (resumo)" required>
          <textarea
            disabled={readOnly}
            required
            minLength={20}
            maxLength={2000}
            rows={5}
            value={form.experience_summary}
            onChange={(e) => setForm({ ...form, experience_summary: e.target.value })}
            className={`${inputCls} resize-y`}
          />
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <FileUpload
            label="Currículo (PDF)"
            accept="application/pdf"
            kind="resume"
            disabled={readOnly}
            value={form.resume_url}
            onPick={(file) => handleUpload("resume", file)}
            onView={() => openFile("resume")}
            onClear={() => clearFile("resume")}
          />
          <FileUpload
            label="Vídeo de apresentação"
            accept="video/*"
            kind="video"
            disabled={readOnly}
            value={form.video_url}
            onPick={(file) => handleUpload("video", file)}
            onView={() => openFile("video")}
            onClear={() => clearFile("video")}
          />
        </div>

        {app && (
          <VersionHistory
            files={filesQuery.data?.files ?? []}
            loading={filesQuery.isLoading}
            onOpen={openStoredPath}
          />
        )}




        {!readOnly && (
          <button
            type="submit"
            disabled={save.isPending}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-fuchsia-500 to-violet-500 font-semibold text-sm hover:opacity-90 disabled:opacity-50"
          >
            {save.isPending ? "Enviando…" : app ? "Atualizar candidatura" : "Enviar candidatura"}
          </button>
        )}
      </form>
    </PageShell>
  );
}

const inputCls =
  "w-full bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2.5 text-sm placeholder:text-white/30 focus:outline-none focus:border-fuchsia-500/50 disabled:opacity-60";

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-xs text-white/60 font-medium mb-1.5 block">
        {label} {required && <span className="text-fuchsia-400">*</span>}
      </span>
      {children}
    </label>
  );
}

function FileUpload({
  label,
  accept,
  kind,
  disabled,
  value,
  onPick,
  onView,
  onClear,
}: {
  label: string;
  accept: string;
  kind: "resume" | "video";
  disabled?: boolean;
  value: string;
  onPick: (f: File) => void;
  onView?: () => void;
  onClear?: () => void;
}) {
  const hasFile = !!value;
  const Icon = kind === "resume" ? FileText : Video;
  const fileName = hasFile ? value.split("/").pop() ?? "arquivo" : "";
  return (
    <Field label={label}>
      {hasFile ? (
        <div
          className={`rounded-lg border border-white/15 bg-white/[0.03] p-3 space-y-2 ${
            disabled ? "opacity-60" : ""
          }`}
        >
          <div className="flex items-center gap-2 text-sm">
            <Icon className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="text-white/80 truncate" title={fileName}>
              {fileName}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onView && (
              <button
                type="button"
                onClick={onView}
                className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-white/80"
              >
                <ExternalLink className="w-3 h-3" /> Visualizar
              </button>
            )}
            {!disabled && (
              <>
                <label className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-200 cursor-pointer">
                  <Upload className="w-3 h-3" /> Trocar
                  <input
                    type="file"
                    accept={accept}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onPick(f);
                    }}
                  />
                </label>
                {onClear && (
                  <button
                    type="button"
                    onClick={onClear}
                    className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-rose-500/10 hover:bg-rose-500/20 text-rose-200"
                  >
                    <X className="w-3 h-3" /> Remover
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <label
          className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border border-dashed border-white/15 bg-white/[0.02] cursor-pointer hover:border-white/30 text-sm ${
            disabled ? "opacity-60 pointer-events-none" : ""
          }`}
        >
          <Upload className="w-4 h-4 text-fuchsia-400" />
          <span className="text-white/70 truncate">Selecionar arquivo</span>
          <input
            type="file"
            accept={accept}
            className="hidden"
            disabled={disabled}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onPick(f);
            }}
          />
        </label>
      )}
    </Field>
  );
}


function StatusBanner({
  status,
  notes,
}: {
  status: "em_analise" | "aprovado" | "rejeitado" | "suspenso";
  notes: string | null;
}) {
  const map = {
    em_analise: {
      icon: Clock,
      color: "from-amber-500/20 to-amber-500/5 border-amber-500/30 text-amber-200",
      label: "Em análise",
      desc: "Sua candidatura está sendo avaliada. Você ainda pode atualizar dados, trocar o currículo ou o vídeo e reenviar enquanto não houver decisão.",
    },
    aprovado: {
      icon: CheckCircle2,
      color: "from-emerald-500/20 to-emerald-500/5 border-emerald-500/30 text-emerald-200",
      label: "Aprovado",
      desc: "Parabéns! Acesse o painel do professor.",
    },
    rejeitado: {
      icon: XCircle,
      color: "from-rose-500/20 to-rose-500/5 border-rose-500/30 text-rose-200",
      label: "Rejeitado",
      desc: notes ?? "Sua candidatura não foi aprovada desta vez.",
    },
    suspenso: {
      icon: ShieldAlert,
      color: "from-orange-500/20 to-orange-500/5 border-orange-500/30 text-orange-200",
      label: "Suspenso",
      desc: notes ?? "Acesso de professor suspenso. Entre em contato com a equipe.",
    },
  } as const;
  const v = map[status];
  const Icon = v.icon;
  return (
    <div className={`rounded-xl border p-4 bg-gradient-to-br ${v.color} flex items-start gap-3`}>
      <Icon className="w-5 h-5 mt-0.5" />
      <div>
        <div className="font-semibold text-sm">{v.label}</div>
        <div className="text-xs opacity-90 mt-1">{v.desc}</div>
      </div>
    </div>
  );
}

function VersionHistory({
  files,
  loading,
  onOpen,
}: {
  files: TeacherApplicationFile[];
  loading: boolean;
  onOpen: (path: string) => void;
}) {
  const groups: Array<{ kind: "resume" | "video"; label: string; icon: typeof FileText }> = [
    { kind: "resume", label: "Currículo", icon: FileText },
    { kind: "video", label: "Vídeo", icon: Video },
  ];
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <header className="flex items-center gap-2 mb-3">
        <History className="w-4 h-4 text-fuchsia-400" />
        <h2 className="text-sm font-display font-bold">Histórico de reenvios</h2>
      </header>
      {loading ? (
        <div className="text-xs text-white/40">Carregando…</div>
      ) : files.length === 0 ? (
        <div className="text-xs text-white/40">
          Nenhum reenvio registrado ainda. Cada vez que você trocar o currículo ou o vídeo,
          a versão aparece aqui com data e link.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {groups.map((g) => {
            const list = files.filter((f) => f.kind === g.kind);
            const Icon = g.icon;
            return (
              <div key={g.kind} className="space-y-2">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-white/50">
                  <Icon className="w-3.5 h-3.5" /> {g.label}
                  <span className="text-white/30">· {list.length}</span>
                </div>
                {list.length === 0 ? (
                  <div className="text-[11px] text-white/30 italic">Sem versões.</div>
                ) : (
                  <ol className="space-y-1.5">
                    {list.map((f, idx) => (
                      <li
                        key={f.id}
                        className="flex items-center justify-between gap-2 rounded-md bg-white/[0.03] border border-white/5 px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <div className="text-xs text-white/85 truncate" title={f.filename}>
                            {idx === 0 && (
                              <span className="inline-block mr-1.5 px-1.5 py-0.5 text-[9px] uppercase tracking-wider bg-emerald-500/20 text-emerald-200 rounded">
                                atual
                              </span>
                            )}
                            {f.filename}
                          </div>
                          <div className="text-[10px] text-white/40">{fmt(f.created_at)}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpen(f.path)}
                          className="shrink-0 inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-white/80"
                        >
                          <ExternalLink className="w-3 h-3" /> Ver
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

