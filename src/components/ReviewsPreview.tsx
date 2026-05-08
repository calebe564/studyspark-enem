import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BellRing, ChevronRight, Clock, AlertTriangle } from "lucide-react";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { ensureReviews, bucketReviews, areaInfo, formatRelative, type ReviewItem } from "@/lib/reviews";

export function ReviewsPreview() {
  const { plan, loaded } = useStudyPlan();
  const [items, setItems] = useState<ReviewItem[]>([]);

  useEffect(() => {
    if (!loaded) return;
    setItems(ensureReviews(plan));
  }, [loaded, plan]);

  const buckets = useMemo(() => bucketReviews(items), [items]);
  const urgent = [...buckets.overdue, ...buckets.today].slice(0, 3);

  return (
    <Card className="p-5 md:p-6 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
      <div className="flex items-center justify-between mb-4 relative">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-semibold">Revisões inteligentes</h2>
            <p className="text-xs text-muted-foreground">Curva 24h · 7d · 30d</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {buckets.overdue.length > 0 && (
            <Badge className="bg-destructive/15 text-destructive border-destructive/30 animate-pulse">
              <AlertTriangle className="w-3 h-3 mr-1" /> {buckets.overdue.length} atrasadas
            </Badge>
          )}
          <Button size="sm" variant="ghost" asChild>
            <Link to="/revisoes">
              Ver todas <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </Button>
        </div>
      </div>

      {urgent.length === 0 ? (
        <div className="text-sm text-muted-foreground py-4 text-center">
          Sem revisões pendentes 🎉 Volte amanhã.
        </div>
      ) : (
        <div className="space-y-2 relative">
          {urgent.map((it) => {
            const area = areaInfo(it.area);
            return (
              <Link
                key={it.id}
                to="/revisoes"
                className="flex items-center gap-3 p-3 rounded-xl border bg-card/60 hover:border-primary/40 transition-all"
              >
                <span className="w-1 h-10 rounded-full" style={{ background: area.color }} />
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-muted-foreground">{area.name}</div>
                  <div className="font-medium text-sm truncate">{it.topic}</div>
                </div>
                <div className="text-xs text-muted-foreground flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3" />
                  {formatRelative(it.nextReviewAt)}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </Card>
  );
}
