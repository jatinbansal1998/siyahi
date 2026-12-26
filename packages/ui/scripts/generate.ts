// Writes every generated file in @siyahi/ui. With --check, writes nothing and
// fails when a committed file differs from what this script would write.
//
//   styles/shadcn.css     shadcn's tailwind.css, so the shadcn CLI is not a
//                         runtime dependency
//   registry.lock.json    origin, licence and hash of each registry add-on,
//                         read from the header every copied file carries
//   src/index.ts          the barrel behind `import { … } from "@siyahi/ui"`
//   README.md, DESIGN.md, LICENSE, THIRD_PARTY_NOTICES.md
//                         copies of the root files, so every tarball carries
//                         them (MIT needs the notices to travel with the
//                         code); packages/tools gets LICENSE and the notices
//
// `outputs` below lists the rest: the fonts, the agent manifest and examples.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import process from "node:process";

const root = path.resolve(import.meta.dirname, "..");
const repo = path.resolve(root, "../..");
const read = (file: string): string => readFileSync(path.join(root, file), "utf8");
const sha256 = (text: string): string => createHash("sha256").update(text).digest("hex");

function shadcnCss(): string {
  const source = readFileSync(path.join(root, "node_modules/shadcn/dist/tailwind.css"), "utf8");
  const { version } = JSON.parse(readFileSync(path.join(root, "node_modules/shadcn/package.json"), "utf8")) as {
    version: string;
  };
  return `/*
 * Copied from shadcn@${version}/dist/tailwind.css by scripts/generate.ts. Do not edit.
 * Origin: https://github.com/shadcn-ui/ui/tree/main/packages/shadcn
 * Licence: MIT, Copyright (c) 2023 shadcn
 * sha256: ${sha256(source)}
 */
${source}`;
}

// Font metrics in font units, as @capsizecss/metrics 4.4.0 reads them from the
// font files. xWidthAvg is capsize's average advance of English text: the
// Latin letters and the space, weighted by how often each occurs. Geist's 400
// numbers are those of the woff2 fontsource ships; the other weights are
// Google Fonts' static instances of the same variable font.
interface FontMetrics {
  unitsPerEm: number;
  ascent: number;
  descent: number;
  lineGap: number;
  xWidthAvg: number;
}

const geistAt = (xWidthAvg: number): FontMetrics => ({
  unitsPerEm: 1000,
  ascent: 1005,
  descent: -295,
  lineGap: 0,
  xWidthAvg,
});
const ARIAL = { unitsPerEm: 2048, ascent: 1854, descent: -434, lineGap: 67, xWidthAvg: 913 };
const ARIAL_BOLD = { ...ARIAL, xWidthAvg: 983 };
const COURIER_NEW = { unitsPerEm: 2048, ascent: 1705, descent: -615, lineGap: 0, xWidthAvg: 1229 };
// JetBrains Mono's ascent and descent from its files' hhea table (its typo metrics, which it tells browsers to use,
// are the same), and its advance, 600 at every weight; no line gap.
const JETBRAINS_MONO = { unitsPerEm: 1000, ascent: 1020, descent: -300, lineGap: 0, xWidthAvg: 600 };
// The theme draws the mono at 92.3% of the font size, by size-adjust on its faces, so no component sets a size of
// its own for it: a character is 0.554em wide (6.65px at the ticks' 12px) and the lowercase 0.51em tall.
const MONO_SIZE_ADJUST = 0.923;
const drawnAt = (font: FontMetrics, scale: number): FontMetrics => ({
  ...font,
  ascent: font.ascent * scale,
  descent: font.descent * scale,
  lineGap: font.lineGap * scale,
  xWidthAvg: font.xWidthAvg * scale,
});

// capsize's average sums advances, but Geist kerns: English text set in Geist
// is 1.8% narrower than the sum, net of Arial's own kerning (1.7 to 2.0% across
// five documents at 400 and 600, measured in Chromium against Liberation Sans).
// JetBrains Mono, the mono, does not kern.
const GEIST_KERNING = 0.982;

// Liberation and Arimo (Linux, ChromeOS) are drawn to Arial's metrics, and
// Liberation Mono and Cousine to Courier New's, so one face serves each set.
// DejaVu Sans Mono, the mono on a Linux without them, is 1233 of 2048 wide to
// Courier New's 1229, so it shares the mono faces 0.3% wide.
// Each name is listed as its full name and its PostScript name, the two names
// local() matches.
const ARIAL_REGULAR = ["Arial", "ArialMT", "Liberation Sans", "LiberationSans", "Arimo Regular", "Arimo-Regular"];
const ARIAL_BOLD_FILES = [
  "Arial Bold",
  "Arial-BoldMT",
  "Liberation Sans Bold",
  "LiberationSans-Bold",
  "Arimo Bold",
  "Arimo-Bold",
];
const COURIER_REGULAR = [
  "Courier New",
  "CourierNewPSMT",
  "Liberation Mono",
  "LiberationMono",
  "Cousine Regular",
  "Cousine-Regular",
  "DejaVu Sans Mono",
  "DejaVuSansMono",
];
const COURIER_BOLD = [
  "Courier New Bold",
  "CourierNewPS-BoldMT",
  "Liberation Mono Bold",
  "LiberationMono-Bold",
  "Cousine Bold",
  "Cousine-Bold",
  "DejaVu Sans Mono Bold",
  "DejaVuSansMono-Bold",
];

interface FallbackFace {
  family: string;
  weights: string;
  font: FontMetrics;
  kerning: number;
  fallback: FontMetrics;
  locals: string[];
}

// One face per band of weights, scaled to Geist's width at that weight. Bold
// bands draw the fallback's bold file: a synthetic bold keeps the regular
// advances, so bold text would come up short. JetBrains Mono is 600 units wide
// at every weight, and Courier New 1229 of 2048, so its bands differ only in file.
const sans = (weights: string, xWidthAvg: number, fallback: FontMetrics, locals: string[]): FallbackFace => ({
  family: "Geist Fallback",
  weights,
  font: geistAt(xWidthAvg),
  kerning: GEIST_KERNING,
  fallback,
  locals,
});
const mono = (weights: string, locals: string[]): FallbackFace => ({
  family: "JetBrains Mono Fallback",
  weights,
  font: drawnAt(JETBRAINS_MONO, MONO_SIZE_ADJUST),
  kerning: 1,
  fallback: COURIER_NEW,
  locals,
});
const FALLBACK_FACES: FallbackFace[] = [
  sans("100 450", 467, ARIAL, ARIAL_REGULAR),
  sans("451 550", 478, ARIAL, ARIAL_REGULAR),
  sans("551 650", 489, ARIAL_BOLD, ARIAL_BOLD_FILES),
  sans("651 900", 499, ARIAL_BOLD, ARIAL_BOLD_FILES),
  mono("100 550", COURIER_REGULAR),
  mono("551 900", COURIER_BOLD),
];

const percent = (ratio: number): string => `${Number((ratio * 100).toFixed(2))}%`;

// The capsize and fontaine sums: scale the fallback until its average width
// is Geist's, then set its ascent, descent and line gap to Geist's at that size.
function fallbackFace({ family, weights, font, kerning, fallback, locals }: FallbackFace): string {
  const sizeAdjust = ((font.xWidthAvg / font.unitsPerEm) * kerning) / (fallback.xWidthAvg / fallback.unitsPerEm);
  const em = font.unitsPerEm * sizeAdjust;
  return `@font-face {
  font-family: "${family}";
  src: ${locals.map((name) => `local("${name}")`).join(", ")};
  font-weight: ${weights};
  size-adjust: ${percent(sizeAdjust)};
  ascent-override: ${percent(font.ascent / em)};
  descent-override: ${percent(-font.descent / em)};
  line-gap-override: ${percent(font.lineGap / em)};
}`;
}

interface FontFile {
  fontsource: string;
  file: string;
  range?: string | undefined;
}

// Geist's Latin and Latin Extended files, copied out of fontsource, which also ships Cyrillic and Vietnamese:
// a browser fetches only the subsets a page draws, but siyahi-page inlines every file a stylesheet names, so
// the theme names only these.
const GEIST_FILES: FontFile[] = [
  { fontsource: "geist", file: "geist-latin-ext-wght-normal.woff2" },
  { fontsource: "geist", file: "geist-latin-wght-normal.woff2" },
];

// JetBrains Mono's Latin and Latin Extended files, copied out of fontsource, which also ships Cyrillic, Greek and
// Vietnamese: a browser fetches only the subsets a page draws, but siyahi-page inlines every file a stylesheet names,
// so the theme names only these. JetBrains Mono has no rupee sign, which the default locale prints on every amount,
// so the sign alone comes from Geist Mono, whose advance is also 600 units: at the same 92.3% it is a digit wide.
// Ranges not given are read from fontsource's own stylesheet.
const MONO_FILES: FontFile[] = [
  { fontsource: "jetbrains-mono", file: "jetbrains-mono-latin-wght-normal.woff2" },
  { fontsource: "jetbrains-mono", file: "jetbrains-mono-latin-ext-wght-normal.woff2" },
  { fontsource: "geist-mono", file: "geist-mono-latin-ext-wght-normal.woff2", range: "U+20B9" },
];
const fontFile = ({ fontsource, file }: FontFile): string =>
  fileURLToPath(import.meta.resolve(`@fontsource-variable/${fontsource}/files/${file}`));

// fontsource's @font-face for one file: its weight range and unicode range.
function fontsourceFace(face: FontFile): { weight: string; range: string } {
  const css = readFileSync(path.join(path.dirname(fontFile(face)), "../index.css"), "utf8");
  const match = new RegExp(
    `font-weight: ([^;]+);[^}]*files/${face.file.replaceAll(".", "\\.")}[^}]*unicode-range: ([^;]+);`,
  ).exec(css);
  if (!match?.[1] || !match[2])
    throw new Error(`no font-weight or unicode-range for ${face.file} in fontsource's index.css`);
  return { weight: match[1], range: match[2] };
}

function geistFontCss(): string {
  const faces = GEIST_FILES.map((face) => {
    const { weight, range } = fontsourceFace(face);
    return `@font-face {
  font-family: "Geist Variable";
  font-style: normal;
  font-display: swap;
  font-weight: ${weight};
  src: url(./fonts/${face.file}) format("woff2-variations");
  unicode-range: ${face.range ?? range};
}`;
  });
  return `/*
 * Generated by scripts/generate.ts from @fontsource-variable/geist.
 * Do not edit. Geist's Latin and Latin Extended faces only, keeping Cyrillic and Vietnamese out of siyahi-page builds.
 */
${faces.join("\n\n")}
`;
}

// JetBrains Mono's Latin Extended range claims the rupee sign, which the file has no glyph for. Cut the sign out, or
// a page that prints an amount fetches that file for nothing before the rupee face draws it.
const withoutRupee = (range: string): string => range.replace("U+20AD-20C0", "U+20AD-20B8,U+20BA-20C0");

function monoFontCss(): string {
  // Every face takes JetBrains Mono's weights: a browser matches a weight among faces with the same descriptors, so a
  // rupee face with Geist Mono's own 100 to 900 would win at 400 alone and leave every other letter to the fallback.
  const { weight } = fontsourceFace(MONO_FILES[0]!);
  // A browser tries the faces of one family that cover a character last-declared first; the rupee face comes last.
  const faces = MONO_FILES.map((face) => {
    const { range } = fontsourceFace(face);
    return `@font-face {
  font-family: "JetBrains Mono Variable";
  font-style: normal;
  font-display: swap;
  font-weight: ${weight};
  size-adjust: ${percent(MONO_SIZE_ADJUST)};
  src: url(./fonts/${face.file}) format("woff2-variations");
  unicode-range: ${face.range ?? withoutRupee(range)};
}`;
  });
  return `/*
 * Generated by scripts/generate.ts from @fontsource-variable/jetbrains-mono and @fontsource-variable/geist-mono.
 * Do not edit. JetBrains Mono's Latin and Latin Extended faces, drawn at ${percent(MONO_SIZE_ADJUST)} of the font size, and
 * Geist Mono's rupee sign, which JetBrains Mono lacks, under the same family.
 */
${faces.join("\n\n")}
`;
}

function fallbackFontsCss(): string {
  return `/*
 * Generated by scripts/generate.ts. Do not edit.
 * System fonts scaled to Geist's and JetBrains Mono's metrics. The theme names
 * each right after its font, so the text a browser draws while the font loads
 * takes the space the font will, and nothing moves when it swaps in.
 */
${FALLBACK_FACES.map(fallbackFace).join("\n\n")}
`;
}

const filesUnder = (dir: string): string[] =>
  readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
    .toSorted();

interface LockEntry {
  file: string;
  registry: string;
  origin: string;
  licence: string;
  copied: string;
  sha256: string;
}

const HEADER =
  /^\/\/ Registry: (?<registry>\S+)\n\/\/ Origin: (?<origin>\S+)\n\/\/ Licence: (?<licence>.+)\n\/\/ Copied: (?<copied>\d{4}-\d{2}-\d{2}), sha256 (?<sha256>[0-9a-f]{64})\n/;

function registryLock(): string {
  const notices = readFileSync(path.join(repo, "THIRD_PARTY_NOTICES.md"), "utf8");
  const items: LockEntry[] = filesUnder("src/components/registry").map((file) => {
    const source = read(file);
    const match = HEADER.exec(source);
    const groups = match?.groups;
    if (!groups) throw new Error(`${file}: no registry header (Registry, Origin, Licence, Copied lines)`);
    const entry: LockEntry = {
      file,
      registry: groups.registry ?? "",
      origin: groups.origin ?? "",
      licence: groups.licence ?? "",
      copied: groups.copied ?? "",
      sha256: groups.sha256 ?? "",
    };
    if (!notices.includes(entry.origin)) throw new Error(`${file}: ${entry.origin} is not in THIRD_PARTY_NOTICES.md`);
    const body = source.slice(match[0].length);
    if (sha256(body) !== entry.sha256 && !body.includes("// Siyahi edit:")) {
      throw new Error(`${file}: differs from the copy its header hashes but has no // Siyahi edit: line`);
    }
    return entry;
  });
  return `${JSON.stringify({ generatedBy: "packages/ui/scripts/generate.ts", items }, null, 2)}\n`;
}

// Add-ons keep their internals (helpers, hooks, their own table primitive)
// out of the barrel; only their components and types are public.
const INTERNAL = /\/(lib|hooks|config|ui)\//;

interface Exported {
  name: string;
  isType: boolean;
}

// Reads a module's export names. Good enough for the shapes shadcn and the
// add-ons use; tsc reports any clash this misses.
function exportsOf(file: string): Exported[] {
  const source = read(file);
  const found: Exported[] = [];
  for (const m of source.matchAll(
    /^export (?:declare )?(?:async )?(function|const|let|class|interface|type|enum) (\w+)/gm,
  )) {
    found.push({ name: m[2] ?? "", isType: m[1] === "interface" || m[1] === "type" });
  }
  for (const m of source.matchAll(/^export (type )?\{([^}]*)\}(?! from)/gm)) {
    for (const part of (m[2] ?? "")
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean)) {
      const isType = Boolean(m[1]) || part.startsWith("type ");
      found.push({
        name:
          part
            .replace(/^type /, "")
            .split(/\s+as\s+/)
            .at(-1) ?? "",
        isType,
      });
    }
  }
  return found;
}

// Names an add-on exports that an earlier module already exports, and what
// the barrel calls them instead. A new clash without an entry fails the
// generator, so no export is ever dropped silently.
const RENAMES: Record<string, Record<string, string>> = {
  "src/components/registry/heatmap/weekday-heatmap.tsx": { ColorConfig: "WeekdayColorConfig" },
  "src/components/registry/niko-table/types/index.ts": { DataTableHeader: "DataTableHeaderCell" },
};

// `export *` from two modules that share a name exports neither, so a module
// with a name an earlier module already took gets an explicit list instead.
function barrel(): string {
  const modules = [
    ...filesUnder("src/components/ui"),
    ...filesUnder("src/components/registry").filter(
      (file) => !INTERNAL.test(file.replace("src/components/registry", "")),
    ),
    ...filesUnder("src/components/siyahi"),
    "src/lib/chart-series.ts",
    "src/lib/chart-frame.tsx",
    "src/lib/lightweight-chart.ts",
    "src/lib/chart-stacked-bars.ts",
    "src/lib/ticks.ts",
    "src/lib/tone.ts",
    "src/lib/heat.ts",
    "src/lib/use-element-width.ts",
    "src/lib/format.ts",
    "src/lib/locale.ts",
    // cn, so a component a page carries itself merges classes as the package's do.
    "src/lib/utils.ts",
  ];
  const taken = new Set<string>();
  const lines = modules.map((file) => {
    const specifier = `./${file.replace(/^src\//, "").replace(/\.tsx?$/, "")}`;
    const names = exportsOf(file);
    const clash = names.some(({ name }) => taken.has(name));
    const renames = RENAMES[file] ?? {};
    const exported = names.map(({ name, isType }) => {
      if (!taken.has(name)) return { name, isType, as: name };
      const as = renames[name];
      if (!as) throw new Error(`${file} exports ${name}, which an earlier module exports too; add it to RENAMES`);
      return { name, isType, as };
    });
    for (const { as } of exported) taken.add(as);
    if (!clash) return `export * from "${specifier}"`;
    const listed = (list: typeof exported) => list.map((e) => (e.as === e.name ? e.name : `${e.name} as ${e.as}`));
    const values = listed(exported.filter((e) => !e.isType));
    const types = listed(exported.filter((e) => e.isType));
    return [
      values.length ? `export { ${values.join(", ")} } from "${specifier}"` : "",
      types.length ? `export type { ${types.join(", ")} } from "${specifier}"` : "",
    ]
      .filter(Boolean)
      .join("\n");
  });
  return `// Generated by scripts/generate.ts from the component folders. Do not edit.\n${lines.join("\n")}\n`;
}

const fromRepo = (file: string) => () => readFileSync(path.join(repo, file), "utf8");

interface AgentExample {
  file: string;
  components: string[];
}

interface AgentNeed {
  need: string;
  guidance: string;
}

const exampleDir = "apps/catalogue/src/examples";
const examples: AgentExample[] = readdirSync(path.join(repo, exampleDir))
  .filter((file) => file.endsWith(".tsx"))
  .toSorted()
  .map((file) => {
    const source = fromRepo(`${exampleDir}/${file}`)();
    const components = [...source.matchAll(/import\s*\{([^}]+)\}\s*from\s*"@siyahi\/ui"/g)]
      .flatMap((match) => (match[1] ?? "").split(","))
      .map((name) => name.trim())
      .filter((name) => name && !name.startsWith("type "));
    return { file: `agents/examples/${file}`, components };
  });

function agentManifest(): string {
  const choices = JSON.parse(read("agent-needs.json")) as AgentNeed[];
  const needs = choices.map(({ need, guidance }) => ({
    need,
    guidance,
    components: [...guidance.matchAll(/`([A-Z]\w*)`/g)].map((match) => match[1]),
  }));
  if (!needs.length) throw new Error("agent-needs.json: no component choices");
  return `${JSON.stringify(
    {
      generatedBy: "packages/ui/scripts/generate.ts",
      import: "@siyahi/ui",
      props: "dist/index.d.ts",
      setup: "README.md#install",
      layout: "README.md#surfaces",
      recipes: {
        dashboard: "agents/examples/surfaces.tsx",
        table: "agents/examples/data-table.tsx",
        filters: "agents/examples/data-table-filters.tsx",
        rankedLabels: "agents/examples/bar-list-labels.tsx",
        detail: "agents/examples/page-section.tsx",
        shell: "agents/examples/app-sidebar.tsx",
      },
      needs,
      examples,
    },
    null,
    2,
  )}\n`;
}

const outputs: Record<string, () => string | Buffer> = {
  "styles/shadcn.css": shadcnCss,
  "styles/fallback-fonts.css": fallbackFontsCss,
  "styles/geist.css": geistFontCss,
  "styles/jetbrains-mono.css": monoFontCss,
  ...Object.fromEntries(
    [...GEIST_FILES, ...MONO_FILES].map((face) => [`styles/fonts/${face.file}`, () => readFileSync(fontFile(face))]),
  ),
  "registry.lock.json": registryLock,
  "src/index.ts": barrel,
  "agents/manifest.json": agentManifest,
  ...Object.fromEntries(examples.map(({ file }) => [file, fromRepo(`${exampleDir}/${path.basename(file)}`)])),
  "README.md": fromRepo("README.md"),
  "DESIGN.md": fromRepo("DESIGN.md"),
  LICENSE: fromRepo("LICENSE"),
  "THIRD_PARTY_NOTICES.md": fromRepo("THIRD_PARTY_NOTICES.md"),
  "../tools/LICENSE": fromRepo("LICENSE"),
  "../tools/THIRD_PARTY_NOTICES.md": fromRepo("THIRD_PARTY_NOTICES.md"),
};

const check = process.argv.includes("--check");
const changed: string[] = [];
const generatedExamples = path.join(root, "agents/examples");
// An example deleted from the catalogue must disappear from the package too.
const previousExamples = existsSync(generatedExamples) ? readdirSync(generatedExamples) : [];
for (const file of previousExamples) {
  const relative = `agents/examples/${file}`;
  if (relative in outputs) continue;
  changed.push(relative);
  if (!check) rmSync(path.join(root, relative));
}
for (const [file, render] of Object.entries(outputs)) {
  const next = render();
  let current: string | Buffer | null = null;
  try {
    current = typeof next === "string" ? read(file) : readFileSync(path.join(root, file));
  } catch {
    // Missing counts as stale.
  }
  if (typeof next === "string" ? current === next : Buffer.isBuffer(current) && current.equals(next)) continue;
  changed.push(file);
  if (!check) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), next);
  }
}
if (check && changed.length > 0) {
  console.error(`Stale generated files in packages/ui: ${changed.join(", ")}. Run \`pnpm generate\` and commit.`);
  process.exit(1);
}
console.log(changed.length ? `wrote ${changed.join(", ")}` : "generated files are current");
