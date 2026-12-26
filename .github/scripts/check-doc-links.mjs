// @ts-check
// Verifies that every relative Markdown link in the given files (root README.md
// and AGENTS.md by default) resolves to an existing path in the repository.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const EXTERNAL_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const MARKDOWN_LINK = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)/g;

const DEFAULT_DOCS = [
  "README.md",
  "AGENTS.md",
  "CONTRIBUTING.md",
  "DESIGN.md",
  "packages/tools/README.md",
  "skills/siyahi/SKILL.md",
  ".agents/skills/release/SKILL.md",
];

const files = process.argv.slice(2);
const targets = files.length > 0 ? files : DEFAULT_DOCS;

/** @type {string[]} */
const failures = [];
let checked = 0;

for (const file of targets) {
  const fullPath = path.resolve(file);
  if (!existsSync(fullPath)) {
    failures.push(`${file}: file not found`);
    continue;
  }
  const dir = path.dirname(fullPath);
  const lines = readFileSync(fullPath, "utf8").split(/\r?\n/);
  let inFence = false;
  let fenceChar = "";

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    const fence = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence?.[1]) {
      const char = fence[1][0] ?? "";
      if (!inFence) {
        inFence = true;
        fenceChar = char;
      } else if (char === fenceChar) {
        inFence = false;
        fenceChar = "";
      }
      continue;
    }
    if (inFence) continue;

    // Strip inline code spans so examples like `[x](y)` are ignored.
    const prose = line.replaceAll(/`[^`]*`/g, "");
    for (const match of prose.matchAll(MARKDOWN_LINK)) {
      const raw = match[1]?.replace(/^<|>$/g, "") ?? "";
      if (!raw || raw.startsWith("#") || EXTERNAL_SCHEME.test(raw)) continue;
      const clean = raw.split(/[?#]/, 1)[0] ?? "";
      if (!clean) continue;
      checked += 1;
      let decoded = clean;
      try {
        decoded = decodeURIComponent(clean);
      } catch {
        // Keep raw path when percent-encoding is malformed; existsSync will report it.
      }
      const resolved = path.resolve(dir, decoded);
      if (!existsSync(resolved)) {
        failures.push(`${file}:${i + 1}: broken relative link "${raw}"`);
      }
    }
  }
}

if (failures.length > 0) {
  for (const failure of failures) console.error(failure);
  process.exit(1);
}
console.log(`Checked ${checked} relative markdown links across ${targets.join(", ")}: all exist.`);
