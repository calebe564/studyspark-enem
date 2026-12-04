-- Verificação do seed Provas Pro (Parte C). Rode após aplicar o seed.
SELECT status, count(*) FROM public.courses WHERE slug LIKE '%-para-o-enem' GROUP BY status;
SELECT c.slug, count(l.id) AS aulas, sum(CASE WHEN l.content_type='pdf' THEN 1 ELSE 0 END) AS aulas_pdf
FROM public.courses c LEFT JOIN public.course_lessons l ON l.course_id = c.id
WHERE c.slug LIKE '%-para-o-enem' GROUP BY c.slug ORDER BY c.slug;
SELECT c.slug, count(q.id) AS questoes
FROM public.courses c LEFT JOIN public.teacher_questions q ON q.course_id = c.id
WHERE c.slug LIKE '%-para-o-enem' GROUP BY c.slug ORDER BY c.slug;
SELECT c.slug, e.title, e.status, e.is_final_exam, e.passing_score,
  count(eq.question_id) AS questoes_da_prova
FROM public.courses c
JOIN public.teacher_exams e ON e.course_id = c.id AND e.is_final_exam = true
LEFT JOIN public.teacher_exam_questions eq ON eq.exam_id = e.id
WHERE c.slug LIKE '%-para-o-enem'
GROUP BY c.slug, e.title, e.status, e.is_final_exam, e.passing_score
ORDER BY c.slug;
