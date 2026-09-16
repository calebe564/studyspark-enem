import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Radio, Calendar, PlayCircle, Video, ArrowLeft } from "lucide-react";
import { listLessons, type LessonLive } from "@/lib/lives.functions";

export const Route = createFileRoute("/lives")({
  component: LivesPage,
  head: () => ({
    meta: [
      { title: "Aulas ao vivo · PROVAZ" },
      { name: "description", content: "Assista lives ao vivo, replays e resumos das aulas." },
      { property: "og:title", content: "Aulas ao vivo · PROVAZ" },
      { property: "og:description", content: "Aulas ao vivo, replays e resumos automáticos." },
    ],
  }),
});

function LivesPage() {
  const fn = useServerFn(listLessons);
  const { data, isLoading } = useQuery({
    queryKey: ["lives", "all"],
    queryFn: () => fn({ data: {} }),
    refetchInterval: 15_000,
  });

  const lessons = data ?? [];
  const live = lessons.filter((l) => l.status === "live");
  const scheduled = lessons.filter((l) => l.status === "scheduled");
  const ended = lessons.filter((l) => l.status === "ended");

  return (
    <main className="min-h-screen bg-[#070A14] text-white">
      <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-white/50 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar
        </Link>

        <header>
          <div className="text-[11px] tracking-[0.25em] text-fuchsia-400 font-bold">
            AULAS AO VIVO
          </div>
          <h1 className="text-4xl font-display font-bold mt-1">Lives & Replays</h1>
          <p className="text-sm text-white/50 mt-2 max-w-2xl">
            Acompanhe aulas ao vivo, participe do chat e assista o replay com resumo gerado por IA.
          </p>
        </header>

        {isLoading ? (
          <div className="text-white/40">Carregando…</div>
        ) : lessons.length === 0 ? (
          <div className="p-10 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
            <Video className="w-10 h-10 mx-auto text-fuchsia-400" />
            <div className="font-semibold mt-3">Nenhuma aula publicada ainda</div>
            <div className="text-sm text-white/50 mt-1">
              Quando seu professor agendar uma live, ela aparece aqui.
            </div>
          </div>
        ) : (
          <>
            <Section
              icon={<Radio className="w-4 h-4 text-rose-400 animate-pulse" />}
              title="AO VIVO AGORA"
              empty="Nenhuma transmissão acontecendo agora."
              items={live}
              accent="from-rose-500/30 to-fuchsia-500/30"
            />
            <Section
              icon={<Calendar className="w-4 h-4 text-cyan-300" />}
              title="AGENDADAS"
              empty="Nenhuma aula agendada."
              items={scheduled}
              accent="from-cyan-500/20 to-indigo-500/20"
            />
            <Section
              icon={<PlayCircle className="w-4 h-4 text-emerald-300" />}
              title="REPLAYS"
              empty="Nenhuma gravação ainda."
              items={ended}
              accent="from-emerald-500/20 to-cyan-500/20"
            />
          </>
        )}
      </div>
    </main>
  );
}

function Section({
  icon,
  title,
  items,
  empty,
  accent,
}: {
  icon: React.ReactNode;
  title: string;
  items: LessonLive[];
  empty: string;
  accent: string;
}) {
  return (
    <section>
      <h2 className="flex items-center gap-2 text-[11px] tracking-[0.25em] font-bold text-white/60 mb-3">
        {icon} {title}
      </h2>
      {items.length === 0 ? (
        <div className="text-sm text-white/30 italic px-1">{empty}</div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((l) => (
            <LessonCard key={l.id} l={l} accent={accent} />
          ))}
        </div>
      )}
    </section>
  );
}

function LessonCard({ l, accent }: { l: LessonLive; accent: string }) {
  return (
    <Link
      to="/lives/$id"
      params={{ id: l.id }}
      className="group relative p-5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-fuchsia-400/40 transition overflow-hidden"
    >
      <div
        className={`absolute -inset-px rounded-xl bg-gradient-to-br ${accent} opacity-0 group-hover:opacity-100 transition pointer-events-none`}
      />
      <div className="relative space-y-2">
        <div className="flex items-center justify-between">
          <StatusBadge status={l.status} />
          {l.subject ? (
            <span className="text-[10px] uppercase tracking-widest text-white/40">{l.subject}</span>
          ) : null}
        </div>
        <div className="font-semibold leading-tight">{l.title}</div>
        {l.description ? (
          <div className="text-xs text-white/50 line-clamp-2">{l.description}</div>
        ) : null}
        <div className="text-[11px] text-white/40 pt-1">
          {new Date(l.scheduled_at).toLocaleString("pt-BR", {
            dateStyle: "short",
            timeStyle: "short",
          })}
        </div>
      </div>
    </Link>
  );
}

function StatusBadge({ status }: { status: LessonLive["status"] }) {
  const map = {
    live: "bg-rose-500/20 text-rose-300 border-rose-500/40",
    scheduled: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    ended: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    cancelled: "bg-white/5 text-white/40 border-white/10",
  } as const;
  const label = { live: "AO VIVO", scheduled: "AGENDADA", ended: "REPLAY", cancelled: "CANCELADA" }[
    status
  ];
  return (
    <span
      className={`text-[10px] font-bold tracking-widest px-2 py-0.5 rounded border ${map[status]}`}
    >
      {label}
    </span>
  );
}
