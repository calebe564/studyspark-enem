#!/usr/bin/env node
/**
 * Build-time brand guard.
 *
 * The current brand is **PROVAZ**. Any user-visible occurrence of the legacy
 * tokens below fails the build so that a regression cannot ship silently:
 *
 *   - `Be.` — old "Bom Estudo" wordmark (case-sensitive, preceded by non-letter).
 *   - `Norta` / `Norta Academy` — previous brand (case-sensitive, whole word).
 *
 * Lowercase internal identifiers such as the `norta-theme` localStorage key,
 * the `norta-offline` IndexedDB name and JSX component aliases like
 * `NortaIcon` are intentionally allowed: they are not rendered to end users
 * and renaming them would churn persisted data. The `\bNorta\b` rule matches
 * `Norta ` / `Norta.` / `Norta"` but NOT `NortaIcon` (no word boundary
 * between "Norta" and "Icon").
 *
 * Scans the working tree skipping build artifacts, deps, generated files,
 * and this script itself.
 *
 * Output:
 *   Human-readable report grouped by file, with line:col, the offending token
 *   highlighted, and 2 lines of surrounding context. Emits GitHub Actions
 *   `::error` annotations when GITHUB_ACTIONS=true so failures surface inline
 *   on PRs. Pass `--json` to emit a machine-readable JSON report on stdout
 *   (still exits non-zero on offenses); pass `--report=<path>` to also write
 *   a JSON artifact next to the CI logs.
 */
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(process.cwd());
const SELF = relative(ROOT, fileURLToPath(import.meta.url))
  .split(sep)
  .join("/");
const ARGS = process.argv.slice(2);
const JSON_MODE = ARGS.includes("--json");
const REPORT_ARG = ARGS.find((a) => a.startsWith("--report="));
const REPORT_PATH = REPORT_ARG ? REPORT_ARG.slice("--report=".length) : null;
const IS_GHA = process.env.GITHUB_ACTIONS === "true";
// Force color when the terminal supports it; disable in CI/JSON modes for cleaner logs.
const USE_COLOR = !JSON_MODE && !IS_GHA && process.stdout.isTTY;
const c = (code, s) => (USE_COLOR ? `\x1b[${code}m${s}\x1b[0m` : s);
const red = (s) => c("31", s);
const yellow = (s) => c("33", s);
const green = (s) => c("32", s);
const dim = (s) => c("2", s);
const bold = (s) => c("1", s);

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".output",
  ".nitro",
  ".tanstack",
  ".vite",
  ".cache",
  ".lovable",
  ".wrangler",
  "coverage",
  "public",
]);

// Path-prefix ignores (relative, POSIX). Historical migrations record the
// legacy brand names that were live at the time — do not rewrite them.
const IGNORED_PREFIXES = ["supabase/migrations/"];

const IGNORED_FILES = new Set([
  "src/routeTree.gen.ts",
  "bun.lockb",
  "package-lock.json",
  "yarn.lock",
  SELF,
]);

const SCANNED_EXT = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".html",
  ".md",
  ".mdx",
  ".json",
  ".css",
  ".scss",
  ".txt",
  ".yml",
  ".yaml",
  ".toml",
  ".sql",
]);

const RULES = [
  {
    // `Be.` preceded by non-letter (or start) — legacy "Bom Estudo" wordmark.
    name: "Be.",
    hint: 'Substitua por "PROVAZ" (marca atual).',
    pattern: /(^|[^A-Za-z])Be\./g,
    offsetGroup: 1,
    matchLength: 3, // "Be."
  },
  {
    // Capitalized whole-word `Norta` / `Norta Academy` — legacy brand.
    // `\b` excludes identifier tails like `NortaIcon`.
    name: "Norta",
    hint: 'Substitua por "PROVAZ" (marca atual). Identificadores minúsculos como `norta-theme` são permitidos.',
    pattern: /\bNorta\b/g,
    offsetGroup: null,
    matchLength: 5, // "Norta"
  },
];

/** @type {{rule:string, hint:string, file:string, line:number, col:number, snippet:string, before:string[], after:string[]}[]} */
const offenders = [];
let scannedFiles = 0;

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = relative(ROOT, full).split(sep).join("/");
    if (IGNORED_DIRS.has(entry)) continue;
    if (IGNORED_FILES.has(rel)) continue;
    if (IGNORED_PREFIXES.some((p) => rel.startsWith(p))) continue;
    let s;
    try {
      s = statSync(full);
    } catch {
      continue;
    }
    if (s.isDirectory()) {
      walk(full);
      continue;
    }
    const dot = entry.lastIndexOf(".");
    const ext = dot >= 0 ? entry.slice(dot) : "";
    if (!SCANNED_EXT.has(ext)) continue;
    let content;
    try {
      content = readFileSync(full, "utf8");
    } catch {
      continue;
    }
    scannedFiles++;
    const lines = content.split("\n");
    // Precompute line-start offsets to derive column numbers cheaply.
    const lineStarts = [0];
    for (let i = 0; i < content.length; i++) {
      if (content.charCodeAt(i) === 10) lineStarts.push(i + 1);
    }
    for (const rule of RULES) {
      rule.pattern.lastIndex = 0;
      let m;
      while ((m = rule.pattern.exec(content)) !== null) {
        const prefixLen = rule.offsetGroup != null ? m[rule.offsetGroup].length : 0;
        const tokenStart = m.index + prefixLen;
        // Binary search for the line index of tokenStart.
        let lo = 0,
          hi = lineStarts.length - 1;
        while (lo < hi) {
          const mid = (lo + hi + 1) >> 1;
          if (lineStarts[mid] <= tokenStart) lo = mid;
          else hi = mid - 1;
        }
        const line = lo + 1;
        const col = tokenStart - lineStarts[lo] + 1;
        offenders.push({
          rule: rule.name,
          hint: rule.hint,
          file: rel,
          line,
          col,
          snippet: lines[line - 1] ?? "",
          before: lines.slice(Math.max(0, line - 3), line - 1),
          after: lines.slice(line, Math.min(lines.length, line + 2)),
          matchLength: rule.matchLength,
        });
      }
    }
  }
}

walk(ROOT);

if (offenders.length === 0) {
  if (JSON_MODE) {
    process.stdout.write(JSON.stringify({ ok: true, scannedFiles, offenders: [] }, null, 2) + "\n");
  } else {
    console.log(
      green("✓ Brand guard"),
      dim(`(${scannedFiles} files scanned)`),
      '— no legacy "Be." or "Norta" occurrences found.',
    );
  }
  process.exit(0);
}

// Emit a machine-readable artifact if requested.
if (REPORT_PATH) {
  try {
    mkdirSync(dirname(resolve(REPORT_PATH)), { recursive: true });
    writeFileSync(
      resolve(REPORT_PATH),
      JSON.stringify({ ok: false, scannedFiles, offenders }, null, 2),
    );
  } catch (e) {
    console.error(yellow(`! Could not write report to ${REPORT_PATH}: ${e?.message ?? e}`));
  }
}

if (JSON_MODE) {
  process.stdout.write(JSON.stringify({ ok: false, scannedFiles, offenders }, null, 2) + "\n");
  process.exit(1);
}

// GitHub Actions inline annotations — clickable on the PR "Files changed" view.
if (IS_GHA) {
  for (const o of offenders) {
    const msg = `[${o.rule}] ${o.snippet.trim()} — ${o.hint}`
      .replace(/%/g, "%25")
      .replace(/\r/g, "%0D")
      .replace(/\n/g, "%0A");
    console.log(
      `::error file=${o.file},line=${o.line},col=${o.col},title=Brand guard (${o.rule})::${msg}`,
    );
  }
}

// Human-readable, grouped report.
const byFile = new Map();
for (const o of offenders) {
  if (!byFile.has(o.file)) byFile.set(o.file, []);
  byFile.get(o.file).push(o);
}
const ruleCounts = new Map();
for (const o of offenders) ruleCounts.set(o.rule, (ruleCounts.get(o.rule) ?? 0) + 1);

console.error("");
console.error(
  red(bold("✘ Brand guard failed")) +
    dim(
      ` — ${offenders.length} occurrence(s) in ${byFile.size} file(s) (${scannedFiles} scanned).`,
    ),
);
console.error(
  dim("  A marca atual é ") +
    bold("PROVAZ") +
    dim(". Substitua todas as ocorrências visíveis ao usuário abaixo.\n"),
);

const summary = [...ruleCounts.entries()].map(([r, n]) => `${bold(r)}×${n}`).join("  ");
console.error("  " + dim("Resumo por regra: ") + summary + "\n");

const MAX_FILES = 40;
let shownFiles = 0;
for (const [file, list] of byFile) {
  if (shownFiles >= MAX_FILES) {
    console.error(dim(`  …and ${byFile.size - shownFiles} more file(s).`));
    break;
  }
  shownFiles++;
  console.error(bold(file) + dim(`  (${list.length} occurrence(s))`));
  for (const o of list.slice(0, 10)) {
    const lineLabel = `${o.line}:${o.col}`.padStart(7, " ");
    // Highlight the offending token within the snippet.
    const tokenStart = o.col - 1;
    const tokenEnd = tokenStart + o.matchLength;
    const raw = o.snippet;
    const highlighted =
      raw.slice(0, tokenStart) + red(bold(raw.slice(tokenStart, tokenEnd))) + raw.slice(tokenEnd);
    for (let i = 0; i < o.before.length; i++) {
      const ln = o.line - o.before.length + i;
      console.error(dim(`   ${String(ln).padStart(5)} │ `) + dim(o.before[i]));
    }
    console.error(`  ${yellow(lineLabel)} ${red("│")} ${highlighted}   ${dim("[" + o.rule + "]")}`);
    for (let i = 0; i < o.after.length; i++) {
      const ln = o.line + 1 + i;
      console.error(dim(`   ${String(ln).padStart(5)} │ `) + dim(o.after[i]));
    }
    console.error(dim(`         ↳ ${o.hint}`));
    console.error("");
  }
  if (list.length > 10) {
    console.error(dim(`  …and ${list.length - 10} more occurrence(s) in this file.\n`));
  }
}

console.error(
  dim("Dica: rode ") +
    bold("npm run check:brand") +
    dim(" localmente. Para JSON: ") +
    bold("node scripts/check-no-be.mjs --json") +
    dim(" ou --report=path/to/brand-report.json"),
);
process.exit(1);
