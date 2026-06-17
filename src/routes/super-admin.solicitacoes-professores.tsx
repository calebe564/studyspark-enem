// Painel exclusivo do Super Administrador para revisar candidaturas a
// professor. Exibe nome, data de nascimento, sexo, matéria, currículo,
// documentos enviados, dados bancários, data da solicitação e status,
// com ações de Aprovar / Rejeitar.
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listTeacherApplications,
  reviewTeacherApplication,
  requestApplicationCorrection,
  getSignedFileUrl,
  listApplicationFilesForSuperAdmin,
  type TeacherApplication,
  type TeacherApplicationFile,
} from "@/lib/teacher-applications.functions";

import { toast } from "sonner";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  FileText,
  Video,
  IdCard,
  Banknote,
  GraduationCap,
  User,
  Phone,
  Calendar,
  Crown,
  PencilLine,
} from "lucide-react";


export const Route = createFileRoute("/super-admin/solicitacoes-professores")({
  component: SuperAdminTeacherRequestsPage,
  head: () => ({
    meta: [
      { title: "Solicitações de Professores · Super Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type StatusFilter = "all" | "em_analise" | "aprovado" | "rejeitado";

function SuperAdminTeacherRequestsPage() {
  const qc = useQueryClient();
  const list = useServerFn(listTeacherApplications);
  const review = useServerFn(reviewTeacherApplication);
  const requestCorrection = useServerFn(requestApplicationCorrection);
  const signFile = useServerFn(getSignedFileUrl);
  const listFiles = useServerFn(listApplicationFilesForSuperAdmin);


  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["super-admin-teacher-applications", status, search],
    queryFn: () =>
      list({
        data: {
          status: status === "all" ? undefined : (status as Exclude<StatusFilter, "all">),
          search: search || undefined,
        },
      }),
  });

  const apps = (data?.applications ?? []) as TeacherApplication[];

  const filesQueries = useQueries({
    queries: apps.map((a) => ({
      queryKey: ["super-admin-teacher-files", a.id],
      queryFn: () => listFiles({ data: { application_id: a.id } }),
      staleTime: 60_000,
    })),
  });
  const filesByApp = useMemo(() => {
    const map = new Map<string, TeacherApplicationFile[]>();
    apps.forEach((a, i) => {
      const r = filesQueries[i]?.data;
      if (r) map.set(a.id, r.files);
    });
    return map;
  }, [apps, filesQueries]);

  const mut = useMutation({
    mutationFn: (vars: {
      id: string;
      next: "aprovado" | "rejeitado";
      notes?: string;
    }) =>
      review({
        data: {
          application_id: vars.id,
          status: vars.next,
          review_notes: vars.notes,
        },
      }),
    onSuccess: (_, vars) => {
      toast.success(
        vars.next === "aprovado"
          ? "Professor aprovado com sucesso."
          : "Candidatura rejeitada.",
      );
      qc.invalidateQueries({ queryKey: ["super-admin-teacher-applications"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const correctionMut = useMutation({
    mutationFn: (vars: { id: string; notes: string }) =>
      requestCorrection({
        data: { application_id: vars.id, review_notes: vars.notes },
      }),
    onSuccess: () => {
      toast.success("Correção solicitada ao candidato.");
      qc.invalidateQueries({ queryKey: ["super-admin-teacher-applications"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });


  async function openPath(path: string) {
    try {
      const r = await signFile({ data: { path } });
      window.open(r.url, "_blank", "noopener");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const counts = {
    em_analise: apps.filter((a) => a.status === "em_analise").length,
    aprovado: apps.filter((a) => a.status === "aprovado").length,
    rejeitado: apps.filter((a) => a.status === "rejeitado").length,
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-amber-300/80 font-bold">
          <Crown className="w-3 h-3" /> Área exclusiva · Super Admin
        </div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold">
          Solicitações de Professores
        </h1>
        <p className="text-sm text-[var(--sa-text-muted)] max-w-2xl">
          Analise candidaturas docentes com dados pessoais, documentos e dados
          bancários. Aprove para conceder o papel de professor ou rejeite com
          justificativa.
        </p>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Em análise" value={counts.em_analise} icon={<Clock className="w-4 h-4" />} tone="amber" />
        <StatCard label="Aprovados" value={counts.aprovado} icon={<CheckCircle2 className="w-4 h-4" />} tone="emerald" />
        <StatCard label="Rejeitados" value={counts.rejeitado} icon={<XCircle className="w-4 h-4" />} tone="rose" />
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex bg-[var(--sa-surface-2)] border border-[var(--sa-border)] rounded-lg p-1 gap-1">
          {(["all", "em_analise", "aprovado", "rejeitado"] as StatusFilter[]).map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`px-3 py-1.5 text-xs rounded-md transition ${
                status === s
                  ? "bg-amber-400/15 text-amber-200 border border-[var(--sa-primary)]"
                  : "text-[var(--sa-text-muted)] hover:text-[var(--sa-text)]"
              }`}
            >
              {labelOf(s)}
            </button>
          ))}
        </div>
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--sa-text-soft)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome completo…"
            className="w-full bg-[var(--sa-surface-2)] border border-[var(--sa-border)] rounded-lg pl-9 pr-3 py-1.5 text-xs placeholder:text-[var(--sa-text-soft)] focus:outline-none focus:border-[var(--sa-primary)]"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="text-sm text-[var(--sa-text-muted)]">Carregando candidaturas…</div>
      ) : apps.length === 0 ? (
        <div className="text-sm text-[var(--sa-text-soft)] border border-dashed border-[var(--sa-border)] rounded-xl p-10 text-center">
          Nenhuma candidatura encontrada.
        </div>
      ) : (
        <div className="space-y-4">
          {apps.map((a) => (
            <ApplicationCard
              key={a.id}
              app={a}
              files={filesByApp.get(a.id) ?? []}
              onOpenPath={openPath}
              onApprove={() => mut.mutate({ id: a.id, next: "aprovado" })}
              onReject={() => {
                const notes = window.prompt("Motivo da reprovação (opcional):") ?? undefined;
                mut.mutate({ id: a.id, next: "rejeitado", notes });
              }}
              onRequestCorrection={() => {
                const notes = window.prompt("Descreva o que o candidato precisa corrigir:");
                if (!notes || notes.trim().length < 5) {
                  toast.error("Informe pelo menos 5 caracteres explicando a correção.");
                  return;
                }
                correctionMut.mutate({ id: a.id, notes: notes.trim() });
              }}
              busy={mut.isPending || correctionMut.isPending}
            />
          ))}

        </div>
      )}
    </div>
  );
}

function ApplicationCard({
  app,
  files,
  onOpenPath,
  onApprove,
  onReject,
  onRequestCorrection,
  busy,
}: {
  app: TeacherApplication;
  files: TeacherApplicationFile[];
  onOpenPath: (path: string) => void;
  onApprove: () => void;
  onReject: () => void;
  onRequestCorrection: () => void;
  busy: boolean;
}) {

  const bank = (app.bank_info ?? {}) as Record<string, string>;
  const hasBank = bank && Object.keys(bank).length > 0;
  const idFront = files.find((f) => f.kind === "id_front");
  const idBack = files.find((f) => f.kind === "id_back");
  const resumes = files.filter((f) => f.kind === "resume");
  const videos = files.filter((f) => f.kind === "video");

  return (
    <article className="rounded-2xl border border-[var(--sa-border)] bg-gradient-to-br from-white/[0.04] to-white/[0.01] p-5 sm:p-6 space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-lg truncate">{app.full_name}</h3>
            <StatusPill status={app.status} />
          </div>
          <div className="text-xs text-[var(--sa-text-soft)] mt-1 truncate">
            {app.email ?? app.user_id}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wider text-[var(--sa-text-soft)]">Solicitada em</div>
          <div className="text-xs text-[var(--sa-text)] font-medium">{formatDate(app.created_at)}</div>
        </div>
      </header>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Field icon={<User className="w-3.5 h-3.5" />} label="Nome completo" value={app.full_name} />
        <Field icon={<Calendar className="w-3.5 h-3.5" />} label="Data de nascimento" value={formatBirth(app.birth_date)} />
        <Field icon={<User className="w-3.5 h-3.5" />} label="Sexo" value={formatSex(app.sex)} />
        <Field icon={<GraduationCap className="w-3.5 h-3.5" />} label="Matéria" value={app.specialty} />
        <Field icon={<Phone className="w-3.5 h-3.5" />} label="Telefone" value={app.phone ?? "—"} />
        <Field icon={<GraduationCap className="w-3.5 h-3.5" />} label="Experiência" value={`${app.experience_years} anos`} />
      </div>

      <section className="space-y-2">
        <SectionTitle icon={<FileText className="w-3.5 h-3.5" />}>Currículo profissional</SectionTitle>
        <p className="text-sm text-[var(--sa-text-muted)] whitespace-pre-wrap leading-relaxed">
          {app.experience_summary}
        </p>
        <div className="text-xs text-[var(--sa-text-soft)]">Formação: {app.education}</div>
        {resumes.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {resumes.map((f) => (
              <DocButton key={f.id} icon={<FileText className="w-3.5 h-3.5" />} onClick={() => onOpenPath(f.path)}>
                {f.filename}
              </DocButton>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2">
        <SectionTitle icon={<IdCard className="w-3.5 h-3.5" />}>Documentos enviados</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {idFront ? (
            <DocButton icon={<IdCard className="w-3.5 h-3.5" />} onClick={() => onOpenPath(idFront.path)}>
              Identidade (frente)
            </DocButton>
          ) : (
            <EmptyDoc>Identidade (frente) não enviada</EmptyDoc>
          )}
          {idBack ? (
            <DocButton icon={<IdCard className="w-3.5 h-3.5" />} onClick={() => onOpenPath(idBack.path)}>
              Identidade (verso)
            </DocButton>
          ) : (
            <EmptyDoc>Identidade (verso) não enviada</EmptyDoc>
          )}
          {videos.map((f) => (
            <DocButton key={f.id} icon={<Video className="w-3.5 h-3.5" />} onClick={() => onOpenPath(f.path)}>
              Vídeo de apresentação
            </DocButton>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <SectionTitle icon={<Banknote className="w-3.5 h-3.5" />}>Dados bancários</SectionTitle>
        {hasBank ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-xl border border-amber-400/15 bg-amber-400/[0.03] p-4">
            <Field label="Banco" value={bank.bank_name ?? "—"} />
            <Field label="Tipo de conta" value={bank.account_type === "poupanca" ? "Poupança" : bank.account_type === "corrente" ? "Corrente" : "—"} />
            <Field label="Agência" value={bank.agency ?? "—"} />
            <Field label="Conta" value={bank.account ?? "—"} />
            <Field label="Titular" value={bank.holder_name ?? "—"} />
            <Field label="Documento do titular" value={bank.holder_document ?? "—"} />
            {bank.pix_key && <Field label="Chave PIX" value={bank.pix_key} />}
          </div>
        ) : (
          <div className="text-xs text-[var(--sa-text-soft)]">Sem dados bancários informados.</div>
        )}
      </section>

      {app.review_notes && (
        <div className="text-xs text-[var(--sa-text-muted)] border-l-2 border-[var(--sa-primary)] pl-3">
          <span className="text-[var(--sa-text-soft)]">Nota da revisão:</span> {app.review_notes}
        </div>
      )}

      <footer className="flex flex-wrap gap-2 pt-2 border-t border-[var(--sa-border)]">
        <button
          disabled={busy || app.status === "aprovado"}
          onClick={onApprove}
          className="px-4 py-2 text-sm rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 flex items-center gap-2 font-medium"
        >
          <CheckCircle2 className="w-4 h-4" /> Aprovar Professor
        </button>
        <button
          disabled={busy || app.status === "rejeitado"}
          onClick={onReject}
          className="px-4 py-2 text-sm rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 disabled:opacity-40 flex items-center gap-2 font-medium"
        >
          <XCircle className="w-4 h-4" /> Rejeitar Professor
        </button>
        <button
          disabled={busy || app.status !== "em_analise"}
          onClick={onRequestCorrection}
          className="px-4 py-2 text-sm rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 disabled:opacity-40 flex items-center gap-2 font-medium"
        >
          <PencilLine className="w-4 h-4" /> Solicitar Correção
        </button>
      </footer>

    </article>
  );
}

function Field({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--sa-text-soft)]">
        {icon}
        {label}
      </div>
      <div className="text-sm text-[var(--sa-text)] break-words">{value}</div>
    </div>
  );
}

function SectionTitle({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[var(--sa-text-soft)] font-semibold">
      {icon}
      {children}
    </div>
  );
}

function DocButton({
  icon,
  children,
  onClick,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1.5 text-xs rounded-md border border-[var(--sa-border)] bg-[var(--sa-surface-2)] hover:bg-[var(--sa-surface-2)] flex items-center gap-1.5 text-[var(--sa-text)]"
    >
      {icon} {children}
    </button>
  );
}

function EmptyDoc({ children }: { children: React.ReactNode }) {
  return (
    <span className="px-3 py-1.5 text-xs rounded-md border border-dashed border-[var(--sa-border)] text-[var(--sa-text-soft)]">
      {children}
    </span>
  );
}

function StatCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone: "amber" | "emerald" | "rose";
}) {
  const cls =
    tone === "amber"
      ? "from-amber-500/10 to-transparent border-amber-500/20 text-amber-200"
      : tone === "emerald"
      ? "from-emerald-500/10 to-transparent border-emerald-500/20 text-emerald-200"
      : "from-rose-500/10 to-transparent border-rose-500/20 text-rose-200";
  return (
    <div className={`rounded-xl border bg-gradient-to-br p-3 sm:p-4 ${cls}`}>
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider opacity-80">
        {icon} {label}
      </div>
      <div className="text-2xl sm:text-3xl font-display font-bold mt-1 text-[var(--sa-text)]">{value}</div>
    </div>
  );
}

function StatusPill({ status }: { status: TeacherApplication["status"] }) {
  const map: Record<string, { cls: string; label: string }> = {
    em_analise: { cls: "bg-amber-500/15 text-amber-200 border-amber-500/30", label: "Em análise" },
    aprovado: { cls: "bg-emerald-500/15 text-emerald-200 border-emerald-500/30", label: "Aprovado" },
    rejeitado: { cls: "bg-rose-500/15 text-rose-200 border-rose-500/30", label: "Rejeitado" },
    suspenso: { cls: "bg-orange-500/15 text-orange-200 border-orange-500/30", label: "Suspenso" },
  };
  const m = map[status] ?? map.em_analise;
  return <span className={`text-[10px] px-2 py-0.5 rounded-full border ${m.cls}`}>{m.label}</span>;
}

function labelOf(s: StatusFilter) {
  return s === "all"
    ? "Todas"
    : s === "em_analise"
    ? "Em análise"
    : s === "aprovado"
    ? "Aprovados"
    : "Rejeitados";
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatBirth(iso: string | null) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

function formatSex(s: TeacherApplication["sex"]) {
  switch (s) {
    case "masculino":
      return "Masculino";
    case "feminino":
      return "Feminino";
    case "outro":
      return "Outro";
    case "prefiro_nao_dizer":
      return "Prefiro não dizer";
    default:
      return "—";
  }
}
