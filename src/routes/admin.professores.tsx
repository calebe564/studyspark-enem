// Página administrativa de revisão de candidaturas a professor.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listTeacherApplications,
  reviewTeacherApplication,
  getSignedFileUrl,
} from "@/lib/teacher-applications.functions";
import { toast } from "sonner";
import { CheckCircle2, XCircle, ShieldAlert, FileText, Video, Search } from "lucide-react";

export const Route = createFileRoute("/admin/professores")({
  component: AdminTeachersPage,
  head: () => ({
    meta: [
      { title: "Professores · Admin Norta Academy" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type StatusFilter = "all" | "em_analise" | "aprovado" | "rejeitado" | "suspenso";

function AdminTeachersPage() {
  const qc = useQueryClient();
  const list = useServerFn(listTeacherApplications);
  const review = useServerFn(reviewTeacherApplication);
  const signFile = useServerFn(getSignedFileUrl);

  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-teacher-applications", status, search],
    queryFn: () =>
      list({
        data: {
          status: status === "all" ? undefined : status,
          search: search || undefined,
        },
      }),
  });

  const mut = useMutation({
    mutationFn: (vars: {
      id: string;
      next: "aprovado" | "rejeitado" | "suspenso";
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
          ? "Candidato aprovado como professor."
          : vars.next === "rejeitado"
          ? "Candidatura rejeitada."
          : "Professor suspenso.",
      );
      qc.invalidateQueries({ queryKey: ["admin-teacher-applications"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function openFile(url: string) {
    // url interna armazenada como https://storage.local/<path>
    const path = url.replace(/^https:\/\/storage\.local\//, "");
    try {
      const r = await signFile({ data: { path } });
      window.open(r.url, "_blank", "noopener");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const apps = data?.applications ?? [];

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold">Professores</h1>
        <p className="text-sm text-white/60 mt-1">
          Aprove, rejeite ou suspenda candidaturas. Aprovados ganham o papel de professor.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex bg-white/[0.04] border border-white/10 rounded-lg p-1 gap-1">
          {(["all", "em_analise", "aprovado", "rejeitado", "suspenso"] as StatusFilter[]).map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`px-3 py-1.5 text-xs rounded-md transition ${
                status === s
                  ? "bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-500/30"
                  : "text-white/60 hover:text-white"
              }`}
            >
              {labelOf(s)}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome…"
            className="bg-white/[0.04] border border-white/10 rounded-lg pl-9 pr-3 py-1.5 text-xs placeholder:text-white/30 focus:outline-none focus:border-fuchsia-500/40"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="text-sm text-white/60">Carregando candidaturas…</div>
      ) : apps.length === 0 ? (
        <div className="text-sm text-white/50 border border-dashed border-white/10 rounded-xl p-8 text-center">
          Nenhuma candidatura encontrada.
        </div>
      ) : (
        <div className="space-y-3">
          {apps.map((a) => (
            <div
              key={a.id}
              className="rounded-xl border border-white/10 bg-white/[0.03] p-5 space-y-3"
            >
              <div className="flex items-start gap-4 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{a.full_name}</h3>
                    <StatusPill status={a.status} />
                  </div>
                  <div className="text-xs text-white/50 mt-0.5">
                    {a.email ?? a.user_id} · {a.specialty} · {a.experience_years} anos
                  </div>
                  <div className="text-xs text-white/40 mt-0.5">Formação: {a.education}</div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {a.resume_url && (
                    <button
                      onClick={() => openFile(a.resume_url!)}
                      className="px-3 py-1.5 text-xs rounded-md border border-white/10 hover:bg-white/5 flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5" /> Currículo
                    </button>
                  )}
                  {a.video_url && (
                    <button
                      onClick={() => openFile(a.video_url!)}
                      className="px-3 py-1.5 text-xs rounded-md border border-white/10 hover:bg-white/5 flex items-center gap-1.5"
                    >
                      <Video className="w-3.5 h-3.5" /> Vídeo
                    </button>
                  )}
                </div>
              </div>
              <p className="text-sm text-white/70 whitespace-pre-wrap">
                {a.experience_summary}
              </p>
              {a.review_notes && (
                <div className="text-xs text-white/50 border-l-2 border-fuchsia-500/40 pl-3">
                  Nota da revisão: {a.review_notes}
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <ReviewButton
                  disabled={mut.isPending || a.status === "aprovado"}
                  variant="approve"
                  onClick={() => mut.mutate({ id: a.id, next: "aprovado" })}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Aprovar
                </ReviewButton>
                <ReviewButton
                  disabled={mut.isPending || a.status === "rejeitado"}
                  variant="reject"
                  onClick={() => {
                    const notes = window.prompt("Motivo da rejeição (opcional):") ?? undefined;
                    mut.mutate({ id: a.id, next: "rejeitado", notes });
                  }}
                >
                  <XCircle className="w-3.5 h-3.5" /> Rejeitar
                </ReviewButton>
                <ReviewButton
                  disabled={mut.isPending || a.status === "suspenso"}
                  variant="suspend"
                  onClick={() => {
                    const notes = window.prompt("Motivo da suspensão (opcional):") ?? undefined;
                    mut.mutate({ id: a.id, next: "suspenso", notes });
                  }}
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> Suspender
                </ReviewButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function labelOf(s: StatusFilter) {
  return s === "all"
    ? "Todas"
    : s === "em_analise"
    ? "Em análise"
    : s === "aprovado"
    ? "Aprovadas"
    : s === "rejeitado"
    ? "Rejeitadas"
    : "Suspensas";
}

function StatusPill({ status }: { status: "em_analise" | "aprovado" | "rejeitado" | "suspenso" }) {
  const c =
    status === "aprovado"
      ? "bg-emerald-500/20 text-emerald-200 border-emerald-500/30"
      : status === "em_analise"
      ? "bg-amber-500/20 text-amber-200 border-amber-500/30"
      : status === "rejeitado"
      ? "bg-rose-500/20 text-rose-200 border-rose-500/30"
      : "bg-orange-500/20 text-orange-200 border-orange-500/30";
  const label =
    status === "em_analise" ? "Em análise" : status[0].toUpperCase() + status.slice(1);
  return (
    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${c}`}>{label}</span>
  );
}

function ReviewButton({
  variant,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant: "approve" | "reject" | "suspend";
}) {
  const cls =
    variant === "approve"
      ? "bg-emerald-500/15 text-emerald-200 border-emerald-500/30 hover:bg-emerald-500/25"
      : variant === "reject"
      ? "bg-rose-500/15 text-rose-200 border-rose-500/30 hover:bg-rose-500/25"
      : "bg-orange-500/15 text-orange-200 border-orange-500/30 hover:bg-orange-500/25";
  return (
    <button
      {...rest}
      className={`px-3 py-1.5 text-xs rounded-md border flex items-center gap-1.5 disabled:opacity-40 ${cls}`}
    >
      {children}
    </button>
  );
}
