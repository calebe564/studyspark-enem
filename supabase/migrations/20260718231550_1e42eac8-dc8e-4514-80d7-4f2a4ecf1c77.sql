
-- Coupons
CREATE TABLE public.teacher_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid REFERENCES public.courses(id) ON DELETE CASCADE,
  code text NOT NULL,
  discount_type text NOT NULL CHECK (discount_type IN ('percent','fixed')),
  discount_value integer NOT NULL CHECK (discount_value > 0),
  max_uses integer,
  uses_count integer NOT NULL DEFAULT 0,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, code)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_coupons TO authenticated;
GRANT ALL ON public.teacher_coupons TO service_role;
ALTER TABLE public.teacher_coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Teachers manage own coupons" ON public.teacher_coupons FOR ALL
  USING (auth.uid() = teacher_id OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (auth.uid() = teacher_id OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

-- Sales log
CREATE TABLE public.teacher_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  student_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  coupon_id uuid REFERENCES public.teacher_coupons(id) ON DELETE SET NULL,
  gross_cents integer NOT NULL DEFAULT 0,
  discount_cents integer NOT NULL DEFAULT 0,
  net_cents integer NOT NULL DEFAULT 0,
  platform_fee_cents integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'paid' CHECK (status IN ('paid','refunded','pending')),
  external_ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_sales TO authenticated;
GRANT ALL ON public.teacher_sales TO service_role;
ALTER TABLE public.teacher_sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Teachers read own sales" ON public.teacher_sales FOR SELECT
  USING (auth.uid() = teacher_id OR auth.uid() = student_id OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "Teachers insert own sales" ON public.teacher_sales FOR INSERT
  WITH CHECK (auth.uid() = teacher_id OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE INDEX idx_teacher_coupons_teacher ON public.teacher_coupons(teacher_id);
CREATE INDEX idx_teacher_sales_teacher ON public.teacher_sales(teacher_id, created_at DESC);
CREATE INDEX idx_teacher_sales_course ON public.teacher_sales(course_id);

CREATE TRIGGER trg_teacher_coupons_updated_at BEFORE UPDATE ON public.teacher_coupons
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
