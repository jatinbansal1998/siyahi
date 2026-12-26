// @ts-check
// Verifies repo-wide version parity checks that would otherwise fail late:
// 1. @siyahi/ui and @siyahi/tools share one base version (next-version.mjs fails at publish otherwise).
// 2. Every Playwright container image tag in .github/workflows/*.yml matches the resolved playwright version in pnpm-lock.yaml.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

/** @type {string[]} */
const failures = [];

const uiVersion = String(JSON.parse(readFileSync("packages/ui/package.json", "utf8")).version ?? "");
const toolsVersion = String(JSON.parse(readFileSync("packages/tools/package.json", "utf8")).version ?? "");
if (!uiVersion || uiVersion !== toolsVersion) {
  failures.push(`version mismatch: @siyahi/ui is ${uiVersion}, @siyahi/tools is ${toolsVersion}`);
}

const lockfile = readFileSync("pnpm-lock.yaml", "utf8");
const lockVersions = [...new Set([...lockfile.matchAll(/^  playwright@([^:(\s]+):/gm)].map((m) => m[1] ?? ""))];
if (lockVersions.length !== 1) {
  failures.push(
    `expected exactly one resolved playwright version in pnpm-lock.yaml, found: ${lockVersions.join(", ")}`,
  );
}
const lockPlaywright = lockVersions[0] ?? "";

const workflowDir = ".github/workflows";
let containersChecked = 0;
for (const file of readdirSync(workflowDir).filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"))) {
  const full = path.join(workflowDir, file);
  const lines = readFileSync(full, "utf8").split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const m = /mcr\.microsoft\.com\/playwright:v([^\s-]+)-/.exec(lines[i] ?? "");
    if (!m?.[1]) continue;
    containersChecked += 1;
    if (lockPlaywright && m[1] !== lockPlaywright) {
      failures.push(
        `${full}:${i + 1}: container uses playwright v${m[1]}, but pnpm-lock.yaml resolves ${lockPlaywright}`,
      );
    }
  }
}

if (containersChecked === 0) failures.push("no Playwright container references found in .github/workflows/");

if (failures.length > 0) {
  for (const failure of failures) console.error(failure);
  process.exit(1);
}
console.log(
  `Verified version parity (@siyahi/ui & @siyahi/tools @ ${uiVersion}) and ${containersChecked} Playwright container tags (v${lockPlaywright}).`,
);
