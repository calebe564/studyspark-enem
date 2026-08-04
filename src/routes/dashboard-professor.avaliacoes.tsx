import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Star, Search, MessageSquareReply } from "lucide-react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherCard } from "@/components/teacher/TeacherCard";
import { listTeacherReviews, replyToReview } from "@/lib/teacher-reviews.functions";

export const Route = createFileRoute("/dashboard-professor/avaliacoes")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Avaliações · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <Reviews />
      </TeacherLayout>
    </RoleGuard>
  );
}

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${i <= n ? "text-amber-300 fill-amber-300" : "text-white/20"}`}
        />
      ))}
    </span>
  );
}

function Reviews() {
  const fetchReviews = useServerFn(listTeacherReviews);
  const reply = useServerFn(replyToReview);
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [rating, setRating] = useState<string>("all");
  const [onlyUnanswered, setOnlyUnanswered] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["teacher-reviews", search, rating, onlyUnanswered],
    queryFn: () =>
      fetchReviews({
        data: {
          search: search || undefined,
          rating: rating === "all" ? undefined : Number(rating),
          onlyUnanswered,
        },
      }),
    staleTime: 30_000,
  });

  const mut = useMutation({
    mutationFn: (v: { id: string; reply: string }) => reply({ data: v }),
    onSuccess: (_r, v) => {
      toast.success("Resposta publicada");
      setDraft((d) => ({ ...d, [v.id]: "" }));
      qc.invalidateQueries({ queryKey: ["teacher-reviews"] });
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível responder"),
  });

  const overview = data?.overview;
  const reviews = data?.reviews ?? [];

  return (
    <div className="p-4 md:p-6 space-y-5">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-amber-300">
          <Star className="w-4 h-4" /> Crescimento · Avaliações
        </div>
        <h1 className="text-2xl md:text-3xl font-bold">Avaliações recebidas</h1>
        <p className="text-white/60 text-sm">
          Nota média, comentários dos alunos e respostas públicas.
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <TeacherCard glow="amber" className="p-5">
          <div className="text-3xl font-bold tabular-nums">
            {(overview?.average ?? 0).toFixed(1)}
          </div>
          <Stars n={Math.round(overview?.average ?? 0)} />
          <div className="text-[11px] uppercase tracking-wider text-white/40 mt-2">Nota média</div>
        </TeacherCard>
        <TeacherCard glow="cyan" className="p-5">
          <div className="text-3xl font-bold tabular-nums">{overview?.total ?? 0}</div>
          <div className="text-[11px] uppercase tracking-wider text-white/40 mt-2">
            Avaliações
          </div>
        </TeacherCard>
        <TeacherCard glow="emerald" className="p-5">
          <div className="text-3xl font-bold tabular-nums">{overview?.pendingReplies ?? 0}</div>
          <div className="text-[11px] uppercase tracking-wider text-white/40 mt-2">
            Sem resposta
          </div>
        </TeacherCard>
      </div>

      <TeacherCard glow="none" className="p-4">
        <div className="space-y-2">
          {(overview?.distribution ?? []).map((d) => {
            const pct = overview?.total ? Math.round((d.count / overview.total) * 100) : 0;
            return (
              <div key={d.rating} className="flex items-center gap-3 text-xs text-white/60">
                <span className="w-8 tabular-nums">{d.rating}★</span>
                <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-amber-300/70" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-10 text-right tabular-nums">{d.count}</span>
              </div>
            );
          })}
        </div>
      </TeacherCard>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por aluno, curso ou comentário…"
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-white/[0.04] border border-white/10 text-sm placeholder:text-white/30 focus:outline-none focus:border-amber-400/40"
          />
        </div>
        <select
          value={rating}
          onChange={(e) => setRating(e.target.value)}
          className="h-10 px-3 rounded-lg bg-white/[0.04] border border-white/10 text-sm"
        >
          <option value="all">Todas as notas</option>
          {[5, 4, 3, 2, 1].map((r) => (
            <option key={r} value={r}>
              {r} estrelas
            </option>
          ))}
        </select>
        <button
          onClick={() => setOnlyUnanswered((v) => !v)}
          className={`h-10 px-3 rounded-lg border text-sm ${
            onlyUnanswered
              ? "bg-amber-400/10 border-amber-400/40 text-amber-200"
              : "bg-white/[0.04] border-white/10 text-white/60"
          }`}
        >
          Sem resposta
        </button>
      </div>

      {isLoading ? (
        <div className="text-white/50 text-sm">Carregando avaliações…</div>
      ) : reviews.length === 0 ? (
        <TeacherCard glow="none" className="p-10 text-center text-white/50 text-sm">
          Nenhuma avaliação encontrada ainda.
        </TeacherCard>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <TeacherCard key={r.id} glow="none" className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-medium text-sm">{r.student_name ?? "Aluno"}</div>
                  <div className="text-xs text-white/40">
                    {r.course_title ?? "Curso"} ·{" "}
                    {new Date(r.created_at).toLocaleDateString("pt-BR")}
                  </div>
                </div>
                <Stars n={r.rating} />
              </div>
              {r.comment && <p className="text-sm text-white/75">{r.comment}</p>}

              {r.reply ? (
                <div className="rounded-lg bg-emerald-400/5 border border-emerald-400/20 p-3">
                  <div className="text-[11px] uppercase tracking-wider text-emerald-300 mb-1">
                    Sua resposta
                  </div>
                  <p className="text-sm text-white/75">{r.reply}</p>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    value={draft[r.id] ?? ""}
                    onChange={(e) => setDraft((d) => ({ ...d, [r.id]: e.target.value }))}
                    placeholder="Responder publicamente…"
                    className="flex-1 h-9 px-3 rounded-lg bg-white/[0.04] border border-white/10 text-sm placeholder:text-white/30 focus:outline-none focus:border-emerald-400/40"
                  />
                  <button
                    disabled={!draft[r.id]?.trim() || mut.isPending}
                    onClick={() => mut.mutate({ id: r.id, reply: draft[r.id]!.trim() })}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-400/15 border border-emerald-400/30 text-emerald-200 text-sm disabled:opacity-40"
                  >
                    <MessageSquareReply className="w-4 h-4" />
                    Responder
                  </button>
                </div>
              )}
            </TeacherCard>
          ))}
        </div>
      )}
    </div>
  );
}
