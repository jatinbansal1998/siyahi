# @siyahi/tools

Checks and build helpers for pages built on [`@siyahi/ui`](https://www.npmjs.com/package/@siyahi/ui).
Kept apart from the UI package so installing the UI does not pull in Playwright.

## Lint plugin

An [oxlint](https://oxc.rs) JS plugin, `siyahi`. Every rule runs only in files
that import `@siyahi/ui`.

```sh
npm install --save-dev @siyahi/tools@next oxlint
```

| Rule                             | Rejects                                                                                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `siyahi/no-color-literal`        | hex, `rgb()`, `hsl()`, `oklch()` and other colour literals in strings                                                                                             |
| `siyahi/no-scheme-variant`       | `dark:` and `light:` Tailwind variants                                                                                                                            |
| `siyahi/no-numeric-font-size`    | `fontSize: 13`, `fontSize="12px"`                                                                                                                                 |
| `siyahi/no-accent-border`        | thick one-sided accent stripes (`border-l-2/4/8`, `border-r-*`, `border-s-*`, `border-e-*`, `border-l-[...]`); 1px dividers (`border-l`, `border-r`) stay allowed |
| `siyahi/no-backdrop-blur`        | `backdrop-blur` classes (`backdrop-blur-none` stays allowed); floating surfaces stay flat and solid without glass blur                                            |
| `siyahi/no-manual-number-format` | direct `Intl.NumberFormat` or `.toLocaleString()` calls; use `useFormat()` or `Delta` instead                                                                     |
| `siyahi/no-chart-theme-map`      | a chart config `theme: { light, dark }` map; shadcn's chart applies the dark half only under a `.dark` class                                                      |
| `siyahi/no-raw-colors`           | Tailwind palette colours such as `bg-pink-500` ([@shadcn/lint](https://github.com/shadcn-ui/lint))                                                                |
| `siyahi/no-arbitrary-values`     | arbitrary values such as `text-[13px]`, `w-[37px]`, `bg-[#fff]` ([@shadcn/lint](https://github.com/shadcn-ui/lint))                                               |
| `siyahi/no-restyle`              | classes that change a component's spacing, colour, shape or type, such as `<CardContent className="gap-4">` ([@shadcn/lint](https://github.com/shadcn-ui/lint))   |

```json
{
  "plugins": ["react"],
  "jsPlugins": ["@siyahi/tools/lint"],
  "settings": { "shadcn": { "ui": "@siyahi/ui", "themeImports": ["^@siyahi/ui/"] } },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/exhaustive-deps": "error",
    "react/jsx-key": "error",
    "react/jsx-no-duplicate-props": "error",
    "react/jsx-no-undef": "error",
    "siyahi/no-color-literal": "error",
    "siyahi/no-scheme-variant": "error",
    "siyahi/no-numeric-font-size": "error",
    "siyahi/no-accent-border": "error",
    "siyahi/no-backdrop-blur": "error",
    "siyahi/no-manual-number-format": "error",
    "siyahi/no-chart-theme-map": "error",
    "siyahi/no-raw-colors": "error",
    "siyahi/no-arbitrary-values": "error",
    "siyahi/no-restyle": "error"
  }
}
```

`siyahi/no-restyle` lets a page place a component (margin, width, grid and
flex placement) and nothing else; `Collapsible` and `CollapsibleContent`, which
draw nothing of their own, may also take spacing. Put anything else on a plain
element inside or around the component: `<CardContent><div className="flex
flex-col gap-4">`, `<TableCell><span className="font-mono">`,
`<div className="border"><Command>`. Body text is already
`tabular-nums`, so cells need no class for it.

A Vite+ or ESLint config can spread every page rule at once, and optionally
spread `noMocking` (`no-restricted-imports`, `no-restricted-globals`,
`no-restricted-properties` banning Vitest `vi`, Jest, Sinon, Nock, MSW,
`node:test` `mock`, `bun:test` `mock`/`spyOn`, `testdouble` and `.only`/`.skip`,
plus `typescript/no-explicit-any`):
`import { noMocking, recommended } from "@siyahi/tools/lint"`.

One more rule is for a component library's own types rather than for pages, so
it runs in every file it is turned on for and is not in `recommended`:
`siyahi/optional-accepts-undefined` rejects an optional property that does not
take undefined, such as `tone?: Tone`, and `--fix` writes
`tone?: Tone | undefined`. Under TypeScript's `exactOptionalPropertyTypes` a
page can only pass `tone: loss ? "negative" : undefined` to the second.
Siyahi runs it on its own package.

## Font preload

A Vite plugin that adds `<link rel="preload" as="font">` tags to the built
`index.html` for Geist's Latin and Latin Extended files, JetBrains Mono's
Latin file and Geist Mono's Latin Extended file: Geist's Latin Extended file
holds its ₹, and the mono draws ₹ from Geist Mono, as JetBrains Mono has none. Without them the browser asks for a font
only once text in it has rendered, so on a slow network the fallback paints
first and the font swaps in seconds later.

```ts
// vite.config.ts
import { preloadFonts } from "@siyahi/tools/vite";
export default defineConfig({ plugins: [react(), tailwindcss(), preloadFonts()] });
```

It runs in `vite build` only. The fonts stay self-hosted: the tags point at
the files Vite emitted from `@siyahi/ui`'s fontsource imports.

The theme's fallback fonts match each font's metrics until it loads: Arial or its
Linux equivalents for body text, Courier New for mono. If an app renders its
own HTML, add preload tags for the build's hashed URLs of
`geist-latin-wght-normal.woff2`, `geist-latin-ext-wght-normal.woff2`,
`jetbrains-mono-latin-wght-normal.woff2` and
`geist-mono-latin-ext-wght-normal.woff2`.

## siyahi-page

```sh
npx siyahi-page /path/to/2026-11-12-gold-flows.tsx [--out gold-flows.html] [--title "Gold flows"]
```

Builds one React page into a single HTML file with its scripts, styles and
fonts inline, so the file can be hosted anywhere or opened with nothing beside
it. About 600 KB for a page with a chart; most of it is React, Recharts and
Geist. The page module's default export renders inside `SiyahiProvider` with
Siyahi's stylesheet, in the catalogue's page frame: one centred `<main>` with
the house gutter (16px on a phone, 32px from 768px) that stacks the page's
blocks 24px apart. The page sets no padding and renders no `<main>` of its
own. Tailwind reads class names from the page's folder.

A page uses only its own folder and the installed packages, by relative
paths, so the folder is the whole of its source: a host that keeps the folder
can return the sources for editing and rebuilding in the page project.
Build and check the page before uploading its HTML; a host such as dash
does not compile it or supply its dependencies. The build fails
on a reference it cannot find, such as a `new URL("../image.svg", …)` or a
stylesheet `url()` whose file is not there, and on a page that builds to more
than one file, such as one with a Web Worker. An absolute path is not checked;
a page never uses one.

A host may wrap the file in a skeleton of its own before serving it. A
Claude artifact does: its `<head>` sets `body { font: 14px -apple-system, …;
background: #fff; color: #000 }` outside any cascade layer, and such a rule
outranks every rule Siyahi's theme keeps in its base layer, so the page drew
on white in the system font. The build therefore adds one unlayered rule,
`html body { background-color: var(--background); color: var(--foreground);
font: inherit }`, which outranks a host's `body` rule and gives the body back
the page's colours and the font `<html>` sets. The page needs no reset of its
own. `color-scheme` already holds, since the theme sets it on `:root`
unlayered, after the host's styles. `siyahi-shots` shoots the file as built,
not as a host wraps it. A page built with `0.1.9-next.43` or earlier lacks the
rule: rebuild it and upload it again.

Run it in a project that has `@siyahi/ui`, `react`, `react-dom`,
`tailwindcss`, `@tailwindcss/vite` and `@vitejs/plugin-react` installed. The
build fails if the project's `@siyahi/ui` and `@siyahi/tools` versions do not
match, stamps `<meta name="generator" content="siyahi-page @siyahi/ui=… @siyahi/tools=…" />`
into the generated HTML, and prints both versions on stdout so a stale page
project is caught immediately. The page itself may live anywhere, a scratch
folder included: every package it
imports resolves from that project. The project's own `vite.config` is not
used. `--title` defaults to the file name without its date, `gold flows`.

Build integrations can call the function, which returns the HTML:

```ts
import { buildPage } from "@siyahi/tools/page";
const html = await buildPage({ page, title: "Gold flows", project: process.cwd() });
```

For standalone pages, reuse a page project outside the hosting repository
rather than installing dependencies for every page.
Choose a published version with `npm view @siyahi/ui dist-tags.next` and pin
that exact version for both `@siyahi/ui` and `@siyahi/tools` in a new project's
`package.json`; keep its lockfile to reproduce builds. Install the build
packages listed above and configure the lint plugin from this README.
Keep each page's local files in a subfolder, with the project's package files
above it. Gitignore a `build/` output directory and create it before building.
Then, from that project:

```sh
npx --no-install oxlint --deny-warnings pages/gold
npx --no-install siyahi-page pages/gold/2026-11-12-gold-flows.tsx --out build/2026-11-12-gold-flows.html --title "Gold flows"
npx --no-install siyahi-shots file://"$PWD"/build/2026-11-12-gold-flows.html
```

Inspect the generated screenshots and upload that same HTML to the host.
Preserve the date prefix when naming the output if the host uses it for the
page's date. The host's package versions have no effect on the HTML; a later
Siyahi release reaches a page only after rebuilding and uploading it again.

## siyahi-cls

```sh
npx siyahi-cls http://localhost:4173/ [more URLs] [--out cls] [--font "JetBrains Mono Variable"] [--wait-for h1] [--network slow-3g|none] [--hold-fonts] [--max-cls 0.01]
```

Loads each URL in Chromium with a cold cache over Chrome DevTools' Slow 3G
profile (400 kbit/s, 2 s round trips), 1920 and 390 pixels wide, and reports
how far the page moves after its first paint: Cumulative Layout Shift, the
layout shifts behind it, when the first `--font` face loaded, the
`font-display` in effect, and whether the font was already loaded at the
first paint. It shoots the page as soon as `--wait-for` is visible and again
once the font has loaded and the page has settled, writes both PNGs and an
overlay of the two (ink only the first paint has shows red, ink only the
second has shows cyan), and lists the text boxes that moved between them.

`--hold-fonts` holds every woff2 response until the first shot, so the
fallback always paints first: the worst case, a first visit on which the font
arrives after the page. A page fails when its CLS is above `--max-cls` or a
text box inside the first screen moved; boxes that moved further down are
counted (`moved=` against `in-view=`) and listed, but do not fail it. Run `npx playwright install chromium` once.

## siyahi-shots

```sh
npx siyahi-shots http://localhost:5173/#/page [more URLs or page.tsx files] [--out shots] [--gutter 16] [--font "Geist"] [--chrome '[data-slot="sidebar"]'] [--wait-for h1] [--widths 1920,768,440,390] [--script probe.mjs] [--browser chromium] [--concurrency 2]
```

A `.tsx` or `.jsx` argument is a page file: it is built with `siyahi-page`
into `--out`, from the project the command runs in, and shot as that one
file, as it will be hosted.

Renders each URL in Chromium at 1920, 768 (tablet), 440 (large phone) and 390 (standard phone)
pixels wide, light and dark — with touch enabled under 768px so
`@media (pointer: coarse)` rules run as they do on real phones — and
writes one full-page PNG per mode to `shots/`. A page taller than 16,000 pixels
is written as equal segments, `<name>-1.png`, `<name>-2.png` and so on, which
together cover the whole page; the run lists every file. A rerun replaces the
page's earlier shots. Two pages are captured at a time in one browser by default (`--concurrency 1`–`16`); each
page still runs every requested width in both light and dark.

It measures the page once the network is quiet, an element matching
`--wait-for` (by default `h1`) is visible, two animation frames have passed
and the fonts are ready, so content a page renders after loading its data is
in the shot. A mode fails when nothing matches within 15 seconds; pass a
selector that only the finished page has, such as `--wait-for '[data-ready]'`. It fails when visible text or a
card comes closer than `--gutter` pixels to either edge, when the page scrolls
sideways, when text or a control (a heading, paragraph, cell, link, button or
field) is cut off at the side by a box that hides its overflow, such as a card,
or when the body font is not a loaded `--font` family. The cut-off check names
each element and the pixels it loses, `button "Monthly return" by 56px`; the
page never scrolls sideways in that case, so the scroll check cannot see it. It
also fails when one piece of visible text sits over another, such as a chart
label over a legend: lines of page text, SVG text, and the words a canvas chart
draws (TimeSeriesChart's labels) all count. It names both and where they meet,
`text "entries allowed" overlaps "out" at 312,540`. Text cut off by its box,
lines of one paragraph that only touch, and page text scrolling behind opaque
floating chrome (`FloatingBar`, `PageToc` and `--chrome`) do not count; text
inside the same floating bar is still checked against itself. A page that names its font
and loads none fails. Content that
scrolls sideways inside its own box is exempt from the gutter, and so is
anything inside `--chrome` (by default the shadcn sidebar, which sits flush to
the edge by design). The font default, Geist, is Siyahi's page face where the device has no Apple system
face; on an Apple device the system face that leads the stack passes the check. Pass another family for other
pages. Run `npx playwright install chromium` once.

Pass `--widths 320,390,440,768,1366,1920` to include small phones, tablets and laptops,
each width runs in light and dark, or only in the scheme it names, as in
`--widths 1440-light,390-dark`. The check also rejects a scrolling table whose
frozen columns occupy more than half its available width, and any visible heading
or card description squeezed narrower than 160px across three or more lines inside
a wider block. A chart or a table wider than its box fails unless the box fades at
its edge (a `mask-image`, as Siyahi's tables and charts have), since a phone draws
no scrollbar to say that more is a swipe away, and also fails if a left edge fade is
stuck on while `scrollLeft` is 0 or if a chart renders with a zero-dimension SVG or
canvas. A short row that scrolls sideways (tabs, a toolbar of toggles) fails
when it can also be dragged up and down by a few pixels, as it can when a control's
44px tap area on a touchscreen is taller than the row: give the row
`overflow-y: hidden`.

A page error or a console error, such as a failed request, fails the mode and is
printed under it.

Pass `--browser webkit` to draw and check the pages in WebKit, Safari's engine,
once `npx playwright install --with-deps webkit` has run. Each mode's name then ends in
`-webkit`, so its files sit beside Chromium's. In a script, tap text inside an SVG at a
point of your own (`page.touchscreen.tap(x, y)`, from its `getBoundingClientRect()`):
Playwright misplaces it in WebKit.

To check a control, hover or tooltip, pass `--script` a module whose default
export takes Playwright's `page` and the mode (`{ name, width, height, dark }`).
It runs in every mode once the page is ready, at the mode's screen size; whatever
it returns is printed as `data=<JSON>` under the mode, and the checks measure the
page as the script left it. The full-page shot is taken after the viewport grows
to the page's height, which can undo a hover or close a tooltip, so take the
picture of an interaction inside the script, in the state it made. A locator's
`screenshot` gives just the card:

```js
// hover.mjs: the tooltip of a chart's first bar, as text and as a picture
export default async (page, mode) => {
  const card = page.locator('[data-slot="card"]', { hasText: "Revenue by channel" });
  await card.locator(".recharts-bar-rectangle").first().hover();
  await card.screenshot({ path: `shots/hover-${mode.name}.png` });
  return (await card.locator(".recharts-tooltip-wrapper").innerText()).split("\n");
};
```

```sh
npx siyahi-shots http://localhost:4173/#/data/bar-chart --script hover.mjs
```

## siyahi-contrast

```sh
npx siyahi-contrast path/to/theme.css
```

Reads the light `:root` block and the `@variant dark { … }` block inside it.
Every checked token must be set in both; dark never borrows a light value. It
checks each pair on the canvas and on the card, blending a translucent fill over
the surface under it. It fails unless text reaches 4.5:1 on the page, on its own
fill and on the tints Siyahi's components put it on (Callout washes, the
destructive tint and its hover, code-line fills, treemap heat steps), a field's
edge, the focus ring, a selected tab and every chart and meaning colour reach
3:1 against what is next to them, every bar colour's tint (`--bar-tint`) reaches
1.5:1 against the card and each slot's against the next slot's, and every colour sits inside sRGB. Slots two
apart share a lightness and are told apart by hue, so series take slots in
order.
