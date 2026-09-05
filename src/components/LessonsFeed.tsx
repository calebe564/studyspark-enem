import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, Clock, Sparkles, PlayCircle } from "lucide-react";
import { getStudentLessonFeed } from "@/lib/student-lessons.functions";
import { AREAS } from "@/lib/studyPlan";

type LessonEntry = {
  id: string;
  title: string;
  description: string | null;
  durationSeconds: number;
  courseId: string;
  courseSlug: string | null;
  courseTitle: string;
  area: string | null;
  coverUrl: string | null;
};

const AREA_LABEL = Object.fromEntries(AREAS.map((a) => [a.key, a.name])) as Record<string, string>;

function formatDuration(seconds: number) {
  const min = Math.round(seconds / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)}h ${min % 60}min`;
}

function LessonRow({ lesson, highlight }: { lesson: LessonEntry; highlight?: boolean }) {
  const content = (
    <>
      <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
        <PlayCircle className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm truncate">{lesson.title}</div>
        <div className="text-xs text-muted-foreground truncate">{lesson.courseTitle}</div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {highlight && lesson.area && (
          <Badge variant="outline" className="text-[10px]">
            {AREA_LABEL[lesson.area] ?? lesson.area}
          </Badge>
        )}
        <span className="text-xs text-muted-foreground flex items-center gap-1">
          <Clock className="w-3 h-3" /> {formatDuration(lesson.durationSeconds)}
        </span>
      </div>
    </>
  );

  const base = "flex items-center gap-3 p-3 rounded-xl border bg-card/60 transition-all";

  // Sem curso publicado com endereço próprio não há para onde levar o aluno:
  // nesse caso a linha não finge ser clicável.
  if (!lesson.courseSlug) {
    return <div className={base}>{content}</div>;
  }

  return (
    <Link
      to="/curso/$slug"
      params={{ slug: lesson.courseSlug }}
      hash={`aula-${lesson.id}`}
      className={`${base} hover:border-primary/40 cursor-pointer`}
    >
      {content}
    </Link>
  );
}

export function LessonsFeed({
  ComingSoonView,
}: {
  ComingSoonView: (props: {
    icon: typeof GraduationCap;
    title: string;
    description: string;
  }) => React.ReactElement;
}) {
  const fetchFeed = useServerFn(getStudentLessonFeed);
  const [loaded, setLoaded] = useState(false);
  const [necessarias, setNecessarias] = useState<LessonEntry[]>([]);
  const [avulsas, setAvulsas] = useState<LessonEntry[]>([]);
  const [hasDiagnostic, setHasDiagnostic] = useState(false);

  useEffect(() => {
    let active = true;
    fetchFeed({ data: undefined })
      .then((res) => {
        if (!active) return;
        setNecessarias((res.necessarias ?? []) as LessonEntry[]);
        setAvulsas((res.avulsas ?? []) as LessonEntry[]);
        setHasDiagnostic(res.hasDiagnostic);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [fetchFeed]);

  const hasAnyLesson = necessarias.length > 0 || avulsas.length > 0;

  if (loaded && !hasAnyLesson) {
    return (
      <ComingSoonView
        icon={GraduationCap}
        title="Aulas chegando em breve"
        description="Estamos gravando e revisando as primeiras aulas com professores. Assim que estiverem prontas, elas aparecem aqui automaticamente — priorizadas conforme seu resultado no teste de nível."
      />
    );
  }

  return (
    <div className="space-y-5">
      {!hasDiagnostic && hasAnyLesson && (
        <div className="text-xs text-muted-foreground bg-muted/40 rounded-lg p-3">
          Faça o teste de nível para que a gente priorize as aulas certas para você.
        </div>
      )}

      {necessarias.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-semibold">Aulas para você</h3>
            <span className="text-xs text-muted-foreground">baseado no seu teste de nível</span>
          </div>
          <div className="space-y-2">
            {necessarias.map((l) => (
              <LessonRow key={l.id} lesson={l} highlight />
            ))}
          </div>
        </div>
      )}

      {avulsas.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <GraduationCap className="w-4 h-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">Aulas avulsas</h3>
          </div>
          <div className="space-y-2">
            {avulsas.map((l) => (
              <LessonRow key={l.id} lesson={l} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
