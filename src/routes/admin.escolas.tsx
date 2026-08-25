import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  listSchoolRequests,
  approveSchoolRequest,
  rejectSchoolRequest,
  type SchoolRequestRow,
} from "@/lib/school-admin.functions";
import { Building2, Check, X, Loader2 } from "lucide-react";

export const Route = createFileRoute("/admin/escolas")({
  component: AdminEscolasPage,
  head: () => ({
    meta: [{ title: "Escolas · Admin · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }],
  }),
});

const TABS = [
  { key: "submitted", label: "Solicitações" },
  { key: "approved", label: "Aprovadas" },
  { key: "rejected", label: "Rejeitadas" },
  { key: "all", label: "Todas" },
] as const;

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function RequestCard({ req }: { req: SchoolRequestRow }) {
  const qc = useQueryClient();
  const approve = useServerFn(approveSchoolRequest);
  const reject = useServerFn(rejectSchoolRequest);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  const approveMut = useMutation({
    mutationFn: () => approve({ data: { requestId: req.id } }),
    onSuccess: (r) => {
      toast.success(`Escola aprovada! Código: ${r.schoolCode}`);
      qc.invalidateQueries({ queryKey: ["admin-school-requests"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rejectMut = useMutation({
    mutationFn: () => reject({ data: { requestId: req.id, reason } }),
    onSuccess: () => {
      toast.success("Solicitação rejeitada");
      setRejecting(false);
      qc.invalidateQueries({ queryKey: ["admin-school-requests"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const s = req.school_data;
  const d = req.director_data;

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-white/40" />
            <p className="font-semibold">{s.tradeName}</p>
          </div>
          <p className="text-xs text-white/40 mt-0.5">
            CNPJ {s.cnpj} · {s.city}/{s.state} · enviada em {fmtDate(req.created_at)}
          </p>
        </div>
        <span className="text-xs px-2 py-1 rounded-full bg-white/5 text-white/60">
          {req.plan_name ?? "Plano"} · {req.billing_cycle === "monthly" ? "mensal" : "anual"} ·{" "}
          {req.student_count_declared} alunos
        </span>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 mt-3 text-xs text-white/60">
        <div>
          <p className="text-white/30">Diretor(a)</p>
          <p>
            {d.fullName} · {d.email}
          </p>
        </div>
        <div>
          <p className="text-white/30">Contato da escola</p>
          <p>
            {s.institutionalEmail} · {s.phone}
          </p>
        </div>
      </div>

      {req.status === "submitted" || req.status === "under_review" ? (
        <div className="mt-4 pt-4 border-t border-white/5">
          {rejecting ? (
            <div className="space-y-2">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Motivo da rejeição (visível apenas internamente)"
                className="w-full text-xs bg-white/5 border border-white/10 rounded-lg p-2 min-h-[60px]"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => rejectMut.mutate()}
                  disabled={reason.trim().length < 2 || rejectMut.isPending}
                  className="text-xs px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-400 disabled:opacity-50"
                >
                  {rejectMut.isPending ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    "Confirmar rejeição"
                  )}
                </button>
                <button
                  onClick={() => setRejecting(false)}
                  className="text-xs px-3 py-1.5 rounded-lg bg-white/5"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => approveMut.mutate()}
                disabled={approveMut.isPending}
                className="text-xs px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center gap-1.5 disabled:opacity-50"
              >
                {approveMut.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Check className="w-3 h-3" />
                )}
                Aprovar
              </button>
              <button
                onClick={() => setRejecting(true)}
                className="text-xs px-3 py-1.5 rounded-lg bg-white/5 text-white/60 flex items-center gap-1.5"
              >
                <X className="w-3 h-3" /> Rejeitar
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 pt-3 border-t border-white/5 text-xs">
          <span className={req.status === "approved" ? "text-emerald-400" : "text-rose-400"}>
            {req.status === "approved" ? "Aprovada" : "Rejeitada"}
          </span>
        </div>
      )}
    </div>
  );
}

function AdminEscolasPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("submitted");
  const list = useServerFn(listSchoolRequests);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-school-requests", tab],
    queryFn: () => list({ data: { status: tab } }),
  });

  const requests = data?.requests ?? [];

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto">
      <h1 className="text-lg font-semibold mb-1">Escolas Parceiras</h1>
      <p className="text-xs text-white/40 mb-5">
        Solicitações de contratação enviadas pelo fluxo "Sou escola"
      </p>

      <div className="flex gap-2 mb-5 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`text-xs px-3 py-1.5 rounded-lg ${
              tab === t.key ? "bg-white/10 text-white" : "text-white/50 hover:bg-white/5"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-white/40">Carregando…</p>
      ) : requests.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-8 text-center">
          <Building2 className="w-8 h-8 mx-auto text-white/20" />
          <p className="mt-3 text-sm text-white/50">Nenhuma solicitação por aqui ainda.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <RequestCard key={r.id} req={r} />
          ))}
        </div>
      )}
    </div>
  );
}
