
-- Coupons
CREATE TABLE public.marketing_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text,
  discount_type text NOT NULL CHECK (discount_type IN ('percent','fixed')),
  discount_value numeric NOT NULL DEFAULT 0,
  max_uses integer,
  used_count integer NOT NULL DEFAULT 0,
  valid_from timestamptz,
  valid_until timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_coupons TO authenticated;
GRANT ALL ON public.marketing_coupons TO service_role;
ALTER TABLE public.marketing_coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "super_admin manage coupons" ON public.marketing_coupons FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));

-- Campaigns
CREATE TABLE public.marketing_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  channel text NOT NULL CHECK (channel IN ('email','whatsapp','landing','multi')),
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','agendada','ativa','pausada','concluida')),
  audience text,
  subject text,
  content text,
  scheduled_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  sent_count integer NOT NULL DEFAULT 0,
  opened_count integer NOT NULL DEFAULT 0,
  clicked_count integer NOT NULL DEFAULT 0,
  converted_count integer NOT NULL DEFAULT 0,
  leads_count integer NOT NULL DEFAULT 0,
  revenue_cents bigint NOT NULL DEFAULT 0,
  coupon_id uuid REFERENCES public.marketing_coupons(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_campaigns TO authenticated;
GRANT ALL ON public.marketing_campaigns TO service_role;
ALTER TABLE public.marketing_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "super_admin manage campaigns" ON public.marketing_campaigns FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));

-- Landing pages
CREATE TABLE public.marketing_landing_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  headline text,
  subheadline text,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  cta_label text,
  cta_url text,
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','publicada','arquivada')),
  visits integer NOT NULL DEFAULT 0,
  conversions integer NOT NULL DEFAULT 0,
  campaign_id uuid REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_landing_pages TO authenticated;
GRANT ALL ON public.marketing_landing_pages TO service_role;
GRANT SELECT ON public.marketing_landing_pages TO anon;
ALTER TABLE public.marketing_landing_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "super_admin manage landings" ON public.marketing_landing_pages FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "published landings public read" ON public.marketing_landing_pages FOR SELECT TO anon
  USING (status = 'publicada');

-- Leads
CREATE TABLE public.marketing_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  email text,
  phone text,
  source text,
  status text NOT NULL DEFAULT 'novo' CHECK (status IN ('novo','qualificado','convertido','perdido')),
  value_cents bigint NOT NULL DEFAULT 0,
  campaign_id uuid REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL,
  landing_page_id uuid REFERENCES public.marketing_landing_pages(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_leads TO authenticated;
GRANT ALL ON public.marketing_leads TO service_role;
ALTER TABLE public.marketing_leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "super_admin manage leads" ON public.marketing_leads FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));

-- Messages
CREATE TABLE public.marketing_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('email','whatsapp')),
  recipient text NOT NULL,
  subject text,
  body text,
  status text NOT NULL DEFAULT 'enfileirado' CHECK (status IN ('enfileirado','enviado','falhou','aberto','clicado')),
  sent_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_messages TO authenticated;
GRANT ALL ON public.marketing_messages TO service_role;
ALTER TABLE public.marketing_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "super_admin manage messages" ON public.marketing_messages FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));

-- updated_at triggers
CREATE TRIGGER trg_marketing_coupons_updated BEFORE UPDATE ON public.marketing_coupons
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_marketing_campaigns_updated BEFORE UPDATE ON public.marketing_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_marketing_landings_updated BEFORE UPDATE ON public.marketing_landing_pages
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_marketing_leads_updated BEFORE UPDATE ON public.marketing_leads
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX idx_marketing_campaigns_status ON public.marketing_campaigns(status);
CREATE INDEX idx_marketing_leads_campaign ON public.marketing_leads(campaign_id);
CREATE INDEX idx_marketing_messages_campaign ON public.marketing_messages(campaign_id);
