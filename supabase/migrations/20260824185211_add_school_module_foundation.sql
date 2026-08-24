-- ============================================================================
-- MÓDULO ESCOLAS PARCEIRAS (B2B) — Fundação
-- ============================================================================
-- Implementa a base de dados para o modelo comercial de escolas: planos por
-- faixa de alunos, cadastro de escola/diretor, contratos com preço travado no
-- momento da contratação (alterar o preço do plano NUNCA afeta contrato já
-- assinado), turmas com código próprio, e o funil solicitação → aprovação.
--
-- Reaproveita o que já existe: enum public.app_role (nova role
-- 'school_director'), função public.has_role, e a integração Stripe já usada
-- pela assinatura Premium/Elite (mesma tabela de padrão de subscriptions,
-- price lookup_keys, checkout embutido) — nenhum gateway novo é introduzido.
-- ============================================================================

-- Nota: a role 'school_director' é adicionada em uma migração própria
-- (20260824185210_add_school_director_role.sql), seguindo o mesmo padrão já
-- usado neste projeto para toda alteração de enum (evita problema de
-- visibilidade do novo valor dentro da mesma transação de migração).

-- ---------------------------------------------------------------------------
-- 1. Planos (configuráveis pelo admin — nunca hardcoded no frontend)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.school_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE, -- ex: 'escola_100', 'escola_250', 'rede'
  name text NOT NULL, -- ex: 'PROVAZ Escola 250'
  tagline text NULL,
  student_limit integer NULL, -- null = sob consulta (plano Rede)
  price_monthly_cents integer NULL, -- null = sob consulta
  price_annual_cents integer NULL,
  is_custom_quote boolean NOT NULL DEFAULT false, -- true no plano Rede
  is_featured boolean NOT NULL DEFAULT false, -- "MAIS CONTRATADO"
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.school_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active school plans"
  ON public.school_plans FOR SELECT
  USING (is_active = true OR public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins manage school plans"
  ON public.school_plans FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Seed dos 5 planos reais definidos comercialmente (dado de configuração de
-- negócio real, não "dado fake" de UI — o admin pode editar tudo depois).
INSERT INTO public.school_plans (slug, name, tagline, student_limit, price_monthly_cents, price_annual_cents, is_custom_quote, is_featured, display_order)
VALUES
  ('escola_100', 'PROVAZ Escola 100', 'Para escolas menores que querem começar a transformar o acompanhamento dos alunos.', 100, 49900, 499000, false, false, 1),
  ('escola_250', 'PROVAZ Escola 250', 'Para escolas em crescimento que querem acompanhar suas turmas com mais profundidade.', 250, 89900, 899000, false, true, 2),
  ('escola_500', 'PROVAZ Escola 500', 'Para escolas que querem acompanhar centenas de alunos em uma única plataforma.', 500, 149000, 1490000, false, false, 3),
  ('escola_750', 'PROVAZ Escola 750', 'Para escolas maiores que precisam de escala e visão completa dos resultados.', 750, 199000, 1990000, false, false, 4),
  ('rede', 'PROVAZ Rede', 'Para redes e instituições com necessidades personalizadas.', NULL, NULL, NULL, true, false, 5)
ON CONFLICT (slug) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Escolas
-- ---------------------------------------------------------------------------
CREATE TYPE public.school_status AS ENUM (
  'pending', 'under_review', 'approved', 'rejected',
  'trial', 'active', 'overdue', 'suspended', 'cancelled', 'expired'
);

CREATE TABLE IF NOT EXISTS public.schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_code text NOT NULL UNIQUE, -- ex: 'PROV-7F29KX', gerado no backend
  cnpj text NOT NULL,
  legal_name text NOT NULL, -- razão social
  trade_name text NOT NULL, -- nome fantasia / nome da escola
  institutional_email text NOT NULL,
  phone text NULL,
  address_zip text NULL,
  address_street text NULL,
  address_number text NULL,
  address_complement text NULL,
  address_district text NULL,
  address_city text NULL,
  address_state text NULL,
  website text NULL,
  plan_id uuid NULL REFERENCES public.school_plans(id),
  student_limit integer NULL, -- snapshot do limite contratado
  status public.school_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_schools_cnpj ON public.schools (cnpj);
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;

-- Helper: escola(s) em que o usuário atual é diretor (security definer,
-- evita recursão de RLS — mesmo padrão de public.has_role).
CREATE OR REPLACE FUNCTION public.get_my_school_ids(_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT school_id FROM public.school_directors WHERE user_id = _user_id;
$$;

CREATE POLICY "Directors view own school"
  ON public.schools FOR SELECT
  USING (id IN (SELECT public.get_my_school_ids(auth.uid())));

CREATE POLICY "Admins manage all schools"
  ON public.schools FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- 3. Diretores (um usuário pode dirigir só a própria escola; uma escola pode
--    ter mais de um diretor/gestor)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.school_directors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  cpf text NULL,
  email text NOT NULL,
  phone text NULL,
  role_title text NULL, -- cargo (ex: "Diretor Pedagógico")
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, user_id)
);

ALTER TABLE public.school_directors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Directors view own school directors"
  ON public.school_directors FOR SELECT
  USING (school_id IN (SELECT public.get_my_school_ids(auth.uid())));

CREATE POLICY "Admins manage school directors"
  ON public.school_directors FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- 4. Turmas (cada uma com código próprio de vínculo)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.school_classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name text NOT NULL, -- ex: '3º Ano A'
  grade text NULL, -- série/ano
  classroom_code text NOT NULL UNIQUE, -- ex: '3A-82LK'
  code_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.school_classrooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Directors manage own school classrooms"
  ON public.school_classrooms FOR ALL
  USING (school_id IN (SELECT public.get_my_school_ids(auth.uid())))
  WITH CHECK (school_id IN (SELECT public.get_my_school_ids(auth.uid())));

CREATE POLICY "Admins manage all classrooms"
  ON public.school_classrooms FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- 5. Alunos vinculados à escola (o aluno continua usando o dashboard normal
--    da PROVAZ — isto só registra o vínculo, sem duplicar dado de progresso)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.school_students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  classroom_id uuid NULL REFERENCES public.school_classrooms(id) ON DELETE SET NULL,
  user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL, -- null até o aluno aceitar o convite
  full_name text NOT NULL,
  email text NOT NULL,
  cpf text NULL,
  registration_number text NULL, -- matrícula
  status text NOT NULL DEFAULT 'invited', -- invited | active | inactive
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_school_students_school ON public.school_students(school_id);
ALTER TABLE public.school_students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Directors manage own school students"
  ON public.school_students FOR ALL
  USING (school_id IN (SELECT public.get_my_school_ids(auth.uid())))
  WITH CHECK (school_id IN (SELECT public.get_my_school_ids(auth.uid())));

CREATE POLICY "Students view own school link"
  ON public.school_students FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Admins manage all school students"
  ON public.school_students FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- 6. Solicitações ("Sou escola") — antes da aprovação do admin
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.school_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.school_plans(id),
  billing_cycle text NOT NULL DEFAULT 'monthly', -- monthly | annual
  student_count_declared integer NOT NULL,
  school_data jsonb NOT NULL, -- CNPJ, razão social, endereço etc.
  director_data jsonb NOT NULL, -- nome, CPF, e-mail, telefone, cargo
  stripe_customer_id text NULL,
  stripe_payment_method_id text NULL,
  card_last4 text NULL,
  card_brand text NULL,
  terms_accepted_at timestamptz NULL,
  status text NOT NULL DEFAULT 'submitted', -- submitted | under_review | approved | rejected
  reviewed_by uuid NULL REFERENCES auth.users(id),
  reviewed_at timestamptz NULL,
  rejection_reason text NULL,
  resulting_school_id uuid NULL REFERENCES public.schools(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.school_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Requesters view own requests"
  ON public.school_requests FOR SELECT
  USING (requester_user_id = auth.uid());

CREATE POLICY "Requesters create own requests"
  ON public.school_requests FOR INSERT
  WITH CHECK (requester_user_id = auth.uid());

CREATE POLICY "Admins manage all requests"
  ON public.school_requests FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- 7. Contratos — preço travado no momento da assinatura (nunca sobrescrito
--    por mudança de preço do plano depois)
-- ---------------------------------------------------------------------------
CREATE TYPE public.school_contract_status AS ENUM (
  'draft', 'awaiting_signature', 'trial', 'active',
  'overdue', 'suspended', 'cancelled', 'expired', 'renewed'
);

CREATE TABLE IF NOT EXISTS public.school_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_number text NOT NULL UNIQUE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.school_plans(id),
  request_id uuid NULL REFERENCES public.school_requests(id),
  billing_cycle text NOT NULL, -- monthly | annual
  price_cents_snapshot integer NOT NULL, -- preço travado, independe de mudança futura do plano
  student_limit_snapshot integer NOT NULL,
  status public.school_contract_status NOT NULL DEFAULT 'draft',
  trial_start_date date NULL,
  trial_end_date date NULL,
  first_billing_date date NULL,
  contract_start_date date NOT NULL DEFAULT current_date,
  contract_end_date date NULL,
  cancelled_at timestamptz NULL,
  cancellation_reason text NULL,
  previous_contract_id uuid NULL REFERENCES public.school_contracts(id), -- renovação nunca apaga o anterior
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_school_contracts_school ON public.school_contracts(school_id);
ALTER TABLE public.school_contracts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Directors view own school contracts"
  ON public.school_contracts FOR SELECT
  USING (school_id IN (SELECT public.get_my_school_ids(auth.uid())));

CREATE POLICY "Admins manage all contracts"
  ON public.school_contracts FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- 8. Auditoria (quem aprovou, suspendeu, reativou etc.)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.school_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NULL REFERENCES public.schools(id) ON DELETE SET NULL,
  actor_user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL, -- ex: 'approved', 'suspended', 'reactivated', 'plan_changed'
  details jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.school_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read audit logs"
  ON public.school_audit_logs FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins insert audit logs"
  ON public.school_audit_logs FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---------------------------------------------------------------------------
-- Grants (mesmo padrão de acesso usado nas demais tabelas do projeto)
-- ---------------------------------------------------------------------------
GRANT SELECT ON public.school_plans TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_plans TO service_role;

GRANT SELECT ON public.schools, public.school_directors, public.school_classrooms,
  public.school_students, public.school_contracts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.schools, public.school_directors,
  public.school_classrooms, public.school_students, public.school_contracts,
  public.school_requests, public.school_audit_logs TO service_role;
GRANT SELECT, INSERT ON public.school_requests TO authenticated;
