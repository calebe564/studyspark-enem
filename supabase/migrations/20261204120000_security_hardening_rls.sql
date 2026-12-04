-- Auditoria de segurança 2026-12-04 (Provas Pro / Provaz Pro).
--
-- 1) has_active_subscription passa a ignorar assinaturas Stripe de SANDBOX.
--    Assinaturas criadas manualmente por admin (environment NULL) continuam
--    valendo; só 'sandbox' é excluído.
-- 2) teacher_sales: nenhum usuário autenticado pode mais inserir venda
--    direta (um professor forjava `status='paid'` e liberava qualquer
--    curso). Só service_role (webhook Stripe / matrícula gratuita) insere.
-- 3) course_lessons / course_materials: leitura pública só de prévia ou
--    curso gratuito; o resto exige compra, assinatura ativa, professor ou
--    admin (antes, qualquer `is_published = true` era legível por qualquer
--    pessoa via PostgREST, contornando o player).

CREATE OR REPLACE FUNCTION public.has_active_subscription(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT
    public.is_founder_user(_user_id)
    OR EXISTS (
      SELECT 1 FROM public.subscriptions
      WHERE user_id = _user_id
        AND status IN ('active', 'trialing')
        AND (environment IS NULL OR environment = 'live')
        AND (current_period_end IS NULL OR current_period_end > now())
    );
$$;

-- 2) Vendas de cursos: só service_role insere.
DROP POLICY IF EXISTS "Teachers insert own sales" ON public.teacher_sales;

-- 3) Aulas: fim da leitura pública de conteúdo pago.
DROP POLICY IF EXISTS "Public read published lessons" ON public.course_lessons;
CREATE POLICY "Lessons readable by preview, buyer, subscriber, teacher or admin"
  ON public.course_lessons
  FOR SELECT USING (
    is_published = true
    AND (
      is_preview = true
      OR EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = course_id AND c.is_free = true
      )
      OR EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = course_id
          AND (c.teacher_id = auth.uid()
            OR has_role(auth.uid(), 'admin'::app_role)
            OR has_role(auth.uid(), 'super_admin'::app_role))
      )
      OR EXISTS (
        SELECT 1 FROM public.teacher_sales s
        WHERE s.course_id = course_lessons.course_id
          AND s.student_id = auth.uid()
          AND s.status = 'paid'
      )
      OR public.has_active_subscription(auth.uid())
    )
  );

-- 3b) Materiais (PDFs): mesma regra das aulas.
DROP POLICY IF EXISTS "Public read published materials" ON public.course_materials;
CREATE POLICY "Materials readable by preview, buyer, subscriber, teacher or admin"
  ON public.course_materials
  FOR SELECT USING (
    is_published = true
    AND (
      EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = course_id AND c.is_free = true
      )
      OR EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = course_id
          AND (c.teacher_id = auth.uid()
            OR has_role(auth.uid(), 'admin'::app_role)
            OR has_role(auth.uid(), 'super_admin'::app_role))
      )
      OR EXISTS (
        SELECT 1 FROM public.teacher_sales s
        WHERE s.course_id = course_materials.course_id
          AND s.student_id = auth.uid()
          AND s.status = 'paid'
      )
      OR public.has_active_subscription(auth.uid())
    )
  );
