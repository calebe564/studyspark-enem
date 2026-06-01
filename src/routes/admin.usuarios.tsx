import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  Search, Loader2, Shield, ShieldOff, Crown, GraduationCap,
  UserCheck, MoreVertical, AlertTriangle, Ban, RotateCcw,
} from "lucide-react";
import {
  listAdminUsers,
  setUserBanned,
  setUserRole,
  type AdminUserRow,
} from "@/lib/admin-users.functions";
import { useRoles } from "@/hooks/useRoles";
import { ROLE_LABELS, type AppRole } from "@/lib/roles";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/usuarios")({
  component: AdminUsers,
});

function AdminUsers() {
  const fetchUsers = useServerFn(listAdminUsers);
  const banFn = useServerFn(setUserBanned);
  const roleFn = useServerFn(setUserRole);
  const qc = useQueryClient();
  const { isSuperAdmin } = useRoles();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin", "users", page, search],
    queryFn: () => fetchUsers({ data: { page, pageSize: 50, search: search || undefined } }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin", "users"] });

  const banMut = useMutation({
    mutationFn: (v: { userId: string; banned: boolean }) => banFn({ data: v }),
    onSuccess: (_, v) => {
      toast.success(v.banned ? "Usuário banido" : "Usuário reativado");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao atualizar"),
  });

  const roleMut = useMutation({
    mutationFn: (v: { userId: string; role: AppRole; action: "grant" | "revoke" }) =>
      roleFn({ data: v }),
    onSuccess: () => {
      toast.success("Permissão atualizada");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao atualizar permissão"),
  });

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-[10px] tracking-[0.3em] text-fuchsia-400 font-bold mb-2">
            GESTÃO DE USUÁRIOS
          </div>
          <h1 className="font-display text-3xl font-black">Usuários</h1>
          <p className="text-white/40 text-sm mt-1">
            Edite, banir, aprove professores e gerencie permissões.
          </p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por e-mail…"
            className="w-full bg-white/[0.04] border border-white/10 rounded-lg pl-10 pr-3 py-2 text-sm placeholder:text-white/30 focus:outline-none focus:border-fuchsia-500/40"
          />
        </div>
      </div>

      {isLoading && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-12 text-center text-white/50">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Carregando usuários…
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-6 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <div>
            <div className="font-bold">Falha ao listar usuários</div>
            <div className="text-sm text-white/50">
              {error instanceof Error ? error.message : "Erro desconhecido"}
            </div>
          </div>
        </div>
      )}

      {data && (
        <div className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-[10px] uppercase tracking-wider text-white/40 border-b border-white/5">
                <tr>
                  <th className="text-left px-5 py-3 font-bold">Usuário</th>
                  <th className="text-left px-5 py-3 font-bold">Papéis</th>
                  <th className="text-left px-5 py-3 font-bold">Assinatura</th>
                  <th className="text-left px-5 py-3 font-bold">Último login</th>
                  <th className="text-left px-5 py-3 font-bold">Status</th>
                  <th className="text-right px-5 py-3 font-bold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-white/40">
                      Nenhum usuário encontrado.
                    </td>
                  </tr>
                )}
                {data.rows.map((u) => (
                  <UserRow
                    key={u.id}
                    user={u}
                    isSuperAdmin={isSuperAdmin}
                    onBan={(banned) => banMut.mutate({ userId: u.id, banned })}
                    onRoleToggle={(role, action) =>
                      roleMut.mutate({ userId: u.id, role, action })
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-5 py-3 border-t border-white/5 text-[11px] text-white/40">
            <div>
              Página {data.page} · {data.rows.length} de {data.total} usuários
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-md bg-white/[0.04] border border-white/10 disabled:opacity-40 hover:text-white"
              >
                Anterior
              </button>
              <button
                disabled={data.rows.length < 50}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-md bg-white/[0.04] border border-white/10 disabled:opacity-40 hover:text-white"
              >
                Próxima
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function UserRow({
  user,
  isSuperAdmin,
  onBan,
  onRoleToggle,
}: {
  user: AdminUserRow;
  isSuperAdmin: boolean;
  onBan: (banned: boolean) => void;
  onRoleToggle: (role: AppRole, action: "grant" | "revoke") => void;
}) {
  const [open, setOpen] = useState(false);
  const isBanned =
    !!user.banned_until && new Date(user.banned_until).getTime() > Date.now();
  const isTeacher = user.roles.includes("teacher");

  return (
    <tr className="border-b border-white/5 hover:bg-white/[0.02] transition">
      <td className="px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-fuchsia-500 to-cyan-500 grid place-items-center text-[11px] font-bold uppercase">
            {(user.display_name || user.email || "?")[0]}
          </div>
          <div className="min-w-0">
            <div className="font-medium truncate max-w-[200px]">
              {user.display_name || "—"}
            </div>
            <div className="text-[11px] text-white/40 truncate max-w-[220px]">
              {user.email}
            </div>
          </div>
        </div>
      </td>
      <td className="px-5 py-3">
        <div className="flex flex-wrap gap-1">
          {user.roles.length === 0 && (
            <span className="text-[11px] text-white/30">—</span>
          )}
          {user.roles.map((r) => (
            <span
              key={r}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${roleBadge(r)}`}
            >
              {ROLE_LABELS[r]}
            </span>
          ))}
        </div>
      </td>
      <td className="px-5 py-3">
        {user.subscription_status ? (
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                user.subscription_status === "active" ? "bg-emerald-400" : "bg-white/30"
              }`}
            />
            {user.subscription_status}
            {user.plan && <span className="text-white/40">· {user.plan}</span>}
          </span>
        ) : (
          <span className="text-[11px] text-white/30">sem assinatura</span>
        )}
      </td>
      <td className="px-5 py-3 text-[11px] text-white/50">
        {user.last_sign_in_at
          ? new Date(user.last_sign_in_at).toLocaleString("pt-BR")
          : "nunca"}
      </td>
      <td className="px-5 py-3">
        {isBanned ? (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
            Banido
          </span>
        ) : (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            Ativo
          </span>
        )}
      </td>
      <td className="px-5 py-3 text-right relative">
        <button
          onClick={() => setOpen((o) => !o)}
          className="p-1.5 rounded-md hover:bg-white/5 text-white/60"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
        {open && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setOpen(false)}
            />
            <div className="absolute right-5 top-10 z-20 w-56 rounded-xl bg-[#0B0F1E] border border-white/10 shadow-2xl py-1 text-left">
              {isBanned ? (
                <MenuBtn
                  icon={RotateCcw}
                  onClick={() => {
                    onBan(false);
                    setOpen(false);
                  }}
                >
                  Reativar usuário
                </MenuBtn>
              ) : (
                <MenuBtn
                  icon={Ban}
                  danger
                  onClick={() => {
                    if (confirm("Banir este usuário?")) {
                      onBan(true);
                      setOpen(false);
                    }
                  }}
                >
                  Banir usuário
                </MenuBtn>
              )}
              <div className="my-1 border-t border-white/5" />
              {!isTeacher ? (
                <MenuBtn
                  icon={GraduationCap}
                  onClick={() => {
                    onRoleToggle("teacher", "grant");
                    setOpen(false);
                  }}
                >
                  Aprovar como professor
                </MenuBtn>
              ) : (
                <MenuBtn
                  icon={UserCheck}
                  onClick={() => {
                    onRoleToggle("teacher", "revoke");
                    setOpen(false);
                  }}
                >
                  Remover professor
                </MenuBtn>
              )}
              {isSuperAdmin && (
                <>
                  {!user.roles.includes("admin") ? (
                    <MenuBtn
                      icon={Shield}
                      onClick={() => {
                        onRoleToggle("admin", "grant");
                        setOpen(false);
                      }}
                    >
                      Promover a admin
                    </MenuBtn>
                  ) : (
                    <MenuBtn
                      icon={ShieldOff}
                      onClick={() => {
                        onRoleToggle("admin", "revoke");
                        setOpen(false);
                      }}
                    >
                      Remover admin
                    </MenuBtn>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </td>
    </tr>
  );
}

function MenuBtn({
  icon: Icon,
  children,
  onClick,
  danger,
}: {
  icon: typeof Crown;
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-white/5 ${
        danger ? "text-rose-300" : "text-white/80"
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      {children}
    </button>
  );
}

function roleBadge(r: AppRole) {
  switch (r) {
    case "super_admin":
      return "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30";
    case "admin":
      return "bg-amber-500/15 text-amber-300 border-amber-500/30";
    case "teacher":
      return "bg-cyan-500/15 text-cyan-300 border-cyan-500/30";
    case "moderator":
      return "bg-violet-500/15 text-violet-300 border-violet-500/30";
    default:
      return "bg-white/[0.04] text-white/60 border-white/10";
  }
}
