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
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const ROOT = resolve(process.cwd());
const SELF = relative(ROOT, new URL(import.meta.url).pathname);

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
const IGNORED_PREFIXES = [
  "supabase/migrations/",
];

const IGNORED_FILES = new Set([
  "src/routeTree.gen.ts",
  "bun.lockb",
  "package-lock.json",
  "yarn.lock",
  SELF,
]);

const SCANNED_EXT = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs",
  ".html", ".md", ".mdx", ".json", ".css", ".scss",
  ".txt", ".yml", ".yaml", ".toml", ".sql",
]);

const RULES = [
  {
    // `Be.` preceded by non-letter (or start) — legacy "Bom Estudo" wordmark.
    name: "Be.",
    pattern: /(^|[^A-Za-z])Be\./g,
    offsetGroup: 1,
  },
  {
    // Capitalized whole-word `Norta` / `Norta Academy` — legacy brand.
    // `\b` excludes identifier tails like `NortaIcon`.
    name: "Norta",
    pattern: /\bNorta\b/g,
    offsetGroup: null,
  },
];

const offenders = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = relative(ROOT, full).split(sep).join("/");
    if (IGNORED_DIRS.has(entry)) continue;
    if (IGNORED_FILES.has(rel)) continue;
    if (IGNORED_PREFIXES.some((p) => rel.startsWith(p))) continue;
    let s;
    try { s = statSync(full); } catch { continue; }
    if (s.isDirectory()) { walk(full); continue; }
    const dot = entry.lastIndexOf(".");
    const ext = dot >= 0 ? entry.slice(dot) : "";
    if (!SCANNED_EXT.has(ext)) continue;
    let content;
    try { content = readFileSync(full, "utf8"); } catch { continue; }
    const lines = content.split("\n");
    for (const rule of RULES) {
      rule.pattern.lastIndex = 0;
      let m;
      while ((m = rule.pattern.exec(content)) !== null) {
        const prefixLen = rule.offsetGroup != null ? m[rule.offsetGroup].length : 0;
        const upTo = content.slice(0, m.index + prefixLen);
        const line = upTo.split("\n").length;
        offenders.push({
          rule: rule.name,
          file: rel,
          line,
          snippet: lines[line - 1].trim(),
        });
      }
    }
  }
}

walk(ROOT);

if (offenders.length > 0) {
  console.error("\n✘ Brand guard failed: legacy brand tokens found.");
  console.error("  The platform is \"PROVAZ\". Replace every user-visible occurrence.\n");
  for (const o of offenders.slice(0, 50)) {
    console.error(`  [${o.rule}] ${o.file}:${o.line}  ${o.snippet}`);
  }
  if (offenders.length > 50) {
    console.error(`  …and ${offenders.length - 50} more.`);
  }
  process.exit(1);
}

console.log("✓ Brand guard: no legacy \"Be.\" or \"Norta\" occurrences found.");
