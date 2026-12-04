#!/usr/bin/env python3
"""Gera o SQL de cadastro dos 12 cursos em PDF do ENEM (Parte C).

Lê o manifesto (content/pdfs-enem-manifest.json) e as aulas em Markdown
(content/pdfs-enem/_md/<materia>/*.md), extrai as 5 questões de fixação
de cada aula com gabarito, e emite supabase/seed-pdfs-enem.sql com:

  - 12 cursos (1 por matéria), preço PROVISÓRIO R$ 19,90 (1990 cents),
    status 'pending_review' — o preço final é confirmado pelo Calebe e o
    curso só vai à venda quando o admin publicar (o CHECK de courses.status
    já aceita 'pending_review' no banco ao vivo; ver migration
    20261204160000 para bancos criados só a partir das migrations).
  - 1 módulo ("Aulas em PDF") e 5 aulas em PDF por curso, em ordem,
    com pdf_path público (/pdfs-enem/<materia>/<arquivo>.pdf) e
    pdf_page_count lido do PDF com pdfinfo.
  - 300 questões (teacher_questions, multiple_choice, published) com
    choices [{key, text}], correct_answer = letra do gabarito e
    explanation = comentário do gabarito.
  - 1 prova final por curso (teacher_exams, published, is_final_exam,
    passing_score 70, 60 min) com as 25 questões do curso ligadas em
    teacher_exam_questions, em ordem (aula 1..5, questão 1..5).

IDs determinísticos (uuid5) + ON CONFLICT DO NOTHING: o seed é
idempotente e pode ser reaplicado sem duplicar nada.

Uso:
  python3 scripts/generate-pdfs-enem-seed.py --teacher-id <uuid-do-dono>
  python3 scripts/generate-pdfs-enem-seed.py --check   # só valida o conteúdo

Sem --teacher-id, usa o placeholder 11111111-1111-1111-1111-111111111111
e o SQL NÃO deve ser aplicado (a FK teacher_id -> auth.users falharia).
"""
import argparse
import json
import re
import subprocess
import sys
import unicodedata
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "content" / "pdfs-enem-manifest.json"
MD_DIR = ROOT / "content" / "pdfs-enem" / "_md"
PDF_DIR = ROOT / "content" / "pdfs-enem"
OUT_SQL = ROOT / "supabase" / "seed-pdfs-enem.sql"
OUT_VERIFY = ROOT / "supabase" / "seed-pdfs-enem-verify.sql"

PLACEHOLDER_TEACHER_ID = "11111111-1111-1111-1111-111111111111"
NS = uuid.uuid5(uuid.NAMESPACE_URL, "https://provaz.app/pdfs-enem-seed")

AREA = {
    "matematica": "matematica",
    "portugues": "linguagens",
    "ingles": "linguagens",
    "espanhol": "linguagens",
    "historia": "humanas",
    "geografia": "humanas",
    "filosofia": "humanas",
    "sociologia": "humanas",
    "fisica": "natureza",
    "quimica": "natureza",
    "biologia": "natureza",
    "redacao": "redacao",
}

PRICE_CENTS = 1990  # PROVISÓRIO — Calebe confirma o preço final
PASSING_SCORE = 70
EXAM_MINUTES = 60


def slugify(text: str) -> str:
    out = unicodedata.normalize("NFD", text.lower())
    out = "".join(c for c in out if unicodedata.category(c) != "Mn")
    out = re.sub(r"[^a-z0-9\s-]", "", out).strip()
    return re.sub(r"\s+", "-", out)[:80]


def uid(*parts: str) -> str:
    return str(uuid.uuid5(NS, ":".join(parts)))


def sql_str(value: str | None) -> str:
    if value is None:
        return "NULL"
    return "'" + value.replace("'", "''") + "'"


def sql_text_array(values: list[str]) -> str:
    inner = ",".join(sql_str(v) for v in values)
    return f"ARRAY[{inner}]::text[]"


def pdf_page_count(path: Path) -> int | None:
    try:
        r = subprocess.run(["pdfinfo", str(path)], capture_output=True, text=True, check=True)
        m = re.search(r"^Pages:\s+(\d+)", r.stdout, re.M)
        return int(m.group(1)) if m else None
    except Exception:
        return None


def parse_lesson(md_path: Path) -> list[dict]:
    """Extrai as 5 questões de fixação + gabarito de uma aula em MD."""
    text = md_path.read_text(encoding="utf-8")
    m = re.search(r"## Questões de fixação\n(.*?)\n## Gabarito comentado\n(.*?)$", text, re.S)
    if not m:
        raise ValueError(f"{md_path}: seções de questões/gabarito não encontradas")
    qtext, gtext = m.group(1), m.group(2)
    blocks = re.split(r"\n(?=\d+\. )", qtext.strip())
    gabs = re.findall(r"(\d+)\.\s+\*\*Letra ([A-E])\.\*\*\s*(.+)", gtext)
    gab_map = {int(n): (letter.lower(), expl.strip()) for n, letter, expl in gabs}
    if len(blocks) != 5:
        raise ValueError(f"{md_path}: esperado 5 questões, achado {len(blocks)}")
    if len(gab_map) != 5:
        raise ValueError(f"{md_path}: esperado 5 gabaritos, achado {len(gab_map)}")
    questions = []
    for i, block in enumerate(blocks, start=1):
        head, _, opts_text = block.partition("\na) ")
        statement = re.sub(r"^\d+\.\s*", "", head.strip())
        opts: dict[str, str] = {}
        for letter, opt in re.findall(r"(?m)^([a-e])\)\s*(.+)$", "a) " + opts_text):
            opts[letter] = opt.strip()
        if sorted(opts) != ["a", "b", "c", "d", "e"]:
            raise ValueError(f"{md_path} Q{i}: alternativas incompletas: {sorted(opts)}")
        letter, explanation = gab_map[i]
        questions.append({
            "number": i,
            "statement": statement,
            "choices": [{"key": k, "text": opts[k]} for k in "abcde"],
            "correct": letter,
            "explanation": explanation,
        })
    return questions


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--teacher-id", default=PLACEHOLDER_TEACHER_ID)
    ap.add_argument("--check", action="store_true", help="só valida o conteúdo")
    args = ap.parse_args()
    teacher_id = args.teacher_id
    placeholder = teacher_id == PLACEHOLDER_TEACHER_ID

    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    courses = manifest["cursos"]
    assert len(courses) == 12, f"esperado 12 cursos, achado {len(courses)}"

    rows_courses, rows_modules, rows_lessons = [], [], []
    rows_questions, rows_exams, rows_links = [], [], []
    total_questions = 0
    for course in courses:
        cid = course["id"]
        area = AREA[cid]
        course_id = uid("course", cid)
        slug = slugify(course["titulo"])
        rows_courses.append(
            "  (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, now())"
            % (
                sql_str(course_id), sql_str(teacher_id), sql_str(slug),
                sql_str(course["titulo"]), sql_str(course["descricao"]),
                sql_str(course["materia"]), sql_str(area),
                sql_str("iniciante"), "false", str(PRICE_CENTS),
                sql_str("pending_review"), "5",
                sql_text_array([course["materia"], "ENEM"]),
            )
        )
        module_id = uid("module", cid)
        rows_modules.append(
            "  (%s, %s, %s, %s, %s, %s)"
            % (sql_str(module_id), sql_str(course_id), sql_str("Aulas em PDF"),
               sql_str("As 5 aulas em PDF do curso."), "0", "true")
        )
        exam_id = uid("exam", cid)
        rows_exams.append(
            "  (%s, %s, %s, %s, %s, %s, %s, %s, %s)"
            % (
                sql_str(exam_id), sql_str(teacher_id), sql_str(course_id),
                sql_str(f"Prova final — {course['titulo']}"),
                sql_str("Prova final do curso: 25 questões de múltipla escolha "
                        "sobre as 5 aulas em PDF. Nota de corte 70%. Aprovado, "
                        "o certificado é emitido no perfil do aluno."),
                str(EXAM_MINUTES), str(PASSING_SCORE), sql_str("published"), "true",
            )
        )
        link_order = 0
        for aula in course["aulas"]:
            ordem = aula["ordem"]
            pdf_rel = aula["arquivo_pdf"].replace("content/pdfs-enem/", "")
            pdf_path = f"/pdfs-enem/{pdf_rel}"
            md_path = MD_DIR / cid / Path(pdf_rel).with_suffix(".md").name
            questions = parse_lesson(md_path)
            pages = pdf_page_count(PDF_DIR / pdf_rel)
            lesson_id = uid("lesson", cid, str(ordem))
            rows_lessons.append(
                "  (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
                % (
                    sql_str(lesson_id), sql_str(course_id), sql_str(module_id),
                    sql_str(aula["titulo"]),
                    sql_str(f"Aula {ordem} em PDF — {aula['titulo']} ({course['materia']} para o ENEM)."),
                    sql_str("pdf"), sql_str(pdf_path),
                    str(pages) if pages else "NULL", "0",
                    str(ordem - 1), "true", "false",
                )
            )
            for q in questions:
                qid = uid("question", cid, str(ordem), str(q["number"]))
                choices_json = json.dumps(q["choices"], ensure_ascii=False)
                rows_questions.append(
                    "  (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
                    % (
                        sql_str(qid), sql_str(teacher_id), sql_str(course_id),
                        sql_str(lesson_id), sql_str(course["materia"]),
                        sql_str(aula["titulo"]), sql_str(area),
                        sql_str("multiple_choice"), sql_str("media"),
                        sql_str(q["statement"]),
                        sql_str(choices_json) + "::jsonb",
                        sql_str(q["correct"]), sql_str(q["explanation"]),
                        sql_str("Provas Pro — PDF da aula"),
                        sql_text_array(["enem", cid]), "1", sql_str("published"),
                    )
                )
                rows_links.append(
                    "  (%s, %s, %s, %s, %s)"
                    % (sql_str(uid("link", cid, str(link_order))), sql_str(exam_id),
                       sql_str(qid), str(link_order), "1")
                )
                link_order += 1
                total_questions += 1

    print(f"cursos: {len(rows_courses)} | módulos: {len(rows_modules)} | "
          f"aulas: {len(rows_lessons)} | questões: {total_questions} | "
          f"provas finais: {len(rows_exams)} | vínculos: {len(rows_links)}")
    assert len(rows_lessons) == 60 and total_questions == 300 and len(rows_links) == 300
    if args.check:
        print("CHECK OK: conteúdo válido (12 cursos, 60 aulas, 300 questões).")
        return 0

    header = (
        "-- Seed Provas Pro — cursos em PDF do ENEM (Parte C, 2026-12-04).\n"
        "-- Gerado por scripts/generate-pdfs-enem-seed.py — NÃO edite à mão;\n"
        "-- regenere com --teacher-id <uuid-do-dono>.\n"
        f"-- Dono (teacher_id): {teacher_id}\n"
        + ("-- ATENÇÃO: teacher_id é o PLACEHOLDER — este SQL não deve ser aplicado.\n"
           if placeholder else "")
        + "-- Preço PROVISÓRIO R$ 19,90/curso (1990 cents). Calebe confirma o preço final.\n"
        "-- Cursos entram como 'pending_review': o admin publica após confirmar o preço.\n"
        "-- (O CHECK de courses.status já aceita pending_review no banco ao vivo;\n"
        "-- em um banco criado só a partir das migrations do repo, aplique antes\n"
        "-- supabase/migrations/20261204160000_courses_status_pending_review.sql.)\n"
        "BEGIN;\n\n"
    )
    sql = header
    sql += ("-- 1) Cursos (12)\n"
            "INSERT INTO public.courses\n"
            "  (id, teacher_id, slug, title, description, subject, area, level,\n"
            "   is_free, price_cents, status, total_lessons, tags, submitted_at)\nVALUES\n"
            + ",\n".join(rows_courses) +
            "\nON CONFLICT (id) DO NOTHING;\n\n")
    sql += ("-- 2) Módulos (1 por curso)\n"
            "INSERT INTO public.course_modules\n"
            "  (id, course_id, title, description, order_index, is_published)\nVALUES\n"
            + ",\n".join(rows_modules) +
            "\nON CONFLICT (id) DO NOTHING;\n\n")
    sql += ("-- 3) Aulas em PDF (60)\n"
            "INSERT INTO public.course_lessons\n"
            "  (id, course_id, module_id, title, description, content_type, pdf_path,\n"
            "   pdf_page_count, duration_seconds, order_index, is_published, is_preview)\nVALUES\n"
            + ",\n".join(rows_lessons) +
            "\nON CONFLICT (id) DO NOTHING;\n\n")
    sql += ("-- 4) Questões de fixação (300)\n"
            "INSERT INTO public.teacher_questions\n"
            "  (id, teacher_id, course_id, lesson_id, subject, topic, area, type,\n"
            "   difficulty, statement, choices, correct_answer, explanation, source,\n"
            "   tags, points, status)\nVALUES\n"
            + ",\n".join(rows_questions) +
            "\nON CONFLICT (id) DO NOTHING;\n\n")
    sql += ("-- 5) Provas finais (1 por curso)\n"
            "INSERT INTO public.teacher_exams\n"
            "  (id, teacher_id, course_id, title, description, duration_minutes,\n"
            "   passing_score, status, is_final_exam)\nVALUES\n"
            + ",\n".join(rows_exams) +
            "\nON CONFLICT (id) DO NOTHING;\n\n")
    sql += ("-- 6) Questões das provas finais (300 vínculos)\n"
            "INSERT INTO public.teacher_exam_questions\n"
            "  (id, exam_id, question_id, order_index, points)\nVALUES\n"
            + ",\n".join(rows_links) +
            "\nON CONFLICT (exam_id, question_id) DO NOTHING;\n\n"
            "COMMIT;\n")
    OUT_SQL.write_text(sql, encoding="utf-8")
    print(f"escrito: {OUT_SQL} ({len(sql)} bytes)")
    if placeholder:
        print("AVISO: gerado com teacher_id PLACEHOLDER — regenere com --teacher-id real.")
    verify = (
        "-- Verificação do seed Provas Pro (Parte C). Rode após aplicar o seed.\n"
        "SELECT status, count(*) FROM public.courses "
        "WHERE slug LIKE '%-para-o-enem' GROUP BY status;\n"
        "SELECT c.slug, count(l.id) AS aulas, "
        "sum(CASE WHEN l.content_type='pdf' THEN 1 ELSE 0 END) AS aulas_pdf\n"
        "FROM public.courses c LEFT JOIN public.course_lessons l ON l.course_id = c.id\n"
        "WHERE c.slug LIKE '%-para-o-enem' GROUP BY c.slug ORDER BY c.slug;\n"
        "SELECT c.slug, count(q.id) AS questoes\n"
        "FROM public.courses c LEFT JOIN public.teacher_questions q ON q.course_id = c.id\n"
        "WHERE c.slug LIKE '%-para-o-enem' GROUP BY c.slug ORDER BY c.slug;\n"
        "SELECT c.slug, e.title, e.status, e.is_final_exam, e.passing_score,\n"
        "  count(eq.question_id) AS questoes_da_prova\n"
        "FROM public.courses c\n"
        "JOIN public.teacher_exams e ON e.course_id = c.id AND e.is_final_exam = true\n"
        "LEFT JOIN public.teacher_exam_questions eq ON eq.exam_id = e.id\n"
        "WHERE c.slug LIKE '%-para-o-enem'\n"
        "GROUP BY c.slug, e.title, e.status, e.is_final_exam, e.passing_score\n"
        "ORDER BY c.slug;\n"
    )
    OUT_VERIFY.write_text(verify, encoding="utf-8")
    print(f"escrito: {OUT_VERIFY}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
