-- Terceira rodada Provas Pro (2026-12-04).
--
-- BUG: courses.total_lessons nunca era atualizado — era 0 na criação do curso
-- e nenhum código (nem trigger) o incrementava ao criar/publicar aulas.
-- Consequência: a página do curso, o marketplace, o painel do professor, o
-- admin e /meus-cursos mostravam "0 aulas", e o progresso do aluno em
-- /meus-cursos ficava sempre em 0% ("Começar"), mesmo com aulas concluídas.
-- Correção: trigger que mantém total_lessons = nº de aulas PUBLICADAS do
-- curso, + backfill que corrige todos os cursos existentes.
-- (listMyCourses também passa a contar as aulas publicadas ao vivo, para
-- /meus-cursos não depender só deste contador.)
CREATE OR REPLACE FUNCTION public.refresh_course_total_lessons()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE public.courses SET total_lessons = (
      SELECT count(*) FROM public.course_lessons
      WHERE course_id = OLD.course_id AND is_published = true
    ) WHERE id = OLD.course_id;
    RETURN OLD;
  ELSE
    UPDATE public.courses SET total_lessons = (
      SELECT count(*) FROM public.course_lessons
      WHERE course_id = NEW.course_id AND is_published = true
    ) WHERE id = NEW.course_id;
    RETURN NEW;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_course_lessons_total ON public.course_lessons;
CREATE TRIGGER trg_course_lessons_total
AFTER INSERT OR UPDATE OF is_published, course_id OR DELETE ON public.course_lessons
FOR EACH ROW EXECUTE FUNCTION public.refresh_course_total_lessons();

-- Backfill: corrige o contador de todos os cursos existentes.
UPDATE public.courses c SET total_lessons = (
  SELECT count(*) FROM public.course_lessons l
  WHERE l.course_id = c.id AND l.is_published = true
);
