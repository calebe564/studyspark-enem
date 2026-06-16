// Auditoria de exclusões em massa de usuários (apenas Super Admin).
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listUserDeletionAudits,
  deleteNonAdminUsers,
  type DeletionAuditRow,
} from "@/lib/user-deletion-audit.functions";
import { toast } from "sonner";
import {
  Trash2,
  ShieldAlert,
  Users,
  Clock,
  ChevronDown,
  ChevronRight,
  Mail,
} from "lucide-react";

export const Route = createFileRoute("/super-admin/exclusoes-usuarios")({
  component: UserDeletionAuditPage,
  head: () => ({
    meta: [
      { title: "Exclusões de Usuários · Super Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function UserDeletionAuditPage() {
  const qc = useQueryClient();
  const list = useServerFn(listUserDeletionAudits);
  const bulkDelete = useServerFn(deleteNonAdminUsers);

  const [reason, setReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["user-deletion-audits"],
    queryFn: () => list({ data: { limit: 100 } }),
  });

  const mutation = useMutation({
    mutationFn: () => bulkDelete({ data: { confirm: true, reason: reason || undefined } }),
    onSuccess: (res) => {
      toast.success(
        `Exclusão concluída · ${res.deletedCount}/${res.attempted} usuários removidos`,
      );
      setConfirmOpen(false);
      setReason("");
      qc.invalidateQueries({ queryKey: ["user-deletion-audits"] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : "Erro ao excluir usuários";
      toast.error(msg);
    },
  });

  const rows = data?.rows ?? [];

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-amber-400" />
            Exclusões de Usuários
          </h1>
          <p className="text-sm text-[var(--sa-text-muted)] mt-1">
            Registro de quem solicitou, quando, e quais usuários foram afetados em
            exclusões em massa.
          </p>
        </div>
        <button
          onClick={() => setConfirmOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-200 hover:bg-rose-500/20 text-sm font-semibold"
        >
          <Trash2 className="w-4 h-4" />
          Excluir todos os não-administradores
        </button>
      </header>

      {confirmOpen && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-300 mt-0.5" />
            <div className="flex-1 text-sm">
              <div className="font-semibold text-rose-100">
                Esta ação excluirá permanentemente todos os usuários que não são
                admin nem super_admin.
              </div>
              <div className="text-[var(--sa-text-muted)] mt-1">
                A operação será registrada com seu nome, data/hora, contagem e
                snapshot dos usuários afetados.
              </div>
            </div>
          </div>
          <label className="block text-xs text-[var(--sa-text-muted)]">
            Motivo (opcional)
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="ex.: limpeza de ambiente de testes"
              maxLength={500}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-[var(--sa-surface-2)] border border-[var(--sa-border)] text-[var(--sa-text)] text-sm"
            />
          </label>
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => setConfirmOpen(false)}
              disabled={mutation.isPending}
              className="px-3 py-1.5 rounded-lg text-sm text-[var(--sa-text-muted)] hover:bg-[var(--sa-surface-2)]"
            >
              Cancelar
            </button>
            <button
              onClick={() => mutation.mutate()}
              disabled={mutation.isPending}
              className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-50"
            >
              {mutation.isPending ? "Excluindo…" : "Confirmar exclusão"}
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--sa-border)] flex items-center justify-between">
          <div className="text-sm font-medium text-[var(--sa-text)] flex items-center gap-2">
            <Clock className="w-4 h-4" /> Histórico de exclusões
          </div>
          <div className="text-xs text-[var(--sa-text-soft)]">
            {isLoading ? "Carregando…" : `${rows.length} registro(s)`}
          </div>
        </div>
        {!isLoading && rows.length === 0 && (
          <div className="px-4 py-10 text-center text-sm text-[var(--sa-text-soft)]">
            Nenhuma exclusão em massa registrada ainda.
          </div>
        )}
        <ul className="divide-y divide-white/5">
          {rows.map((row) => (
            <AuditRow
              key={row.id}
              row={row}
              expanded={!!expanded[row.id]}
              onToggle={() =>
                setExpanded((s) => ({ ...s, [row.id]: !s[row.id] }))
              }
            />
          ))}
        </ul>
      </div>
    </div>
  );
}

function AuditRow({
  row,
  expanded,
  onToggle,
}: {
  row: DeletionAuditRow;
  expanded: boolean;
  onToggle: () => void;
}) {
  const when = new Date(row.requested_at).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "medium",
  });
  return (
    <li className="px-4 py-3">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 text-left"
      >
        {expanded ? (
          <ChevronDown className="w-4 h-4 text-[var(--sa-text-soft)] shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[var(--sa-text-soft)] shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium flex items-center gap-2 flex-wrap">
            <Mail className="w-3.5 h-3.5 text-[var(--sa-text-soft)]" />
            <span className="truncate">
              {row.requested_by_email ?? row.requested_by ?? "desconhecido"}
            </span>
            <span className="text-[var(--sa-text-soft)]">·</span>
            <span className="text-[var(--sa-text-muted)]">{when}</span>
          </div>
          {row.reason && (
            <div className="text-xs text-[var(--sa-text-soft)] mt-0.5 truncate">
              Motivo: {row.reason}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--sa-surface-2)] text-[var(--sa-text-muted)] border border-[var(--sa-border)]">
            {row.criteria}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-300 bg-rose-500/10 border border-rose-500/30 px-2 py-0.5 rounded-full">
            <Users className="w-3 h-3" />
            {row.deleted_count}
          </span>
        </div>
      </button>
      {expanded && (
        <div className="mt-3 ml-7 rounded-lg border border-[var(--sa-border)] bg-black/20 overflow-hidden">
          <div className="px-3 py-2 text-[11px] uppercase tracking-wider text-[var(--sa-text-soft)] border-b border-[var(--sa-border)]">
            Usuários afetados ({row.affected_users.length})
          </div>
          {row.affected_users.length === 0 ? (
            <div className="px-3 py-4 text-xs text-[var(--sa-text-soft)]">Nenhum.</div>
          ) : (
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="text-[var(--sa-text-soft)]">
                  <tr>
                    <th className="text-left px-3 py-2 font-normal">E-mail</th>
                    <th className="text-left px-3 py-2 font-normal">Nome</th>
                    <th className="text-left px-3 py-2 font-normal">Papéis</th>
                    <th className="text-left px-3 py-2 font-normal">ID</th>
                  </tr>
                </thead>
                <tbody>
                  {row.affected_users.map((u) => (
                    <tr key={u.id} className="border-t border-[var(--sa-border)]">
                      <td className="px-3 py-1.5 text-[var(--sa-text)]">{u.email ?? "—"}</td>
                      <td className="px-3 py-1.5 text-[var(--sa-text-muted)]">
                        {u.display_name ?? "—"}
                      </td>
                      <td className="px-3 py-1.5 text-[var(--sa-text-muted)]">
                        {u.roles.length ? u.roles.join(", ") : "—"}
                      </td>
                      <td className="px-3 py-1.5 text-[var(--sa-text-soft)] font-mono text-[10px]">
                        {u.id}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
