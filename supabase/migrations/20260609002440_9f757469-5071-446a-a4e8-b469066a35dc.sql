
-- TEACHER PROFILES
CREATE TABLE public.teacher_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text UNIQUE NOT NULL,
  display_name text NOT NULL,
  headline text,
  bio text,
  avatar_url text,
  cover_url text,
  specialties text[] NOT NULL DEFAULT '{}',
  badges text[] NOT NULL DEFAULT '{}',
  social_instagram text,
  social_youtube text,
  social_linkedin text,
  total_students int NOT NULL DEFAULT 0,
  total_courses int NOT NULL DEFAULT 0,
  avg_rating numeric(3,2) NOT NULL DEFAULT 0,
  rating_count int NOT NULL DEFAULT 0,
  ranking_score numeric NOT NULL DEFAULT 0,
  is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.teacher_profiles TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.teacher_profiles TO authenticated;
GRANT ALL ON public.teacher_profiles TO service_role;

ALTER TABLE public.teacher_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teacher profiles are public"
  ON public.teacher_profiles FOR SELECT
  USING (true);

CREATE POLICY "Teachers manage own profile"
  ON public.teacher_profiles FOR ALL
  TO authenticated
  USING (auth.uid() = user_id AND public.has_role(auth.uid(), 'teacher'))
  WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'teacher'));

CREATE POLICY "Admins manage all teacher profiles"
  ON public.teacher_profiles FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE TRIGGER trg_teacher_profiles_updated
  BEFORE UPDATE ON public.teacher_profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX idx_teacher_profiles_ranking ON public.teacher_profiles (ranking_score DESC);
CREATE INDEX idx_teacher_profiles_featured ON public.teacher_profiles (is_featured) WHERE is_featured = true;

-- COURSES
CREATE TABLE public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  subtitle text,
  description text,
  cover_url text,
  trailer_url text,
  subject text NOT NULL,
  level text NOT NULL DEFAULT 'iniciante',
  language text NOT NULL DEFAULT 'pt-BR',
  price_cents int NOT NULL DEFAULT 0,
  original_price_cents int,
  is_free boolean NOT NULL DEFAULT false,
  duration_minutes int NOT NULL DEFAULT 0,
  total_lessons int NOT NULL DEFAULT 0,
  what_you_learn text[] NOT NULL DEFAULT '{}',
  requirements text[] NOT NULL DEFAULT '{}',
  tags text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft',
  published_at timestamptz,
  total_students int NOT NULL DEFAULT 0,
  avg_rating numeric(3,2) NOT NULL DEFAULT 0,
  rating_count int NOT NULL DEFAULT 0,
  is_featured boolean NOT NULL DEFAULT false,
  is_bestseller boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT courses_status_check CHECK (status IN ('draft','published','archived')),
  CONSTRAINT courses_level_check CHECK (level IN ('iniciante','intermediario','avancado'))
);

GRANT SELECT ON public.courses TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT ALL ON public.courses TO service_role;

ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published courses are public"
  ON public.courses FOR SELECT
  USING (status = 'published' OR teacher_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Teachers manage own courses"
  ON public.courses FOR ALL
  TO authenticated
  USING (auth.uid() = teacher_id AND public.has_role(auth.uid(), 'teacher'))
  WITH CHECK (auth.uid() = teacher_id AND public.has_role(auth.uid(), 'teacher'));

CREATE POLICY "Admins manage all courses"
  ON public.courses FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE TRIGGER trg_courses_updated
  BEFORE UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX idx_courses_published ON public.courses (published_at DESC) WHERE status = 'published';
CREATE INDEX idx_courses_teacher ON public.courses (teacher_id);
CREATE INDEX idx_courses_subject ON public.courses (subject);
CREATE INDEX idx_courses_featured ON public.courses (is_featured) WHERE is_featured = true;
CREATE INDEX idx_courses_search ON public.courses USING gin (to_tsvector('portuguese', title || ' ' || coalesce(subtitle,'') || ' ' || coalesce(description,'')));
