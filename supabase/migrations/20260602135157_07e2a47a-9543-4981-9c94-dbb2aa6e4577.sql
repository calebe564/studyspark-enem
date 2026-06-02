-- Etapa 1: Sistema de Turmas (Classes)

-- ============ 1. ENUM e TABELAS ============

CREATE TYPE public.class_member_role AS ENUM ('teacher', 'assistant', 'student');

-- Turmas
CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL, -- professor responsável (referencia auth.users)
  name text NOT NULL CHECK (length(name) BETWEEN 2 AND 120),
  description text CHECK (description IS NULL OR length(description) <= 2000),
  subject text CHECK (subject IS NULL OR length(subject) <= 80),
  invite_code text NOT NULL UNIQUE CHECK (length(invite_code) = 6),
  plan_slug text CHECK (plan_slug IS NULL OR length(plan_slug) <= 80),
  is_active boolean NOT NULL DEFAULT true,
  max_students integer CHECK (max_students IS NULL OR max_students > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_classes_owner ON public.classes(owner_id);
CREATE INDEX idx_classes_invite_code ON public.classes(invite_code);
CREATE INDEX idx_classes_plan_slug ON public.classes(plan_slug) WHERE plan_slug IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.classes TO authenticated;
GRANT ALL ON public.classes TO service_role;

-- Matrículas (membros da turma)
CREATE TABLE public.class_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role public.class_member_role NOT NULL DEFAULT 'student',
  joined_via text NOT NULL DEFAULT 'code' CHECK (joined_via IN ('code','link','plan','manual')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, user_id)
);

CREATE INDEX idx_class_members_user ON public.class_members(user_id);
CREATE INDEX idx_class_members_class ON public.class_members(class_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_members TO authenticated;
GRANT ALL ON public.class_members TO service_role;

-- ============ 2. FUNÇÕES SECURITY DEFINER (anti-recursão RLS) ============

CREATE OR REPLACE FUNCTION public.is_class_member(_user_id uuid, _class_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.class_members WHERE class_id = _class_id AND user_id = _user_id);
$$;

CREATE OR REPLACE FUNCTION public.is_class_teacher(_user_id uuid, _class_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.classes WHERE id = _class_id AND owner_id = _user_id
  ) OR EXISTS (
    SELECT 1 FROM public.class_members
    WHERE class_id = _class_id AND user_id = _user_id AND role IN ('teacher','assistant')
  );
$$;

-- Gera código único de 6 chars (alfabeto sem 0/O/1/I/L)
CREATE OR REPLACE FUNCTION public.generate_class_invite_code()
RETURNS text LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
  attempt int := 0;
BEGIN
  LOOP
    code := '';
    FOR i IN 1..6 LOOP
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.classes WHERE invite_code = code);
    attempt := attempt + 1;
    IF attempt > 20 THEN RAISE EXCEPTION 'Could not generate unique invite code'; END IF;
  END LOOP;
  RETURN code;
END $$;

-- Auto-matrícula por plano (chamada pelo webhook do Stripe)
CREATE OR REPLACE FUNCTION public.auto_enroll_user_in_plan_classes(_user_id uuid, _plan_slug text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  enrolled_count int := 0;
BEGIN
  IF _plan_slug IS NULL OR length(_plan_slug) = 0 THEN RETURN 0; END IF;
  INSERT INTO public.class_members (class_id, user_id, role, joined_via)
  SELECT c.id, _user_id, 'student', 'plan'
  FROM public.classes c
  WHERE c.plan_slug = _plan_slug AND c.is_active = true
  ON CONFLICT (class_id, user_id) DO NOTHING;
  GET DIAGNOSTICS enrolled_count = ROW_COUNT;
  RETURN enrolled_count;
END $$;

-- ============ 3. TRIGGERS ============

CREATE TRIGGER trg_classes_updated_at
  BEFORE UPDATE ON public.classes
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Auto-set invite_code se não fornecido
CREATE OR REPLACE FUNCTION public.set_class_invite_code()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.invite_code IS NULL OR length(NEW.invite_code) = 0 THEN
    NEW.invite_code := public.generate_class_invite_code();
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_classes_set_invite_code
  BEFORE INSERT ON public.classes
  FOR EACH ROW EXECUTE FUNCTION public.set_class_invite_code();

-- Auto-adicionar dono como member 'teacher'
CREATE OR REPLACE FUNCTION public.add_class_owner_as_teacher()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.class_members (class_id, user_id, role, joined_via)
  VALUES (NEW.id, NEW.owner_id, 'teacher', 'manual')
  ON CONFLICT (class_id, user_id) DO NOTHING;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_classes_add_owner_member
  AFTER INSERT ON public.classes
  FOR EACH ROW EXECUTE FUNCTION public.add_class_owner_as_teacher();

-- ============ 4. RLS POLICIES ============

ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_members ENABLE ROW LEVEL SECURITY;

-- classes: dono vê suas; membros veem turmas em que estão; admin vê tudo
CREATE POLICY "Owner can read own classes" ON public.classes
  FOR SELECT USING (auth.uid() = owner_id);

CREATE POLICY "Members can read their classes" ON public.classes
  FOR SELECT USING (public.is_class_member(auth.uid(), id));

CREATE POLICY "Admins can read all classes" ON public.classes
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

-- Qualquer autenticado com role teacher/admin/super_admin pode criar turma
CREATE POLICY "Teachers can create classes" ON public.classes
  FOR INSERT WITH CHECK (
    auth.uid() = owner_id
    AND public.has_any_role(auth.uid(), ARRAY['teacher','admin','super_admin']::app_role[])
  );

CREATE POLICY "Owner can update own classes" ON public.classes
  FOR UPDATE USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Admins can update classes" ON public.classes
  FOR UPDATE USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Owner can delete own classes" ON public.classes
  FOR DELETE USING (auth.uid() = owner_id);

CREATE POLICY "Admins can delete classes" ON public.classes
  FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- Para descobrir uma turma via código antes de entrar: lookup público mínimo
-- (apenas SELECT por invite_code é coberto pelas server fns via service role)

-- class_members
CREATE POLICY "User can read own memberships" ON public.class_members
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Class teachers can read members" ON public.class_members
  FOR SELECT USING (public.is_class_teacher(auth.uid(), class_id));

CREATE POLICY "Admins can read all memberships" ON public.class_members
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "User can self-enroll as student" ON public.class_members
  FOR INSERT WITH CHECK (auth.uid() = user_id AND role = 'student');

CREATE POLICY "Teachers can add members" ON public.class_members
  FOR INSERT WITH CHECK (public.is_class_teacher(auth.uid(), class_id));

CREATE POLICY "User can leave own membership" ON public.class_members
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Teachers can remove members" ON public.class_members
  FOR DELETE USING (public.is_class_teacher(auth.uid(), class_id));

CREATE POLICY "Teachers can update member roles" ON public.class_members
  FOR UPDATE USING (public.is_class_teacher(auth.uid(), class_id))
  WITH CHECK (public.is_class_teacher(auth.uid(), class_id));
