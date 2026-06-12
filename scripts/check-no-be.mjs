#!/usr/bin/env node
/**
 * Build-time brand guard.
 *
 * Fails the build if any source file contains the legacy brand token "Be."
 * (the old "Bom Estudo" abbreviation). The platform was rebranded to
 * "Norta Academy" / "NA", so any new occurrence is a regression — either in
 * code, in copy that ends up rendered to the user, or in metadata.
 *
 * Detection rule: case-sensitive `Be.` preceded by a non-letter (or start of
 * line). This catches the brand token while ignoring real words that happen
 * to end in "be" (e.g. "Maybe.", "describe.").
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

// `Be.` preceded by non-letter (or start) — case-sensitive on purpose.
const PATTERN = /(^|[^A-Za-z])Be\./g;

const offenders = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = relative(ROOT, full).split(sep).join("/");
    if (IGNORED_DIRS.has(entry)) continue;
    if (IGNORED_FILES.has(rel)) continue;
    let s;
    try { s = statSync(full); } catch { continue; }
    if (s.isDirectory()) { walk(full); continue; }
    const dot = entry.lastIndexOf(".");
    const ext = dot >= 0 ? entry.slice(dot) : "";
    if (!SCANNED_EXT.has(ext)) continue;
    let content;
    try { content = readFileSync(full, "utf8"); } catch { continue; }
    let m;
    PATTERN.lastIndex = 0;
    while ((m = PATTERN.exec(content)) !== null) {
      const upTo = content.slice(0, m.index + m[1].length);
      const line = upTo.split("\n").length;
      offenders.push({ file: rel, line, snippet: content.split("\n")[line - 1].trim() });
    }
  }
}

walk(ROOT);

if (offenders.length > 0) {
  console.error("\n✘ Brand guard failed: legacy token \"Be.\" found.");
  console.error("  The platform is \"Norta Academy\" / \"NA\". Replace every occurrence.\n");
  for (const o of offenders.slice(0, 50)) {
    console.error(`  ${o.file}:${o.line}  ${o.snippet}`);
  }
  if (offenders.length > 50) {
    console.error(`  …and ${offenders.length - 50} more.`);
  }
  process.exit(1);
}

console.log("✓ Brand guard: no \"Be.\" occurrences found.");
