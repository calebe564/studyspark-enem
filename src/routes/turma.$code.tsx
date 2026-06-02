import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, BookOpen, GraduationCap, Users } from "lucide-react";
import { getClassByInviteCode, joinClassByInviteCode } from "@/lib/classes.functions";

export const Route = createFileRoute("/turma/$code")({
  component: () => (
    <RoleGuard allow={["super_admin", "admin", "teacher", "student"]}>
      <Page />
    </RoleGuard>
  ),
  head: () => ({
    meta: [
      { title: "Entrar em turma" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Page() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const fetchClass = useServerFn(getClassByInviteCode);
  const join = useServerFn(joinClassByInviteCode);
  const upper = code.toUpperCase();

  const { data, isLoading } = useQuery({
    queryKey: ["class-by-code", upper],
    queryFn: () => fetchClass({ data: { code: upper } }),
  });

  const m = useMutation({
    mutationFn: () => join({ data: { code: upper, via: "link" } }),
    onSuccess: () => {
      toast.success("Você entrou na turma!");
      navigate({ to: "/turmas" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return <main className="min-h-screen grid place-items-center bg-[#070A14] text-white/40">Carregando…</main>;
  }
  if (!data?.class) {
    return (
      <main className="min-h-screen grid place-items-center bg-[#070A14] text-white p-6">
        <div className="text-center max-w-md space-y-3">
          <BookOpen className="w-12 h-12 text-rose-400 mx-auto" />
          <h1 className="text-2xl font-display font-bold">Turma não encontrada</h1>
          <p className="text-sm text-white/60">
            O código <span className="font-mono">{upper}</span> não existe ou a turma está inativa.
          </p>
          <Button asChild variant="secondary">
            <Link to="/turmas">Voltar para minhas turmas</Link>
          </Button>
        </div>
      </main>
    );
  }

  const cls = data.class;
  return (
    <main className="min-h-screen bg-[#070A14] text-white">
      <div className="max-w-xl mx-auto px-6 py-16">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-500 grid place-items-center">
              <GraduationCap className="w-6 h-6 text-black" />
            </div>
            <div>
              <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold">CONVITE PARA TURMA</div>
              <h1 className="text-2xl font-display font-bold">{cls.name}</h1>
            </div>
          </div>

          {cls.subject ? <Badge variant="secondary">{cls.subject}</Badge> : null}
          {cls.description ? <p className="text-sm text-white/70">{cls.description}</p> : null}

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-lg bg-black/30 border border-white/5">
              <div className="text-[10px] uppercase tracking-widest text-white/40">Professor</div>
              <div className="font-medium mt-0.5">{cls.teacher_name ?? "—"}</div>
            </div>
            <div className="p-3 rounded-lg bg-black/30 border border-white/5">
              <div className="text-[10px] uppercase tracking-widest text-white/40 flex items-center gap-1">
                <Users className="w-3 h-3" /> Alunos
              </div>
              <div className="font-medium mt-0.5">{cls.student_count}</div>
            </div>
          </div>

          {data.alreadyMember ? (
            <div className="space-y-3">
              <div className="text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3">
                Você já está nesta turma.
              </div>
              <Button asChild className="w-full bg-emerald-500 hover:bg-emerald-400 text-black">
                <Link to="/turmas">Ir para minhas turmas <ArrowRight className="w-4 h-4 ml-1" /></Link>
              </Button>
            </div>
          ) : (
            <Button
              onClick={() => m.mutate()}
              disabled={m.isPending}
              className="w-full bg-cyan-500 hover:bg-cyan-400 text-black"
            >
              {m.isPending ? "Entrando…" : "Entrar nesta turma"}
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}
