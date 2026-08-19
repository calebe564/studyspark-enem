-- Nivelamento: adiciona tag de área ENEM aos cursos, permitindo recomendar
-- aulas com base no resultado do diagnóstico do aluno (diagnostic_attempts.plan.scores).

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS area text NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'courses_area_check'
  ) THEN
    ALTER TABLE public.courses
      ADD CONSTRAINT courses_area_check
      CHECK (area IS NULL OR area IN ('matematica','linguagens','humanas','natureza','redacao'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_courses_area ON public.courses(area) WHERE area IS NOT NULL;
