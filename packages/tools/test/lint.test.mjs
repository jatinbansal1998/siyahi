import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vite-plus/test";
import { noMocking, recommended } from "../lint/index.mjs";

const tools = fileURLToPath(new URL("..", import.meta.url));
const oxlint = path.join(tools, "node_modules/.bin/oxlint");
const execFileAsync = promisify(execFile);

/**
 * Lints one file with only the siyahi rules and returns the rule names that fired.
 * @param {string} source
 * @param {object} [settings] oxlint settings, such as shadcn's, which tell it where components come from
 * @param {Record<string, string>} [rules] the rules to run, the page rules unless given
 * @param {string[]} [flags] more oxlint flags, such as --fix, which rewrites the file in `dir`
 * @param {string} [dir]
 * @returns {Promise<string[]>}
 */
async function lint(source, settings = {}, rules = recommended, flags = [], dir) {
  const owned = !dir;
  const workDir = dir ?? mkdtempSync(path.join(tmpdir(), "siyahi-lint-"));
  try {
    writeFileSync(path.join(workDir, "page.tsx"), source);
    writeFileSync(
      path.join(workDir, "oxlintrc.json"),
      JSON.stringify({ jsPlugins: [path.join(tools, "lint/index.mjs")], settings, rules }),
    );
    const output = await execFileAsync(oxlint, ["-c", "oxlintrc.json", "--format", "json", ...flags, "page.tsx"], {
      cwd: workDir,
      encoding: "utf8",
    }).then(
      ({ stdout }) => stdout,
      (/** @type {{ stdout: string }} */ error) => error.stdout,
    );
    /** @type {{ diagnostics: { code: string }[] }} */
    const report = JSON.parse(output);
    return report.diagnostics
      .filter((d) => d.code.startsWith("siyahi("))
      .map((d) => d.code.replace(/^siyahi\((.*)\)$/, "$1"))
      .toSorted();
  } finally {
    if (owned) rmSync(workDir, { recursive: true, force: true });
  }
}

/**
 * Lints one file with a full oxlint config and returns the rule codes that fired.
 * @param {string} source
 * @param {object} config
 * @returns {Promise<{ code: string, message: string }[]>}
 */
async function lintDiagnostics(source, config) {
  const dir = mkdtempSync(path.join(tmpdir(), "siyahi-lint-"));
  try {
    writeFileSync(path.join(dir, "page.tsx"), source);
    writeFileSync(path.join(dir, "oxlintrc.json"), JSON.stringify(config));
    const output = await execFileAsync(oxlint, ["-c", "oxlintrc.json", "--format", "json", "page.tsx"], {
      cwd: dir,
      encoding: "utf8",
    }).then(
      ({ stdout }) => stdout,
      (/** @type {{ stdout: string }} */ error) => error.stdout,
    );
    /** @type {{ diagnostics: { code: string, message: string }[] }} */
    const report = JSON.parse(output);
    return report.diagnostics;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const IMPORT = `import { Card } from "@siyahi/ui";\n`;

describe.concurrent("siyahi lint rules", () => {
  it("reports a hex colour", async () => {
    expect(await lint(`${IMPORT}export const c = "#1a2b3c";`)).toEqual(["no-color-literal"]);
  });

  it("reports rgb() and oklch() colours", async () => {
    expect(await lint(`${IMPORT}export const a = "rgb(0 0 0)";\nexport const b = \`oklch(0.5 0.1 \${1})\`;`)).toEqual([
      "no-color-literal",
      "no-color-literal",
    ]);
  });

  it("reports a dark: variant", async () => {
    expect(await lint(`${IMPORT}export const A = () => <Card className="p-4 dark:bg-muted" />;`)).toEqual([
      "no-scheme-variant",
    ]);
  });

  it("reports a light: variant stacked after another variant", async () => {
    expect(await lint(`${IMPORT}export const A = () => <Card className="p-4 md:light:p-2" />;`)).toEqual([
      "no-scheme-variant",
    ]);
  });

  it("reports a numeric font size in a style object and as a prop", async () => {
    expect(
      await lint(`${IMPORT}export const A = () => <><Card style={{ fontSize: 13 }} /><text fontSize="12px" /></>;`),
    ).toEqual(["no-numeric-font-size", "no-numeric-font-size"]);
  });

  it("reports Tailwind arbitrary values for size and colour", async () => {
    expect(await lint(`${IMPORT}export const A = () => <Card className="w-[37px] bg-[#fff]" />;`)).toContain(
      "no-arbitrary-values",
    );
  });

  it("reports a chart config with a per-scheme theme map", async () => {
    expect(
      await lint(
        `${IMPORT}export const config = { value: { label: "Value", theme: { light: "var(--chart-1)", dark: "var(--chart-2)" } } };`,
      ),
    ).toEqual(["no-chart-theme-map"]);
  });

  it("accepts a chart config colour that names a chart token", async () => {
    expect(
      await lint(`${IMPORT}export const config = { value: { label: "Value", color: "var(--chart-1)" } };`),
    ).toEqual([]);
  });

  it("accepts theme tokens, var() and the type scale", async () => {
    expect(
      await lint(
        `${IMPORT}export const A = () => <Card className="bg-card text-sm text-positive" style={{ color: "var(--chart-1)" }} />;`,
      ),
    ).toEqual([]);
  });

  it("accepts a stock shadow class, which the theme keeps as a size that draws nothing", async () => {
    // A project whose stylesheet imports the theme, as a consumer's does, so the rule reads Siyahi's tokens.
    const dir = mkdtempSync(path.join(tools, ".lint-theme-"));
    try {
      writeFileSync(
        path.join(dir, "index.css"),
        `@import "tailwindcss";\n@import ${JSON.stringify(path.join(tools, "../ui/styles/siyahi.css"))};\n`,
      );
      writeFileSync(path.join(dir, "components.json"), JSON.stringify({ tailwind: { css: "index.css" } }));
      const page = (/** @type {string} */ className) =>
        `${IMPORT}export const A = () => <div className="${className}" />;`;
      expect(await lint(page("bg-madeup"), {}, recommended, [], dir)).toEqual(["no-raw-colors"]);
      expect(await lint(page("shadow-md"), {}, recommended, [], dir)).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reports a component restyled with spacing, colour or shape, and lets layout through", async () => {
    const shadcn = { shadcn: { ui: "@siyahi/ui" } };
    expect(
      await lint(`${IMPORT}export const A = () => <Card className="p-4 bg-muted rounded-none" />;`, shadcn),
    ).toEqual(["no-restyle", "no-restyle", "no-restyle"]);
    expect(
      await lint(`${IMPORT}export const A = () => <Card className="mt-4 w-full md:col-span-2" />;`, shadcn),
    ).toEqual([]);
  });

  it("reports thick one-sided accent borders across left, right, start and end sides", async () => {
    const classes = [
      "border-l-2",
      "border-l-4",
      "border-l-8",
      "border-r-2",
      "border-r-4",
      "border-r-8",
      "border-s-2",
      "border-s-4",
      "border-s-8",
      "border-e-2",
      "border-e-4",
      "border-e-8",
      "border-l-[3px]",
      "border-r-[4px]",
      "border-s-[0.25rem]",
      "border-e-[2px]",
      "md:border-l-4",
      "hover:border-s-2",
      "!border-l-4",
      "border-l-4!",
    ];
    const source = [
      IMPORT,
      ...classes.map((cls, index) => `export const E${index} = () => <div className="p-3 ${cls}" />;`),
    ].join("\n");
    const diagnostics = await lintDiagnostics(source, {
      categories: { correctness: "off" },
      jsPlugins: [path.join(tools, "lint/index.mjs")],
      rules: { "siyahi/no-accent-border": "error" },
    });
    expect(diagnostics.map((d) => d.code)).toEqual(classes.map(() => "siyahi(no-accent-border)"));
    expect(diagnostics[0]?.message).toMatch(/surface token|full container/i);
    expect(recommended["siyahi/no-accent-border"]).toBe("error");
  });

  it("allows 1px and zero one-sided dividers and non-side borders", async () => {
    const ruleOnly = { "siyahi/no-accent-border": "error" };
    expect(
      await lint(
        `${IMPORT}export const A = () => <div className="border-l border-r border-s border-e border-l-0 border-r-0 border-s-0 border-e-0 border-l-1 border-r-1 border-s-1 border-e-1 border-l-border xl:border-l border-t-2 border-b-2 border-2" />;`,
        {},
        ruleOnly,
      ),
    ).toEqual([]);
  });

  it("reports backdrop-blur classes and allows backdrop-blur-none", async () => {
    const bad = [
      "backdrop-blur",
      "backdrop-blur-xs",
      "backdrop-blur-sm",
      "backdrop-blur-md",
      "backdrop-blur-[8px]",
      "md:backdrop-blur-lg",
      "!backdrop-blur-sm",
      "backdrop-blur-md!",
    ];
    const source = [IMPORT, ...bad.map((cls, i) => `export const B${i} = () => <div className="p-2 ${cls}" />;`)].join(
      "\n",
    );
    const diagnostics = await lintDiagnostics(source, {
      categories: { correctness: "off" },
      jsPlugins: [path.join(tools, "lint/index.mjs")],
      rules: { "siyahi/no-backdrop-blur": "error" },
    });
    expect(diagnostics.map((d) => d.code)).toEqual(bad.map(() => "siyahi(no-backdrop-blur)"));
    expect(recommended["siyahi/no-backdrop-blur"]).toBe("error");
    expect(
      await lint(
        `${IMPORT}export const A = () => <div className="backdrop-blur-none md:backdrop-blur-none" />;`,
        {},
        { "siyahi/no-backdrop-blur": "error" },
      ),
    ).toEqual([]);
  });

  it("reports direct Intl.NumberFormat and .toLocaleString() in Siyahi pages", async () => {
    const ruleOnly = { "siyahi/no-manual-number-format": "error" };
    expect(
      await lint(
        `${IMPORT}export const a = new Intl.NumberFormat("en-IN").format(1);\nexport const b = Intl.NumberFormat("en-IN").format(2);\nexport const c = (1234).toLocaleString("en-IN");\nexport const d = new Date()["toLocaleString"]("en-IN");`,
        {},
        ruleOnly,
      ),
    ).toEqual([
      "no-manual-number-format",
      "no-manual-number-format",
      "no-manual-number-format",
      "no-manual-number-format",
    ]);
    expect(recommended["siyahi/no-manual-number-format"]).toBe("error");
    expect(
      await lint(`${IMPORT}export const ok = (f: { money: (n: number) => string }) => f.money(10);`, {}, ruleOnly),
    ).toEqual([]);
  });

  it("leaves files that do not import @siyahi/ui alone", async () => {
    expect(
      await lint(
        `export const c = "#1a2b3c";\nexport const n = (1).toLocaleString();\nexport const A = () => <div className="dark:bg-black text-[13px] border-l-4 backdrop-blur-sm" />;`,
      ),
    ).toEqual([]);
  });
});

describe.concurrent("noMocking shared rules", () => {
  const config = {
    categories: { correctness: "off" },
    plugins: ["eslint", "typescript"],
    rules: noMocking,
  };
  const codes = async (/** @type {string} */ source) =>
    (await lintDiagnostics(source, config)).map((d) => d.code).toSorted();

  it("exports restricted imports, globals, properties and no-explicit-any", () => {
    expect(Object.keys(noMocking).toSorted()).toEqual([
      "no-restricted-globals",
      "no-restricted-imports",
      "no-restricted-properties",
      "typescript/no-explicit-any",
    ]);
    expect(noMocking["typescript/no-explicit-any"]).toBe("error");
  });

  it("rejects mocking library imports and explicit any", async () => {
    const source = [
      `import { vi as vi1 } from "vitest";`,
      `import { vi as vi2 } from "vite-plus/test";`,
      `import { mock as nodeMock } from "node:test";`,
      `import { mock as bunMock, spyOn as bunSpy } from "bun:test";`,
      `import { jest as jestGlobal } from "@jest/globals";`,
      `import sinon from "sinon";`,
      `import nock from "nock";`,
      `import { http } from "msw";`,
      `import { setupServer } from "msw/node";`,
      `import td from "testdouble";`,
      `import { fn } from "jest-mock";`,
      `export const used = [vi1, vi2, nodeMock, bunMock, bunSpy, jestGlobal, sinon, nock, http, setupServer, td, fn];`,
      `export const value: any = 1;`,
    ].join("\n");
    const found = await codes(source);
    // 12 restricted imports (bun:test reports both `mock` and `spyOn`) plus 1 explicit `any`.
    expect(found.filter((code) => code === "eslint(no-restricted-imports)")).toHaveLength(12);
    expect(found.filter((code) => code === "typescript(no-explicit-any)")).toHaveLength(1);
  });

  it("rejects mocking globals, mocking properties, and focused or skipped tests", async () => {
    const source = [
      `export const a = vi.fn();`,
      `export const b = jest.mock("a");`,
      `export const c = sinon.stub();`,
      `export function d(t: { mock: unknown }) { return t.mock; }`,
      `export function e(mock: { module: () => void }) { mock.module(); }`,
      `export function f(it: { only: () => void; skip: () => void }) { it.only(); it.skip(); }`,
    ].join("\n");
    const found = await codes(source);
    expect(found.filter((code) => code === "eslint(no-restricted-globals)")).toHaveLength(3);
    expect(found.filter((code) => code === "eslint(no-restricted-properties)")).toHaveLength(7);
  });

  it("allows real test runner imports and typed code", async () => {
    expect(
      await codes(
        `import { describe, expect, it } from "vitest";\nimport { test } from "node:test";\nexport const ok = (x: number): number => x + 1;\nexport { describe, expect, it, test };`,
      ),
    ).toEqual([]);
  });
});

describe.concurrent("siyahi library rules", () => {
  const LIBRARY = { "siyahi/optional-accepts-undefined": "error" };

  it("reports an optional property that rejects undefined, in any file", async () => {
    expect(await lint(`export interface Item { tone?: "negative" | "warning"; label: string }`, {}, LIBRARY)).toEqual([
      "optional-accepts-undefined",
    ]);
  });

  it("accepts an optional property that takes undefined, ReactNode, unknown or a required one", async () => {
    const source = [
      `import type * as React from "react";`,
      `export interface Item {`,
      `  tone?: "negative" | "warning" | undefined;`,
      `  note?: React.ReactNode;`,
      `  meta?: unknown;`,
      `  label: string;`,
      `}`,
    ].join("\n");
    expect(await lint(source, {}, LIBRARY)).toEqual([]);
  });

  it("is not among the page rules", async () => {
    expect(await lint(`import { Card } from "@siyahi/ui";\nexport interface Item { tone?: "negative" }`)).toEqual([]);
  });

  it("reports an optional method, class field and mapped property, and leaves a conditional type's pattern alone", async () => {
    const source = [
      `export interface Props { onSelect?(): void }`,
      `export class Settings { tone?: string }`,
      `export type Loose<T> = { [K in keyof T]?: T[K] };`,
      `export type Picked<T> = T extends { x?: infer U extends string } ? U : never;`,
    ].join("\n");
    expect(await lint(source, {}, LIBRARY)).toEqual([
      "optional-accepts-undefined",
      "optional-accepts-undefined",
      "optional-accepts-undefined",
    ]);
  });

  it("fixes by adding `| undefined`, bracketing a function type, and is clean after", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "siyahi-lint-"));
    try {
      const source = `export type Props = { tone?: "negative"; onSelect?: (label: string) => void }\nexport type Loose<T> = { [K in keyof T]?: T[K] }`;
      await lint(source, {}, LIBRARY, ["--fix"], dir);
      const fixed = readFileSync(path.join(dir, "page.tsx"), "utf8");
      expect(fixed).toBe(
        `export type Props = { tone?: "negative" | undefined; onSelect?: ((label: string) => void) | undefined }\nexport type Loose<T> = { [K in keyof T]?: T[K] | undefined }`,
      );
      expect(await lint(fixed, {}, LIBRARY)).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
