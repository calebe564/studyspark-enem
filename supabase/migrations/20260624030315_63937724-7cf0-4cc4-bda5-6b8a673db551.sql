
CREATE TABLE public.pricing_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  tagline text,
  badge text,
  monthly_price numeric(10,2) NOT NULL DEFAULT 0,
  annual_price numeric(10,2) NOT NULL DEFAULT 0,
  annual_from_price numeric(10,2),
  benefits jsonb NOT NULL DEFAULT '[]'::jsonb,
  display_order int NOT NULL DEFAULT 0,
  highlight_color text NOT NULL DEFAULT '#7c3aed',
  is_active boolean NOT NULL DEFAULT true,
  is_highlighted boolean NOT NULL DEFAULT false,
  stripe_monthly_price_id text,
  stripe_annual_price_id text,
  cta_label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.pricing_plans TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pricing_plans TO authenticated;
GRANT ALL ON public.pricing_plans TO service_role;

ALTER TABLE public.pricing_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active plans"
  ON public.pricing_plans FOR SELECT
  USING (is_active = true OR public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]));

CREATE POLICY "Admins can insert plans"
  ON public.pricing_plans FOR INSERT
  TO authenticated
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]));

CREATE POLICY "Admins can update plans"
  ON public.pricing_plans FOR UPDATE
  TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]));

CREATE POLICY "Admins can delete plans"
  ON public.pricing_plans FOR DELETE
  TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]));

CREATE TRIGGER pricing_plans_touch_updated_at
  BEFORE UPDATE ON public.pricing_plans
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.pricing_plans (slug, name, tagline, badge, monthly_price, annual_price, annual_from_price, benefits, display_order, highlight_color, is_active, is_highlighted, stripe_monthly_price_id, stripe_annual_price_id, cta_label)
VALUES
  (
    'free',
    'Norta Free',
    'Comece sua jornada hoje, sem pagar nada.',
    NULL,
    0, 0, NULL,
    '["Acesso a aulas gratuitas selecionadas","Conteúdo introdutório","1 simulado por mês","Banco de questões limitado","Ranking básico","IA limitada"]'::jsonb,
    1,
    '#64748b',
    true,
    false,
    NULL, NULL,
    'Começar Gratuitamente'
  ),
  (
    'premium',
    'Norta Premium',
    'O plano mais escolhido por quem busca aprovação.',
    '⭐ MAIS POPULAR',
    39.90, 297.00, 478.80,
    '["Todos os cursos liberados","Todas as disciplinas do ENEM","Simulados ilimitados","Banco de questões completo","Redações ilimitadas","Correções de redação","Certificados","IA integrada","Ranking completo","Plano de estudos","Atualizações constantes"]'::jsonb,
    2,
    '#7c3aed',
    true,
    true,
    'premium_monthly', 'premium_annual',
    'Assinar Premium'
  ),
  (
    'elite',
    'Norta Elite',
    'A melhor experiência para acelerar sua aprovação.',
    '🔥 MELHOR EXPERIÊNCIA',
    59.90, 497.00, 718.80,
    '["Tudo do Premium","Correção prioritária","Atendimento prioritário","Simulados exclusivos","Conteúdos avançados","Turmas especiais","Eventos exclusivos","Recursos liberados antecipadamente"]'::jsonb,
    3,
    '#f59e0b',
    true,
    false,
    'elite_monthly', 'elite_annual',
    'Assinar Elite'
  );
