-- Fluxo "Solicitar aumento de plano": o diretor pede, o admin aprova/rejeita.
-- Aprovar troca o plano/limite da escola e cria um novo contrato (o antigo
-- nunca é apagado, mesmo padrão já usado pra renovação).

CREATE TABLE IF NOT EXISTS public.school_plan_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  current_plan_id uuid NULL REFERENCES public.school_plans(id),
  requested_plan_id uuid NOT NULL REFERENCES public.school_plans(id),
  note text NULL,
  status text NOT NULL DEFAULT 'pending', -- pending | approved | rejected
  requested_by uuid NOT NULL REFERENCES auth.users(id),
  reviewed_by uuid NULL REFERENCES auth.users(id),
  reviewed_at timestamptz NULL,
  rejection_reason text NULL,
  resulting_contract_id uuid NULL REFERENCES public.school_contracts(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_school_plan_change_school ON public.school_plan_change_requests(school_id);
ALTER TABLE public.school_plan_change_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Directors view own school plan requests"
  ON public.school_plan_change_requests FOR SELECT
  USING (school_id IN (SELECT public.get_my_school_ids(auth.uid())));

CREATE POLICY "Directors create own school plan requests"
  ON public.school_plan_change_requests FOR INSERT
  WITH CHECK (
    school_id IN (SELECT public.get_my_school_ids(auth.uid()))
    AND requested_by = auth.uid()
  );

CREATE POLICY "Admins manage all plan requests"
  ON public.school_plan_change_requests FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

GRANT SELECT, INSERT ON public.school_plan_change_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_plan_change_requests TO service_role;
