#!/usr/bin/env node
// @ts-check
// Builds one React page on Siyahi into a single self-contained HTML file: its
// scripts, styles and fonts are inline, so the file opens or is hosted
// anywhere with nothing beside it.
//
//   siyahi-page <page.tsx> [--out <page>.html] [--title <title>]
//
// The page module's default export renders inside SiyahiProvider with
// Siyahi's stylesheet, in the page frame the catalogue uses: one <main> with
// the house gutter, stacking the page's blocks 24px apart. Tailwind reads
// class names from the page's folder.
// The page may live anywhere, a scratch folder included: its packages
// (@siyahi/ui, React, charts) resolve from the project siyahi-page runs in,
// which has them installed. The project's own vite.config is not used.
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Buffer } from "node:buffer";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { build, createLogger } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// The width of the catalogue's page container (apps/catalogue/src/shell.tsx), centred.
const FRAME = "mx-auto flex w-full max-w-screen-2xl flex-col gap-6 px-4 py-8 md:px-8";

// A host may wrap the page in a skeleton of its own whose body rules sit outside any cascade layer, as a Claude
// artifact's does, and those outrank the theme's layered ones. Unlayered and one step more specific, these win back
// the page's colours and font; `font: inherit` takes the font from <html>, as a body with no rule of its own does.
const HOST_RESET = `html body {
  background-color: var(--background);
  color: var(--foreground);
  font: inherit;
}
`;

/**
 * Whether Vite's warning is about a local file: it names the reference first, or the whole `new URL(...)`.
 * A URL with a scheme (https:, data:), a protocol-relative one or a #fragment is not a file to find.
 * @param {string} message
 */
function isLocal(message) {
  const text = message.trim();
  const reference = /^new URL\(\s*(["'`])(.*?)\1/.exec(text)?.[2] ?? text.split(/\s/)[0] ?? "";
  return !/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(reference);
}

/** @param {string} text */
const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** @param {string} text */
const escapeAttr = (text) => escapeHtml(text).replace(/"/g, "&quot;");

/**
 * Reads the installed `@siyahi/ui` version in `project` and `@siyahi/tools`'s own version, rejecting a mismatch so a
 * standalone page project never silently compiles against mismatched UI and tools releases.
 * @param {string} project
 * @returns {{ ui: string, tools: string }}
 */
function installedVersions(project) {
  const uiPkgPath = path.join(path.resolve(project), "node_modules", "@siyahi", "ui", "package.json");
  if (!existsSync(uiPkgPath))
    throw new Error(`@siyahi/ui is not installed in ${project}; run siyahi-page in a project that has it`);
  const ui = String(JSON.parse(readFileSync(uiPkgPath, "utf8")).version ?? "");
  const tools = String(JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version ?? "");
  if (!ui || !tools) throw new Error("Could not read installed @siyahi/ui and @siyahi/tools versions");
  if (ui !== tools)
    throw new Error(
      `@siyahi/ui (${ui}) and @siyahi/tools (${tools}) versions in ${project} do not match; pin both to the same version before building`,
    );
  return { ui, tools };
}

/**
 * Builds the page at `page` with the packages installed in `project`, and returns the page as one HTML file.
 * @param {{ page: string, title: string, project: string }} options
 * @returns {Promise<string>}
 */
export async function buildPage({ page, title, project }) {
  const pagePath = path.resolve(page);
  if (!existsSync(pagePath)) throw new Error(`No page at ${pagePath}`);
  const versions = installedVersions(project);
  const modules = path.join(path.resolve(project), "node_modules");
  // Inside node_modules so bare imports from the entry resolve to the project's packages.
  const root = mkdtempSync(path.join(modules, ".siyahi-page-"));
  const entry = path.join(root, "main.js");
  // Vite and the React plugin read NODE_ENV from the environment when it is
  // set; a test runner's or a dev shell's would build a development page.
  const nodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    writeFileSync(
      path.join(root, "index.html"),
      `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <meta name="generator" content="${escapeAttr(`siyahi-page @siyahi/ui=${versions.ui} @siyahi/tools=${versions.tools}`)}" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.js"></script>
  </body>
</html>
`,
    );
    writeFileSync(
      path.join(root, "page.css"),
      `@import "@siyahi/ui/styles.css";\n@source ${JSON.stringify(path.dirname(pagePath))};\n@source inline(${JSON.stringify(FRAME)});\n${HOST_RESET}`,
    );
    writeFileSync(
      entry,
      `import "./page.css";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { SiyahiProvider } from "@siyahi/ui";
import Page from ${JSON.stringify(pagePath)};
createRoot(document.getElementById("root")).render(
  createElement(SiyahiProvider, null, createElement("main", { className: ${JSON.stringify(FRAME)} }, createElement(Page))),
);
`,
    );

    const pageDir = path.dirname(realpathSync(pagePath));
    // A local reference Vite cannot resolve (a ../ image, a missing url()) would stay in the page as a dead path.
    // Vite only warns about one, so the warning fails the build.
    const logger = createLogger("warn");
    /** @type {string[]} */
    const unresolved = [];
    for (const method of /** @type {const} */ (["warn", "warnOnce"])) {
      const original = logger[method];
      logger[method] = (message, options) => {
        if (/(didn't resolve|doesn't exist) at build time/.test(message) && isLocal(message)) unresolved.push(message);
        else original(message, options);
      };
    }
    const output = await build({
      configFile: false,
      root,
      logLevel: "warn",
      customLogger: logger,
      plugins: [
        react(),
        tailwindcss(),
        viteSingleFile(),
        {
          name: "siyahi-page:resolve",
          enforce: "pre",
          async resolveId(source, importer) {
            if (!importer?.startsWith(pageDir + path.sep) || /^[./\0]|^[a-z]+:/i.test(source)) return null;
            // A page's folder may sit outside the project, where its packages
            // are not; resolving them as if the entry imported them also keeps
            // one copy of React.
            return this.resolve(source, entry, { skipSelf: true });
          },
        },
      ],
      build: { write: false, emptyOutDir: false },
    });
    if (unresolved.length > 0)
      throw new Error(
        `The page refers to a file the build could not find; keep everything it uses in its folder:\n${unresolved.join("\n")}`,
      );
    const outputs = Array.isArray(output) ? output : [output];
    const files = outputs.flatMap((result) => ("output" in result ? result.output : []));
    // The page is one file; anything else the build wrote (a Web Worker's script) would be missing where it is hosted.
    const extra = files.find((file) => file.fileName !== "index.html");
    if (extra)
      throw new Error(`The page built to more than one file (${extra.fileName}); a Web Worker is not supported`);
    const html = files.find((file) => file.fileName === "index.html");
    if (html?.type !== "asset") throw new Error("The build wrote no index.html");
    return String(html.source);
  } finally {
    if (nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = nodeEnv;
    rmSync(root, { recursive: true, force: true });
  }
}

// npx runs a bin through a symlink, so compare real paths, as contrast.mjs does.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { out: { type: "string" }, title: { type: "string" } },
  });
  const [page, ...rest] = positionals;
  if (!page || rest.length > 0) {
    console.error("usage: siyahi-page <page.tsx> [--out <page>.html] [--title <title>]");
    process.exit(2);
  }
  const name = path.basename(page).replace(/\.[jt]sx?$/, "");
  const out = path.resolve(values.out ?? `${name}.html`);
  const versions = installedVersions(process.cwd());
  const html = await buildPage({
    page,
    // 2026-11-12-gold-flows reads as "gold flows".
    title: values.title ?? name.replace(/^\d{4}-\d{2}-\d{2}-?/, "").replace(/-/g, " "),
    project: process.cwd(),
  });
  writeFileSync(out, html);
  console.log(
    `${out} (${Math.round(Buffer.byteLength(html) / 1024)} KB, @siyahi/ui ${versions.ui}, @siyahi/tools ${versions.tools})`,
  );
}
