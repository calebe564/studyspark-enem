import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { createCourseCheckout, getMyCourseAccess } from "@/lib/course-checkout.functions";
import { useAuth } from "@/hooks/useAuth";

interface Props { courseId: string; slug: string; isFree: boolean }

export function CourseBuyButton({ courseId, slug, isFree }: Props) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const access = useServerFn(getMyCourseAccess);
  const checkout = useServerFn(createCourseCheckout);
  const { data } = useQuery({
    queryKey: ["course-access", courseId, user?.id],
    queryFn: () => access({ data: { courseId } }),
    enabled: !!user,
  });

  const options = useMemo(() => ({
    fetchClientSecret: async () => {
      const r = await checkout({
        data: {
          courseId,
          environment: getStripeEnvironment(),
          returnUrl: `${window.location.origin}/curso/${slug}?compra=ok`,
        },
      });
      if ("error" in r) throw new Error(r.error);
      return r.clientSecret;
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [courseId, slug]);

  if (!user) {
    return (
      <Button asChild className="w-full mt-5 h-12 text-base gap-2">
        <Link to="/auth">Entrar para comprar</Link>
      </Button>
    );
  }
  if (data?.owned) {
    return (
      <Button asChild className="w-full mt-5 h-12 text-base gap-2">
        <Link to="/meus-cursos/$slug" params={{ slug }}>
          <CheckCircle2 className="h-4 w-4" />
          {data.isOwner ? "Você é o professor · Ver aulas" : "Assistir curso"}
        </Link>
      </Button>
    );
  }
  if (isFree) {
    return (
      <Button className="w-full mt-5 h-12 text-base gap-2" disabled>
        <CheckCircle2 className="h-4 w-4" />
        {data?.isOwner ? "Você é o professor" : isFree ? "Curso gratuito" : "Curso comprado"}
      </Button>
    );
  }
  return (
    <>
      <Button className="w-full mt-5 h-12 text-base gap-2" onClick={() => setOpen(true)}>
        <ShoppingCart className="h-4 w-4" /> Comprar agora
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Finalizar compra</DialogTitle></DialogHeader>
          {open && (
            <EmbeddedCheckoutProvider stripe={getStripe()} options={options}>
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
