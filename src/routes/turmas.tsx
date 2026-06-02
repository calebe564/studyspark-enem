import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { BookOpen, KeyRound, LogIn } from "lucide-react";
import { joinClassByInviteCode, listMyEnrolledClasses } from "@/lib/classes.functions";

export const Route = createFileRoute("/turmas")({
  component: () => (
    <RoleGuard allow={["super_admin", "admin", "teacher", "student"]}>
      <Page />
    </RoleGuard>
  ),
  head: () => ({
    meta: [
      { title: "Minhas turmas" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Page() {
  const fetchList = useServerFn(listMyEnrolledClasses);
  const { data, isLoading } = useQuery({
    queryKey: ["my-enrolled-classes"],
    queryFn: () => fetchList(),
  });

  return (
    <main className="min-h-screen bg-[#070A14] text-white">
      <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
        <header>
          <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold">ÁREA DO ALUNO</div>
          <h1 className="text-3xl font-display font-bold mt-1">Minhas turmas</h1>
          <p className="text-sm text-white/50 mt-1">
            Entre em uma turma com o código que seu professor enviou.
          </p>
        </header>

        <JoinBox />

        {isLoading ? (
          <div className="text-white/40 text-sm">Carregando…</div>
        ) : !data?.classes.length ? (
          <div className="p-10 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
            <BookOpen className="w-10 h-10 mx-auto text-cyan-400" />
            <div className="font-semibold mt-3">Você ainda não está em nenhuma turma</div>
            <div className="text-sm text-white/50 mt-1">
              Use o campo acima para entrar com um código de 6 caracteres.
            </div>
          </div>
        ) : (
          <section className="grid sm:grid-cols-2 gap-4">
            {data.classes.map((c) => (
              <div
                key={c.id}
                className="p-5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-white/20 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">{c.name}</div>
                    {c.subject ? <div className="text-xs text-white/50">{c.subject}</div> : null}
                  </div>
                  <Badge className="bg-cyan-500/15 text-cyan-300 border-cyan-500/30">Matriculado</Badge>
                </div>
                <div className="text-xs text-white/40 mt-3">
                  Desde {new Date(c.joined_at).toLocaleDateString("pt-BR")}
                </div>
              </div>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}

function JoinBox() {
  const [code, setCode] = useState("");
  const navigate = useNavigate();
  const qc = useQueryClient();
  const join = useServerFn(joinClassByInviteCode);

  const m = useMutation({
    mutationFn: () => join({ data: { code: code.trim().toUpperCase(), via: "code" } }),
    onSuccess: () => {
      toast.success("Você entrou na turma!");
      setCode("");
      qc.invalidateQueries({ queryKey: ["my-enrolled-classes"] });
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível entrar"),
  });

  return (
    <div className="p-5 rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/[0.05] to-transparent">
      <div className="flex items-center gap-2 mb-3">
        <KeyRound className="w-4 h-4 text-cyan-400" />
        <h2 className="font-semibold">Entrar em uma turma</h2>
      </div>
      <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
        <div className="flex-1">
          <Label className="text-xs text-white/50">Código da turma</Label>
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))}
            placeholder="EX: A3K9PM"
            className="font-mono uppercase tracking-[0.3em] text-center text-lg"
            maxLength={6}
          />
        </div>
        <Button
          onClick={() => m.mutate()}
          disabled={code.length !== 6 || m.isPending}
          className="bg-cyan-500 hover:bg-cyan-400 text-black"
        >
          <LogIn className="w-4 h-4 mr-2" /> Entrar
        </Button>
      </div>
      <div className="text-[11px] text-white/40 mt-2">
        Recebeu um link? Pode acessar diretamente — vamos confirmar a entrada na tela seguinte.
      </div>
      <button
        type="button"
        onClick={() => code.length === 6 && navigate({ to: "/turma/$code", params: { code } })}
        className="text-[11px] text-cyan-300 hover:underline mt-1"
      >
        Ou pré-visualizar a turma antes de entrar →
      </button>
    </div>
  );
}
