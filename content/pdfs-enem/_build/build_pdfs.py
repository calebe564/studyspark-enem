#!/usr/bin/env python3
"""Converte as aulas em Markdown (content/pdfs-enem/_md/<materia>/*.md)
em PDFs formatados em content/pdfs-enem/<materia>/*.pdf.

Uso:  PYTHONPATH=/home/hatch/.local/lib/python3.12/site-packages \
      python3 build_pdfs.py [--check]
"""
import re
import sys
from pathlib import Path

from fpdf import FPDF

BASE = Path(__file__).resolve().parent.parent  # content/pdfs-enem/
MD_DIR = BASE / "_md"
FONT_DIR = Path("/usr/share/fonts/truetype/liberation")

BLUE = (27, 58, 92)       # azul escuro
ACCENT = (214, 90, 20)    # laranja
LIGHT_BG = (240, 244, 248)
GREY = (90, 100, 110)
DARK = (30, 30, 30)

SUBJECTS = {
    "portugues": "Língua Portuguesa",
    "matematica": "Matemática",
    "fisica": "Física",
    "quimica": "Química",
    "biologia": "Biologia",
    "historia": "História",
    "geografia": "Geografia",
    "filosofia": "Filosofia",
    "sociologia": "Sociologia",
    "ingles": "Inglês",
    "espanhol": "Espanhol",
    "redacao": "Redação",
}


class LessonPDF(FPDF):
    def __init__(self, subject, lesson_title, lesson_no):
        super().__init__(format="A4", unit="mm")
        self.subject = subject
        self.lesson_title = lesson_title
        self.lesson_no = lesson_no
        self.set_auto_page_break(auto=True, margin=20)
        self.add_font("Serif", "", str(FONT_DIR / "LiberationSerif-Regular.ttf"))
        self.add_font("Serif", "B", str(FONT_DIR / "LiberationSerif-Bold.ttf"))
        self.add_font("Serif", "I", str(FONT_DIR / "LiberationSerif-Italic.ttf"))
        self.add_font("Serif", "BI", str(FONT_DIR / "LiberationSerif-BoldItalic.ttf"))
        self.add_font("Sans", "", str(FONT_DIR / "LiberationSans-Regular.ttf"))
        self.add_font("Sans", "B", str(FONT_DIR / "LiberationSans-Bold.ttf"))
        self.add_font("Sans", "I", str(FONT_DIR / "LiberationSans-Italic.ttf"))
        self._on_cover = True

    # -- cabeçalho / rodapé ---------------------------------------------
    def header(self):
        if self._on_cover or self.page_no() == 1:
            return
        self.set_font("Sans", "", 8)
        self.set_text_color(*GREY)
        self.cell(0, 6, f"Provas Pro  •  {self.subject}  •  Aula {self.lesson_no}",
                 align="R")
        self.ln(8)
        self.set_draw_color(*LIGHT_BG)
        self.set_line_width(0.4)
        self.line(self.l_margin, self.get_y(), self.w - self.r_margin, self.get_y())
        self.ln(4)

    def footer(self):
        if self.page_no() == 1:
            return
        self.set_y(-15)
        self.set_font("Sans", "", 8)
        self.set_text_color(*GREY)
        self.cell(0, 10, f"Provas Pro — Preparação ENEM   •   Página {self.page_no() - 1}",
                 align="C")

    # -- capa ------------------------------------------------------------
    def cover(self):
        self.add_page()
        self._on_cover = True
        self.set_fill_color(*BLUE)
        self.rect(0, 0, self.w, 105, style="F")
        self.set_fill_color(*ACCENT)
        self.rect(0, 105, self.w, 3, style="F")
        self.set_y(28)
        self.set_x(20)
        self.set_font("Sans", "B", 13)
        self.set_text_color(255, 255, 255)
        self.cell(0, 8, "PROVAS PRO", new_x="LMARGIN", new_y="NEXT")
        self.set_font("Sans", "", 11)
        self.set_text_color(200, 215, 230)
        self.cell(0, 7, "Preparação ENEM  •  Material de estudo", new_x="LMARGIN", new_y="NEXT")
        self.ln(10)
        self.set_x(20)
        self.set_font("Sans", "B", 11)
        self.set_text_color(*ACCENT)
        # faixa laranja atrás do nome da matéria
        self.set_fill_color(255, 255, 255)
        self.set_text_color(*BLUE)
        self.cell(0, 9, f"  {self.subject.upper()}  •  AULA {self.lesson_no}",
                 new_x="LMARGIN", new_y="NEXT", fill=True)
        self.ln(6)
        self.set_x(20)
        self.set_font("Sans", "B", 26)
        self.set_text_color(255, 255, 255)
        self.multi_cell(170, 11, self.lesson_title)
        self.set_y(125)
        self.set_x(20)
        self.set_font("Serif", "", 11.5)
        self.set_text_color(*DARK)
        self.multi_cell(170, 7,
                        "Teoria clara e direta, exemplos resolvidos e questões de "
                        "fixação com gabarito comentado — tudo focado no que o ENEM "
                        "realmente cobra.")
        self.ln(6)
        self.set_x(20)
        self.set_font("Sans", "", 9.5)
        self.set_text_color(*GREY)
        self.multi_cell(170, 6,
                        "Como usar esta aula: leia a teoria com atenção, acompanhe os "
                        "exemplos resolvidos passo a passo e só depois tente as questões "
                        "de fixação sem olhar o gabarito. Revise os comentários das "
                        "questões que errar — é ali que o aprendizado se consolida.")
        self._on_cover = False

    # -- elementos de conteúdo ------------------------------------------
    def h2(self, text):
        self.ln(3)
        if self.get_y() > 240:
            self.add_page()
        self.set_font("Sans", "B", 14)
        self.set_text_color(*BLUE)
        self.multi_cell(0, 8, text)
        self.set_draw_color(*ACCENT)
        self.set_line_width(0.8)
        self.line(self.l_margin, self.get_y() + 1, self.l_margin + 18,
                  self.get_y() + 1)
        self.ln(4)

    def h3(self, text):
        self.ln(2)
        self.set_font("Sans", "B", 11.5)
        self.set_text_color(*BLUE)
        self.multi_cell(0, 7, text)
        self.ln(1)

    def para(self, text):
        self.set_font("Serif", "", 11)
        self.set_text_color(*DARK)
        self.multi_cell(0, 6.8, text, markdown=True)
        self.ln(1.5)

    def bullet(self, text, indent=8):
        x = self.get_x()
        self.set_font("Serif", "", 11)
        self.set_text_color(*DARK)
        self.set_x(x + indent)
        self.cell(5, 6.8, "•")
        self.multi_cell(0, 6.8, text, markdown=True)
        self.ln(0.5)

    def numbered(self, num, text):
        self.set_font("Serif", "", 11)
        self.set_text_color(*DARK)
        self.set_x(self.l_margin + 2)
        self.cell(8, 6.8, f"{num}.")
        self.multi_cell(0, 6.8, text, markdown=True)
        self.ln(1)

    def alt(self, label, text):
        self.set_font("Serif", "", 11)
        self.set_text_color(*DARK)
        self.set_x(self.l_margin + 12)
        self.cell(7, 6.8, f"{label})")
        self.multi_cell(0, 6.8, text, markdown=True)
        self.ln(0.5)

    def quote(self, text):
        self.ln(1)
        y0 = self.get_y()
        self.set_fill_color(*LIGHT_BG)
        x0 = self.l_margin
        w = self.w - self.l_margin - self.r_margin
        self.set_font("Serif", "I", 10.5)
        self.set_text_color(*DARK)
        self.set_x(x0 + 4)
        self.multi_cell(w - 8, 6.5, text, markdown=True)
        y1 = self.get_y() + 2
        self.rect(x0, y0, w, y1 - y0, style="F")
        # redesenha o texto por cima do fundo
        self.set_y(y0)
        self.set_x(x0 + 4)
        self.multi_cell(w - 8, 6.5, text, markdown=True)
        self.set_draw_color(*ACCENT)
        self.set_line_width(1.0)
        self.line(x0, y0, x0, y1)
        self.set_y(y1 + 2)

    def rule(self):
        self.ln(2)
        self.set_draw_color(*LIGHT_BG)
        self.set_line_width(0.5)
        self.line(self.l_margin, self.get_y(), self.w - self.r_margin, self.get_y())
        self.ln(3)


def md_inline(text):
    """Normaliza pequenas variações de Markdown para o parser do fpdf2."""
    return text.strip()


def build_one(md_path: Path, subject: str, lesson_no: str):
    lines = md_path.read_text(encoding="utf-8").splitlines()
    title = None
    body = []
    for ln in lines:
        if ln.startswith("# ") and title is None:
            title = ln[2:].strip()
            continue
        body.append(ln)
    if not title:
        title = md_path.stem
    pdf = LessonPDF(subject, title, lesson_no)
    pdf.cover()
    pdf.add_page()

    i = 0
    buf = []  # parágrafo acumulado

    def flush():
        if buf:
            pdf.para(" ".join(b.strip() for b in buf))
            buf.clear()

    while i < len(body):
        ln = body[i]
        s = ln.strip()
        if s.startswith("## "):
            flush()
            pdf.h2(s[3:].strip())
        elif s.startswith("### "):
            flush()
            pdf.h3(s[4:].strip())
        elif s == "---":
            flush()
            pdf.rule()
        elif s.startswith("> "):
            flush()
            q = [s[2:].strip()]
            i += 1
            while i < len(body) and body[i].strip().startswith("> "):
                q.append(body[i].strip()[2:].strip())
                i += 1
            pdf.quote(" ".join(q))
            continue
        elif s.startswith("- "):
            flush()
            pdf.bullet(md_inline(s[2:]))
        elif re.match(r"^\d+\.\s", s):
            flush()
            m = re.match(r"^(\d+)\.\s+(.*)$", s)
            text = m.group(2)
            j = i + 1
            cont = []
            alts = []
            while j < len(body):
                nxt = body[j].strip()
                if not nxt:
                    break
                if re.match(r"^\d+\.\s", nxt) or nxt.startswith(("## ", "### ", "- ", "> ")) or nxt == "---":
                    break
                am = re.match(r"^([a-e])\)\s+(.*)$", nxt)
                if am:
                    alts.append((am.group(1), am.group(2)))
                else:
                    cont.append(nxt)
                j += 1
            if cont:
                text = text + " " + " ".join(cont)
            if j > i + 1:
                i = j - 1
            pdf.numbered(m.group(1), md_inline(text))
            for label, atext in alts:
                pdf.alt(label, md_inline(atext))
        elif s == "":
            flush()
        else:
            buf.append(s)
        i += 1
    flush()

    out = BASE / md_path.parent.name / (md_path.stem + ".pdf")
    out.parent.mkdir(parents=True, exist_ok=True)
    pdf.output(str(out))
    return out, pdf.pages_count


def main():
    check_only = "--check" in sys.argv
    total = 0
    per_subject = {}
    for subj_dir in sorted(MD_DIR.iterdir()):
        if not subj_dir.is_dir():
            continue
        subject = SUBJECTS.get(subj_dir.name, subj_dir.name)
        for md in sorted(subj_dir.glob("*.md")):
            m = re.match(r"^(\d+)-", md.stem)
            lesson_no = m.group(1) if m else "?"
            if check_only:
                print(f"OK md: {md.relative_to(BASE)}")
            else:
                out, pages = build_one(md, subject, lesson_no)
                per_subject[subj_dir.name] = per_subject.get(subj_dir.name, 0) + 1
                total += 1
                print(f"{out.relative_to(BASE)}  ({pages} páginas)")
    print(f"\nTotal: {total} PDFs")
    for k, v in per_subject.items():
        print(f"  {k}: {v}")


if __name__ == "__main__":
    main()
