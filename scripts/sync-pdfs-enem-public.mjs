// Sincroniza os PDFs das aulas do ENEM (fonte em content/pdfs-enem/)
// para public/pdfs-enem/, de onde o app os serve como arquivos estáticos.
//
// Por que arquivos públicos e não o bucket `course-materials`?
// O upload para o Storage exigiria service key/CLI do Supabase, que não
// está disponível neste ambiente — e o conector Lovable não faz upload de
// arquivos. O acesso continua controlado: o player só pede a URL ao
// servidor depois de confirmar a compra (getLessonPdfUrl exige compra ou
// ser o professor); a URL pública em si é adivinhável, como qualquer
// arquivo estático — documentado como limitação conhecida (ver
// docs/decision-pdfs-enem-public.md, se existir, ou o comentário em
// my-courses.functions.ts). Se um dia os PDFs forem para o bucket, basta
// trocar o pdf_path da aula: o resolver aceita os dois formatos.
//
// Uso: node scripts/sync-pdfs-enem-public.mjs [--check]
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const SRC = new URL("../content/pdfs-enem/", import.meta.url).pathname;
const DST = new URL("../public/pdfs-enem/", import.meta.url).pathname;
const checkOnly = process.argv.includes("--check");

let copied = 0;
let missing = 0;
for (const subject of readdirSync(SRC).sort()) {
  const srcDir = join(SRC, subject);
  if (!statSync(srcDir).isDirectory() || subject.startsWith("_")) continue;
  const dstDir = join(DST, subject);
  if (!checkOnly) mkdirSync(dstDir, { recursive: true });
  for (const file of readdirSync(srcDir).sort()) {
    if (!file.endsWith(".pdf")) continue;
    const src = join(srcDir, file);
    const dst = join(dstDir, file);
    const stale =
      !existsSync(dst) || statSync(src).mtimeMs > statSync(dst).mtimeMs;
    if (!stale) continue;
    if (checkOnly) {
      missing++;
      console.log(`FALTA/DESATUALIZADO: pdfs-enem/${subject}/${file}`);
    } else {
      copyFileSync(src, dst);
      copied++;
    }
  }
}
if (checkOnly) {
  if (missing > 0) {
    console.error(`${missing} PDF(s) ausentes em public/pdfs-enem/. Rode sem --check para copiar.`);
    process.exit(1);
  }
  console.log("OK: todos os PDFs de content/pdfs-enem/ estão em public/pdfs-enem/.");
} else {
  console.log(`OK: ${copied} PDF(s) copiados para public/pdfs-enem/.`);
}
