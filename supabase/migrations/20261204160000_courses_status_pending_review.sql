-- Parte C (2026-12-04) — CHECK de courses.status.
--
-- BUG ENCONTRADO NO CHECK-UP: o código usa 5 status de curso
-- (draft, pending_review, published, rejected, archived — ver
-- COURSE_STATUSES em src/lib/teacher-courses.functions.ts e
-- src/lib/course-management.functions.ts), mas a tabela foi criada em
-- 2026-06 com CHECK (status IN ('draft','published','archived')) e
-- nenhuma migration posterior alterou esse CHECK. Consequência: o
-- professor não consegue "enviar para revisão" (setMyCourseStatus com
-- pending_review) nem o admin consegue reprovar um curso (setCourseStatus
-- com rejected) — o banco rejeita com violação de CHECK e a UI só mostra
-- um erro genérico. O fluxo de publicação de cursos estava quebrado no
-- nível do banco.
--
-- Esta migration amplia o CHECK para os 5 status que o código já usa.
-- Idempotente: só recria o CHECK se ele ainda for o antigo.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'courses_status_check'
      AND pg_get_constraintdef(oid) LIKE '%draft%'
      AND pg_get_constraintdef(oid) NOT LIKE '%pending_review%'
  ) THEN
    ALTER TABLE public.courses DROP CONSTRAINT courses_status_check;
    ALTER TABLE public.courses
      ADD CONSTRAINT courses_status_check
      CHECK (status IN ('draft', 'pending_review', 'published', 'rejected', 'archived'));
  END IF;
END $$;
