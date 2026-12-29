#!/usr/bin/env node
// @ts-check
// Selects the minimum set of catalogue routes a pull request can visually affect
// and sizes the Screenshots workflow shard matrix to match. Fails open to all
// routes whenever shared code, theme, tooling, deleted visual files, or anything
// unexpected changes.
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

/**
 * @typedef {{
 *   browser: "chromium" | "webkit",
 *   shard: number,
 *   total: number,
 *   concurrency: number,
 *   extra_args: string,
 * }} ShardEntry
 *
 * @typedef {{
 *   mode: "skip" | "scoped" | "full",
 *   reason: string,
 *   routes: string[],
 *   matrix: { include: ShardEntry[] },
 * }} ShotPlan
 */

const SHARED_CATALOGUE_FILES = new Set([
  "apps/catalogue/src/main.tsx",
  "apps/catalogue/src/app.tsx",
  "apps/catalogue/src/shell.tsx",
  "apps/catalogue/src/example.tsx",
  "apps/catalogue/src/code.tsx",
  "apps/catalogue/src/page.ts",
  "apps/catalogue/src/route.ts",
  "apps/catalogue/src/search.tsx",
  "apps/catalogue/src/search-dialog.tsx",
]);

const IGNORED_PREFIXES = [
  "apps/catalogue/test/",
  "packages/ui/test/",
  "packages/ui/agents/",
  "packages/ui/scripts/",
  "packages/tools/test/",
  "packages/tools/lint/",
  "packages/tools/app-check/",
  ".agents/",
  ".claude/",
  "skills/",
  "tests/",
];

const IGNORED_EXACT = new Set([
  "LICENSE",
  "knip.jsonc",
  ".oxlintrc.registry.json",
  "vite.config.ts",
  "packages/ui/LICENSE",
  "packages/ui/agent-needs.json",
  "packages/ui/registry.lock.json",
  "packages/ui/components.json",
  "packages/tools/LICENSE",
  "packages/tools/cls.mjs",
  "packages/tools/page.mjs",
  ".github/workflows/ci.yml",
  ".github/workflows/publish.yml",
  ".github/scripts/check-doc-links.mjs",
  ".github/scripts/check-repo-sync.mjs",
  ".github/scripts/next-version.mjs",
]);

/**
 * Files that cannot alter the built catalogue or siyahi-shots.
 * Anything not matched here and not a traceable leaf visual file fails open to "full".
 * @param {string} file
 */
function isIgnoredFile(file) {
  if (file.endsWith(".md")) return true;
  if (IGNORED_EXACT.has(file)) return true;
  return IGNORED_PREFIXES.some((prefix) => file.startsWith(prefix));
}

/**
 * Builds the dynamically sized Playwright shard matrix for the selected route count.
 * @param {"skip" | "scoped" | "full"} mode
 * @param {number} routeCount
 * @returns {{ include: ShardEntry[] }}
 */
export function buildMatrix(mode, routeCount) {
  if (mode === "skip" || (mode === "scoped" && routeCount === 0)) return { include: [] };
  const [chromiumTotal, webkitTotal] =
    mode === "scoped" && routeCount <= 10 ? [1, 1] : mode === "scoped" ? [2, 1] : [3, 2];

  /** @type {ShardEntry[]} */
  const include = [];
  for (let shard = 1; shard <= chromiumTotal; shard += 1) {
    include.push({ browser: "chromium", shard, total: chromiumTotal, concurrency: 4, extra_args: "" });
  }
  for (let shard = 1; shard <= webkitTotal; shard += 1) {
    include.push({
      browser: "webkit",
      shard,
      total: webkitTotal,
      concurrency: 2,
      extra_args: "--browser webkit --widths 1366-light,390-dark",
    });
  }
  return { include };
}

/**
 * Strips JS/TS comments while preserving quoted string literals.
 * @param {string} source
 */
function stripComments(source) {
  return source.replace(
    /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g,
    (match) => (match.startsWith("/") ? "" : match),
  );
}

/**
 * Walks a directory recursively and returns POSIX-relative file paths matching predicate.
 * @param {string} rootDir
 * @param {string} relDir
 * @param {(relPath: string) => boolean} predicate
 * @returns {string[]}
 */
function walkFiles(rootDir, relDir, predicate) {
  const absDir = path.join(rootDir, relDir);
  if (!existsSync(absDir)) return [];
  /** @type {string[]} */
  const out = [];
  for (const entry of readdirSync(absDir, { withFileTypes: true })) {
    const rel = `${relDir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...walkFiles(rootDir, rel, predicate));
    else if (predicate(rel)) out.push(rel);
  }
  return out.toSorted();
}

/**
 * Resolves a local relative or `@siyahi/ui/*` specifier to a repo-relative file path.
 * @param {string} rootDir
 * @param {string} fromRel
 * @param {string} specifier
 * @returns {string | null}
 */
function resolveLocalModule(rootDir, fromRel, specifier) {
  let baseRel;
  if (specifier.startsWith(".")) {
    baseRel = path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), specifier));
  } else if (specifier.startsWith("@siyahi/ui/")) {
    baseRel = `packages/ui/src/${specifier.slice("@siyahi/ui/".length)}`;
  } else {
    return null;
  }

  const candidates = [
    baseRel,
    `${baseRel}.ts`,
    `${baseRel}.tsx`,
    `${baseRel}.js`,
    `${baseRel}.mjs`,
    `${baseRel}/index.ts`,
    `${baseRel}/index.tsx`,
  ];
  for (const candidate of candidates) {
    const abs = path.join(rootDir, candidate);
    if (existsSync(abs) && statSync(abs).isFile()) return candidate;
  }
  return null;
}

/**
 * Parses static import/export-from statements and named symbol references in a TS/TSX file.
 * @param {string} source
 */
function parseModuleBindings(source) {
  const clean = stripComments(source);
  /** @type {{ specifier: string, names: string[], star: boolean, kind: "import" | "export" }[]} */
  const edges = [];

  const stmtRe = /\b(import|export)\s+(?:type\s+)?([\s\S]*?)\bfrom\s*["']([^"']+)["']/g;
  for (const match of clean.matchAll(stmtRe)) {
    const kind = /** @type {"import" | "export"} */ (match[1]);
    const clause = (match[2] ?? "").trim();
    const specifier = match[3] ?? "";
    const star = clause.startsWith("*");
    /** @type {string[]} */
    const names = [];
    const braceMatch = /\{([\s\S]*?)\}/.exec(clause);
    if (braceMatch?.[1]) {
      for (const raw of braceMatch[1].split(",")) {
        const part = raw.trim().replace(/^type\s+/, "");
        if (!part) continue;
        const asParts = part.split(/\s+as\s+/);
        // For imports, the original exported name (left of `as`) identifies the barrel export.
        // For re-exports, the exported alias (right of `as`) is what importers see.
        const name = (kind === "import" ? asParts[0] : (asParts[1] ?? asParts[0]))?.trim();
        if (name) names.push(name);
      }
    }
    edges.push({ specifier, names, star, kind });
  }

  /** @type {Set<string>} */
  const declaredExports = new Set();
  const declRe = /\bexport\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|var|class|type|interface|enum)\s+(\w+)/g;
  for (const match of clean.matchAll(declRe)) {
    if (match[1]) declaredExports.add(match[1]);
  }
  const listExportRe = /\bexport\s+(?:type\s+)?\{([^}]*)\}(?!\s*from\b)/g;
  for (const match of clean.matchAll(listExportRe)) {
    for (const raw of (match[1] ?? "").split(",")) {
      const part = raw.trim().replace(/^type\s+/, "");
      if (!part) continue;
      const asParts = part.split(/\s+as\s+/);
      const name = (asParts[1] ?? asParts[0])?.trim();
      if (name) declaredExports.add(name);
    }
  }

  return { edges, declaredExports };
}

/**
 * Extracts balanced `{ ... }` or `[ ... ]` slice starting at `openIndex`.
 * @param {string} text
 * @param {number} openIndex
 * @param {string} openChar
 * @param {string} closeChar
 */
function sliceBalanced(text, openIndex, openChar, closeChar) {
  let depth = 0;
  let i = openIndex;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      i += 1;
      while (i < text.length) {
        if (text[i] === "\\" && i + 1 < text.length) {
          i += 2;
          continue;
        }
        if (text[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    if (ch === openChar) depth += 1;
    else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) return text.slice(openIndex, i + 1);
    }
    i += 1;
  }
  return null;
}

/**
 * Extracts top-level object literals from an array literal string `[ { ... }, { ... } ]`.
 * @param {string} arrayText
 * @returns {string[]}
 */
function topLevelObjects(arrayText) {
  /** @type {string[]} */
  const objects = [];
  let depth = 0;
  let i = 0;
  while (i < arrayText.length) {
    const ch = arrayText[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      i += 1;
      while (i < arrayText.length) {
        if (arrayText[i] === "\\" && i + 1 < arrayText.length) {
          i += 2;
          continue;
        }
        if (arrayText[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    if (ch === "[") depth += 1;
    else if (ch === "]") depth -= 1;
    else if (ch === "{" && depth === 1) {
      const obj = sliceBalanced(arrayText, i, "{", "}");
      if (!obj) return [];
      objects.push(obj);
      i += obj.length;
      continue;
    }
    i += 1;
  }
  return objects;
}

/**
 * Parses `apps/catalogue/src/pages/*.tsx` into the exact route list and example/page mappings.
 * Returns `null` if any invariant fails so the caller fails open to all routes.
 * @param {string} rootDir
 */
export function parseCatalogueRoutes(rootDir) {
  const pageFiles = walkFiles(rootDir, "apps/catalogue/src/pages", (rel) => rel.endsWith(".tsx"));
  const diskExamples = new Set(
    walkFiles(rootDir, "apps/catalogue/src/examples", (rel) => rel.endsWith(".tsx")).map((rel) =>
      path.posix.basename(rel, ".tsx"),
    ),
  );
  if (pageFiles.length === 0 || diskExamples.size === 0) return null;

  /** @type {Set<string>} */
  const allRoutes = new Set();
  /** @type {Map<string, Set<string>>} */
  const exampleToRoutes = new Map();
  /** @type {Map<string, Set<string>>} */
  const pageFileToRoutes = new Map();
  /** @type {Map<string, string>} */
  const routeToIndexRoute = new Map();

  /**
   * @param {string} exampleName
   * @param {string} route
   */
  const linkExample = (exampleName, route) => {
    const file = `apps/catalogue/src/examples/${exampleName}.tsx`;
    let set = exampleToRoutes.get(file);
    if (!set) {
      set = new Set();
      exampleToRoutes.set(file, set);
    }
    set.add(route);
  };

  for (const pageFile of pageFiles) {
    const clean = stripComments(readFileSync(path.join(rootDir, pageFile), "utf8"));
    /** @type {Set<string>} */
    const fileRoutes = new Set();
    pageFileToRoutes.set(pageFile, fileRoutes);

    // Collect named Entry[] arrays used with `familiesOf(name)` (such as `display` and `controls` in components.tsx).
    /** @type {Map<string, string[]>} */
    const entryArrays = new Map();
    for (const match of clean.matchAll(/\bconst\s+(\w+)\s*:\s*Entry\[\]\s*=\s*\[/g)) {
      const name = match[1];
      const openIdx = (match.index ?? 0) + match[0].length - 1;
      const arr = sliceBalanced(clean, openIdx, "[", "]");
      if (name && arr) entryArrays.set(name, topLevelObjects(arr));
    }

    let foundPage = false;
    for (const match of clean.matchAll(/\bexport\s+const\s+\w+\s*:\s*Page\s*=\s*\{/g)) {
      foundPage = true;
      const openIdx = (match.index ?? 0) + match[0].length - 1;
      const pageObj = sliceBalanced(clean, openIdx, "{", "}");
      if (!pageObj) return null;

      const idMatch = /\bid:\s*"([^"]+)"/.exec(pageObj);
      const layoutMatch = /\blayout:\s*"([^"]+)"/.exec(pageObj);
      if (!idMatch?.[1]) return null;

      const pageId = idMatch[1];
      const layout = layoutMatch?.[1] ?? "index";
      const baseRoute = `#/${pageId}`;
      allRoutes.add(baseRoute);
      fileRoutes.add(baseRoute);

      // Extract families array either inline `families: [ ... ]` or via `families: familiesOf(varName)`.
      let familyObjs = /** @type {string[]} */ ([]);
      let implicitSelfExample = false;
      const helperMatch = /\bfamilies:\s*familiesOf\((\w+)\)/.exec(pageObj);
      if (helperMatch?.[1]) {
        const list = entryArrays.get(helperMatch[1]);
        if (!list || list.length === 0) return null;
        familyObjs = list;
        implicitSelfExample = true;
      } else {
        const inlineMatch = /\bfamilies:\s*\[/.exec(pageObj);
        if (!inlineMatch) return null;
        const arr = sliceBalanced(pageObj, (inlineMatch.index ?? 0) + inlineMatch[0].length - 1, "[", "]");
        if (!arr) return null;
        familyObjs = topLevelObjects(arr);
      }

      for (const famObj of familyObjs) {
        const famIdMatch = /\bid:\s*"([^"]+)"/.exec(famObj);
        if (!famIdMatch?.[1]) return null;
        const famId = famIdMatch[1];
        const route = layout === "stack" ? baseRoute : `#/${pageId}/${famId}`;
        if (layout !== "stack") {
          allRoutes.add(route);
          fileRoutes.add(route);
          if (layout === "index") routeToIndexRoute.set(route, baseRoute);
        }

        if (implicitSelfExample && diskExamples.has(famId)) {
          linkExample(famId, route);
        }

        for (const listKey of ["examples", "more"]) {
          const exMatch = new RegExp(`\\b${listKey}:\\s*\\[`).exec(famObj);
          if (!exMatch) continue;
          const exArr = sliceBalanced(famObj, (exMatch.index ?? 0) + exMatch[0].length - 1, "[", "]");
          if (!exArr) return null;
          for (const exObj of topLevelObjects(exArr)) {
            const nameMatch = /\bname:\s*"([^"]+)"/.exec(exObj);
            if (nameMatch?.[1] && diskExamples.has(nameMatch[1])) {
              linkExample(nameMatch[1], route);
            }
          }
        }
      }
    }
    if (!foundPage) return null;

    // Also pick up in-page `#/overview/*` links rendered inside overview.tsx (such as `#/overview/install`).
    if (pageFile === "apps/catalogue/src/pages/overview.tsx") {
      for (const linkMatch of clean.matchAll(/href="(#\/overview\/[a-z0-9-]+)"/g)) {
        if (linkMatch[1]) {
          allRoutes.add(linkMatch[1]);
          fileRoutes.add(linkMatch[1]);
        }
      }
    }
  }

  // Strict invariant: every example file on disk must map to at least one route.
  for (const name of diskExamples) {
    if (!exampleToRoutes.has(`apps/catalogue/src/examples/${name}.tsx`)) return null;
  }
  if (allRoutes.size < 50) return null;

  return { allRoutes: [...allRoutes].toSorted(), exampleToRoutes, pageFileToRoutes, routeToIndexRoute };
}

/**
 * Builds reverse dependency maps for `packages/ui/src` and `apps/catalogue/src`.
 * @param {string} rootDir
 */
function buildDependencyGraph(rootDir) {
  const uiFiles = walkFiles(rootDir, "packages/ui/src", (rel) => /\.(ts|tsx)$/.test(rel));
  const catalogueFiles = walkFiles(rootDir, "apps/catalogue/src", (rel) => /\.(ts|tsx)$/.test(rel));

  /** @type {Map<string, Set<string>>} */
  const reverseLocal = new Map();
  /** @type {Map<string, ReturnType<typeof parseModuleBindings>>} */
  const parsed = new Map();

  for (const rel of [...uiFiles, ...catalogueFiles]) {
    const info = parseModuleBindings(readFileSync(path.join(rootDir, rel), "utf8"));
    parsed.set(rel, info);
    for (const edge of info.edges) {
      const target = resolveLocalModule(rootDir, rel, edge.specifier);
      if (!target) continue;
      let importers = reverseLocal.get(target);
      if (!importers) {
        importers = new Set();
        reverseLocal.set(target, importers);
      }
      importers.add(rel);
    }
  }

  /**
   * Collects all exported symbol names reachable from a UI module via declarations and `export *`.
   * @param {string} rel
   * @param {Set<string>} [seen]
   * @returns {Set<string>}
   */
  const collectExports = (rel, seen = new Set()) => {
    /** @type {Set<string>} */
    const out = new Set();
    if (seen.has(rel)) return out;
    seen.add(rel);
    const info = parsed.get(rel);
    if (!info) return out;
    for (const name of info.declaredExports) out.add(name);
    for (const edge of info.edges) {
      if (edge.kind !== "export") continue;
      for (const name of edge.names) out.add(name);
      if (edge.star) {
        const target = resolveLocalModule(rootDir, rel, edge.specifier);
        if (target) {
          for (const name of collectExports(target, seen)) out.add(name);
        }
      }
    }
    return out;
  };

  // Map each UI source file directly re-exported by packages/ui/src/index.ts to its barrel symbol names.
  /** @type {Map<string, Set<string>>} */
  const fileToBarrelSymbols = new Map();
  const barrel = parsed.get("packages/ui/src/index.ts");
  if (!barrel) return null;

  for (const edge of barrel.edges) {
    if (edge.kind !== "export") continue;
    const target = resolveLocalModule(rootDir, "packages/ui/src/index.ts", edge.specifier);
    if (!target) continue;
    let syms = fileToBarrelSymbols.get(target);
    if (!syms) {
      syms = new Set();
      fileToBarrelSymbols.set(target, syms);
    }
    if (edge.star) {
      for (const name of collectExports(target)) syms.add(name);
    } else {
      for (const name of edge.names) syms.add(name);
    }
  }

  // Collect `@siyahi/ui` symbols imported by shared catalogue files vs examples vs pages.
  /** @type {Set<string>} */
  const sharedSymbols = new Set();
  /** @type {Map<string, Set<string>>} */
  const symbolToCatalogueFiles = new Map();

  for (const rel of catalogueFiles) {
    const info = parsed.get(rel);
    if (!info) continue;
    for (const edge of info.edges) {
      if (edge.kind !== "import" || edge.specifier !== "@siyahi/ui") continue;
      if (edge.star) {
        // Namespace import `import * as ui from "@siyahi/ui"` means any UI symbol could be used.
        sharedSymbols.add("*");
        continue;
      }
      for (const name of edge.names) {
        if (SHARED_CATALOGUE_FILES.has(rel)) sharedSymbols.add(name);
        let users = symbolToCatalogueFiles.get(name);
        if (!users) {
          users = new Set();
          symbolToCatalogueFiles.set(name, users);
        }
        users.add(rel);
      }
    }
  }

  return { reverseLocal, fileToBarrelSymbols, sharedSymbols, symbolToCatalogueFiles };
}

/**
 * Computes the screenshot plan for a list of repo-relative changed file paths.
 * @param {{ rootDir: string, changedFiles: string[] }} options
 * @returns {ShotPlan}
 */
export function planScreenshots({ rootDir, changedFiles }) {
  /** @param {string} reason */
  const full = (reason) => ({
    mode: /** @type {const} */ ("full"),
    reason,
    routes: [],
    matrix: buildMatrix("full", 0),
  });

  const normalized = [...new Set(changedFiles.map((f) => f.trim().replace(/^\.\//, "")).filter(Boolean))];
  if (normalized.length === 0) return full("empty changed-file list (fail-open)");

  const relevant = normalized.filter((file) => !isIgnoredFile(file));
  if (relevant.length === 0) {
    return {
      mode: "skip",
      reason: `all ${normalized.length} changed file(s) are non-visual`,
      routes: [],
      matrix: buildMatrix("skip", 0),
    };
  }

  // Fast-path fail-open before parsing the full module graph when any changed file is deleted,
  // shared, or outside the traceable leaf source trees.
  for (const file of relevant) {
    if (!existsSync(path.join(rootDir, file))) return full(`deleted or moved file: ${file}`);
    const isTraceable =
      (file.startsWith("apps/catalogue/src/examples/") && file.endsWith(".tsx")) ||
      (file.startsWith("apps/catalogue/src/pages/") && file.endsWith(".tsx")) ||
      (file.startsWith("packages/ui/src/") && /\.(ts|tsx)$/.test(file) && file !== "packages/ui/src/index.ts");
    if (!isTraceable) return full(`shared or global file: ${file}`);
  }

  const catalogue = parseCatalogueRoutes(rootDir);
  if (!catalogue) return full("catalogue route parser failed invariant (fail-open)");
  const graph = buildDependencyGraph(rootDir);
  if (!graph) return full("dependency graph builder failed (fail-open)");
  if (graph.sharedSymbols.has("*")) return full("catalogue uses namespace import from @siyahi/ui (fail-open)");

  /** @type {Set<string>} */
  const selectedRoutes = new Set();

  /** @param {string} route */
  const addRoute = (route) => {
    selectedRoutes.add(route);
    // Category index pages render each family's first example live in a tile preview.
    const indexRoute = catalogue.routeToIndexRoute.get(route);
    if (indexRoute) selectedRoutes.add(indexRoute);
  };

  /**
   * Adds routes for an example file and any catalogue files that import it (such as overview-dashboard.tsx).
   * @param {string} exampleRel
   * @returns {boolean}
   */
  const addExampleAndDependents = (exampleRel) => {
    const visited = new Set([exampleRel]);
    const queue = [exampleRel];
    let matchedAny = false;
    while (queue.length > 0) {
      const current = /** @type {string} */ (queue.shift());
      if (SHARED_CATALOGUE_FILES.has(current)) return false;
      const directRoutes = catalogue.exampleToRoutes.get(current);
      if (directRoutes) {
        matchedAny = true;
        for (const r of directRoutes) addRoute(r);
      }
      const pageRoutes = catalogue.pageFileToRoutes.get(current);
      if (pageRoutes) {
        matchedAny = true;
        for (const r of pageRoutes) addRoute(r);
      }
      for (const importer of graph.reverseLocal.get(current) ?? []) {
        if (!visited.has(importer)) {
          visited.add(importer);
          queue.push(importer);
        }
      }
    }
    return matchedAny;
  };

  for (const file of relevant) {
    // Deleted or renamed non-ignored files fail open because their old import edges are gone.
    if (!existsSync(path.join(rootDir, file))) return full(`deleted or moved file: ${file}`);

    if (file.startsWith("apps/catalogue/src/examples/") && file.endsWith(".tsx")) {
      if (!addExampleAndDependents(file)) return full(`unmapped or shared example: ${file}`);
      continue;
    }

    if (file.startsWith("apps/catalogue/src/pages/") && file.endsWith(".tsx")) {
      const pageRoutes = catalogue.pageFileToRoutes.get(file);
      if (!pageRoutes || pageRoutes.size === 0) return full(`unmapped page file: ${file}`);
      for (const r of pageRoutes) addRoute(r);
      continue;
    }

    if (file.startsWith("packages/ui/src/") && /\.(ts|tsx)$/.test(file) && file !== "packages/ui/src/index.ts") {
      // Trace transitive importers inside packages/ui/src to find every affected barrel symbol
      // as well as any direct `@siyahi/ui/*` subpath consumers in apps/catalogue/src.
      const visitedUi = new Set([file]);
      const uiQueue = [file];
      /** @type {Set<string>} */
      const affectedSymbols = new Set();
      /** @type {Set<string>} */
      const directCatalogueUsers = new Set();
      while (uiQueue.length > 0) {
        const current = /** @type {string} */ (uiQueue.shift());
        for (const sym of graph.fileToBarrelSymbols.get(current) ?? []) affectedSymbols.add(sym);
        for (const importer of graph.reverseLocal.get(current) ?? []) {
          if (importer.startsWith("packages/ui/src/") && !visitedUi.has(importer)) {
            visitedUi.add(importer);
            uiQueue.push(importer);
          } else if (importer.startsWith("apps/catalogue/src/")) {
            directCatalogueUsers.add(importer);
          }
        }
      }

      if (affectedSymbols.size === 0 && directCatalogueUsers.size === 0) {
        return full(`UI file has no traceable barrel exports: ${file}`);
      }

      /** @type {Set<string>} */
      const catalogueUsers = new Set(directCatalogueUsers);
      for (const sym of affectedSymbols) {
        if (graph.sharedSymbols.has(sym)) {
          return full(`UI symbol ${sym} (from ${file}) is used by shared catalogue chrome`);
        }
        for (const user of graph.symbolToCatalogueFiles.get(sym) ?? []) catalogueUsers.add(user);
      }

      let matchedRoutes = 0;
      for (const user of catalogueUsers) {
        if (SHARED_CATALOGUE_FILES.has(user)) {
          return full(`UI file ${file} is used by ${user}`);
        }
        if (user.startsWith("apps/catalogue/src/examples/")) {
          if (!addExampleAndDependents(user)) return full(`unmapped consumer ${user} of ${file}`);
          matchedRoutes += 1;
        } else if (user.startsWith("apps/catalogue/src/pages/")) {
          const pageRoutes = catalogue.pageFileToRoutes.get(user);
          if (!pageRoutes || pageRoutes.size === 0) return full(`unmapped page consumer ${user} of ${file}`);
          for (const r of pageRoutes) addRoute(r);
          matchedRoutes += 1;
        } else {
          return full(`unclassified consumer ${user} of ${file}`);
        }
      }

      if (matchedRoutes === 0) return full(`UI file ${file} has no catalogue examples (fail-open)`);
      continue;
    }

    // Everything else (theme CSS, fonts, shots.mjs, workflows, configs, lockfile, barrel, assets, unknown files) fails open.
    return full(`shared or global file: ${file}`);
  }

  const routes = [...selectedRoutes].toSorted();
  if (routes.length === 0) return full("resolved to 0 routes despite visual changes (fail-open)");
  // Once more than ~40% of the catalogue is affected, just run the full catalogue to avoid missing anything subtle.
  if (routes.length >= 35) return full(`${routes.length} routes affected (>=35 threshold)`);

  return {
    mode: "scoped",
    reason: `${routes.length} of ${catalogue.allRoutes.length} routes affected by ${relevant.length} visual file(s)`,
    routes,
    matrix: buildMatrix("scoped", routes.length),
  };
}

function main() {
  const args = process.argv.slice(2);
  let rootDir = process.cwd();
  let filesFile = "";
  let githubOutput = "";
  /** @type {string[]} */
  const cliFiles = [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--root" && args[i + 1]) {
      rootDir = path.resolve(args[++i] ?? rootDir);
    } else if (arg === "--files-file" && args[i + 1]) {
      filesFile = args[++i] ?? "";
    } else if (arg === "--github-output" && args[i + 1]) {
      githubOutput = args[++i] ?? "";
    } else if (arg && !arg.startsWith("-")) {
      cliFiles.push(arg);
    }
  }

  const changedFiles = filesFile ? readFileSync(filesFile, "utf8").split(/\r?\n/).filter(Boolean) : cliFiles;
  const plan = planScreenshots({ rootDir, changedFiles });

  if (githubOutput) {
    appendFileSync(
      githubOutput,
      [
        `mode=${plan.mode}`,
        `reason=${plan.reason}`,
        `routes=${JSON.stringify(plan.routes)}`,
        `matrix=${JSON.stringify(plan.matrix)}`,
      ].join("\n") + "\n",
    );
  }
  console.log(JSON.stringify(plan, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
