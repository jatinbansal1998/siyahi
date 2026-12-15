---
name: siyahi
description: >-
  Build coherent React UI and self-contained pages with @siyahi/ui. Use when
  using Siyahi, asking for house style, building data-heavy pages in a
  project that uses the package, or publishing such a page as a Claude artifact.
---

# Siyahi

Siyahi is shadcn/ui on Base UI and Tailwind CSS, with a shared theme,
charts, tables and formatters. Source: https://github.com/jatinbansal1998/siyahi.
Catalogue: https://siyahi.jatinbansal.com.
Installation: https://github.com/jatinbansal1998/siyahi#for-agents.
The shareable skill lives at `skills/siyahi/SKILL.md` in that public repository;
install it with `npx skills add jatinbansal1998/siyahi --skill siyahi --agent claude-code --agent codex`.

## Select before writing

1. From the consuming app, run `npm ls @siyahi/ui @siyahi/tools` to find its
   installed versions. For a new app, run `npm view @siyahi/ui dist-tags.next`
   and pin that exact version, without a caret, for both packages.
2. Read the installed `@siyahi/ui/agents/manifest.json`. Paths in it are relative
   to the package directory, normally `node_modules/@siyahi/ui`. Search its
   `needs` for the task, then match `components` against the `examples` index.
   Read only the selected example files. `recipes` points to existing
   compositions for larger tasks. Read the installed README's Install section
   when setting up the app.
3. Follow the examples' imports and composition. Exact prop types are in
   `dist/index.d.ts`; follow its re-exports to the component's declaration.
   Do not invent props from memory or copy old consumer pages.
4. For an older package without the manifest, use its README's **Which
   component** table. Upgrade only if the task needs a missing capability;
   read the selected version's changelog before changing an existing pin.

If the package is not installed, fetch the chosen version with
`npm pack @siyahi/ui@<version>` into a temporary directory and extract the
tarball there. Read its README for setup, then the same manifest and examples.
The package is the authority for the installed version; the skill carries no
component inventory. Do not depend on a local Siyahi checkout or another skill.

## Coherence with freedom

Use the package for controls, charts, tables, numerical formatting and theme.
Choose the page's hierarchy, arrangement, narrative and interactions to fit the
task. Recipes are editable compositions, not a mandatory page schema. Custom
layouts and product-specific logic belong in the consuming app.

- Prefer existing components and their props, slots and children. Use
  `className` for layout; keep colours and typography on the theme.
  `@siyahi/ui` exports every shadcn component (checkbox, switch, hover card,
  combobox, drawer, pagination, and the rest), already in the house look, and
  `cn` for merging classes.
- Charts prefer the chart cards and their supported props (`BarChartCard`,
  `LineChartCard`, `AreaChartCard`, `TimeSeriesChartCard`, `ScatterChartCard`,
  etc.) matched to the manifest's `needs`. When a page genuinely needs a custom
  visualization not covered by the cards, extend using Siyahi's exported
  primitives instead of hand-rolling theme styles: wrap custom Recharts marks
  in `ChartFrame` (with `barFill`, `haloLine`, `linearAxis`, `ticksFor`,
  `seriesRow`), pass `onChartReady` to `TimeSeriesChart` / `TimeSeriesChartCard`
  to attach TradingView Lightweight Charts plugins or overlays, or bootstrap a
  standalone themed canvas chart with `createThemedChart` (plus `timeLabels`,
  `timeSeconds`, `StackedBarsSeries`). For custom status/heat widgets, reuse
  `TONES`, `heat`, `useElementWidth`, `useFormat`, and `cn`.
- Use semantic colour tokens; categories remain neutral. No gradients.
  Two-direction bars and baselines (`negativeColor` on `BarChartCard` and
  `TimeSeriesChart` histograms/baselines) accept any `ChartColor` pair: use
  `var(--positive)` / `var(--negative)` when sign means gain/loss, and neutral
  chart slots such as `var(--chart-1)` / `var(--chart-2)` when above/below zero
  means neutral opposing flows (inflows vs outflows, imports vs exports).
  Terminal amber lives in `link`, the eyebrow and the sidebar's selected item; place
  it, do not spread it. Buttons, badges, toggles and focus stay monochrome.
  Numbers use `useFormat()`, changes use `Delta`; do not replace the formatters
  with bare `toLocaleString()`. Prose uses `max-w-prose`.
- Follow the installed `DESIGN.md` (`node_modules/@siyahi/ui/DESIGN.md`)
  before designing or changing UI: its rules on colour, emphasis, surfaces,
  shape, labels and words are binding. In short, colour carries meaning and emphasis
  tints the whole box (`StatusAlert`, `StatusBadge`, `Callout`, `Quote`), never
  a stripe down one side. Data blocks sit open on the page, with no box or
  rule: add no rounded corners, shadows, boxes or gaps of your own between
  them, and do not restyle a stock component. Leave chart heights out so they follow the
  chart's width.
- The installed README owns chart colours, locale and dark mode.
  Include `<meta name="color-scheme" content="light dark">` in app HTML.
  Follow the package's reduced-motion behaviour; JavaScript-started motion
  checks `matchMedia("(prefers-reduced-motion: reduce)")` too.
- If an app overrides font stacks, keep `"Geist Fallback"` and
  `"JetBrains Mono Fallback"` immediately after Geist and JetBrains Mono.
  A sticky page header over a table needs only `z-1`; the table isolates its
  internal stacking.
- Include relevant loading, empty and error states. Use the package parts
  available in the installed version and do not invent an unsupported `status`
  prop. Explain units and unfamiliar labels in the page.
- A wide table marks the columns that answer its question with `meta.compact`
  and puts `DataTableCompactColumnsToggle` in its toolbar: when its columns do
  not fit, on a phone or a laptop, the rest hide rightmost first instead of
  scrolling the answer out of view.

## Extending Siyahi

Build custom charts and widgets **in the consuming app first** — do not open Siyahi to add a new wrapper or custom canvas plugin for a single page:

1. **Use an existing card when it already fits** (`@siyahi/ui/agents/manifest.json` lists every supported card and prop, including dual axes, `periods`, `annotations`, `stacked="percent"`, `legendPosition="top"`, generic `negativeColor`/`negativeLabel`, and `TimeSeriesChart` `stacked-bars`).
2. **Extend inside the consuming app when it does not**:
   - **TradingView Lightweight Charts:** prefer staying close to native Lightweight Charts over writing custom wrappers. Pass `onChartReady` to `TimeSeriesChart` / `TimeSeriesChartCard` to add native series, price lines or plugins directly, use `createThemedChart` inside a `<Card>`, or use raw `lightweight-charts` directly inside a `<Card>` when native TradingView defaults are simpler (matching Siyahi's theme on Lightweight Charts is optional if adapting it takes real effort).
   - **Recharts / custom widgets:** wrap custom Recharts marks in `ChartFrame` (with `barFill`, `haloLine`, `linearAxis`, `ticksFor`, `seriesRow`) or build inside `<Card>` using `TONES`, `heat`, `useElementWidth`, `useFormat`, and `cn`.
3. **Rule of Three before touching Siyahi:** only promote a custom component or chart feature into Siyahi once two or three real app pages need the exact same thing — never speculatively in the catalogue. When promoting, follow `CONTRIBUTING.md` (shadcn first, then registry item, then composition, then our own component; leave shadcn core unedited), release, and update consumers.

## Verify

Read the installed `@siyahi/tools/README.md` for lint configuration and command
flags. Run the consuming project's checks, then `npx --no-install siyahi-shots` against its
built page. Open every generated image, including page segments, in light and
dark at laptop and phone widths. Screenshots prove layout, not interactions:
exercise changed controls and tooltips with `siyahi-shots --script`, which runs
your Playwright steps in every mode, prints what they return and lets them take
the interaction's picture, instead of a one-off Playwright script.

After changing fonts, loading state or content above the fold, run
`npx --no-install siyahi-cls` against the build or deployed page, not a development server.

To host or hand over one page, use a page project outside the host's repository.
Reuse an existing shared page project when available; do not install dependencies
for every one-off page. Before building a **new** page in a shared page project,
check `npm view @siyahi/ui dist-tags.next` against its installed version and pin
both `@siyahi/ui` and `@siyahi/tools` to that exact version when behind so new
pages do not ship stale theme or component fixes (keep an existing pin only when
editing an older page that must preserve its previous version). The installed
`@siyahi/tools/README.md` owns the standalone-page setup and lint configuration.
The page module default-exports its React component. Keep each page's local
sources in a folder of their own, with the project's package files above it.

Run the page project's lint checks, then build complete HTML with
`npx --no-install siyahi-page <page.tsx> --out <page.html>`, confirming the
printed `@siyahi/ui` and `@siyahi/tools` versions match the intended release
(the build stamps `<meta name="generator" …>` with both versions and fails if
they disagree). Use a stable,
gitignored build directory in the page project. Preserve a date prefix in the
output name when the host uses it for the page date. Check that exact HTML with
`npx --no-install siyahi-shots file:///absolute/path/page.html` and inspect
its screenshots before uploading it. The build frames the page with the
house gutter, so the page sets no padding and no `<main>` of its own.

A host such as dash uploads and serves the finished HTML; its packages do not
build the page or control its Siyahi version. To update an existing page,
update its page project's pins, rebuild, check and republish the HTML.

A Claude artifact is such a host: publish that same checked HTML with the
Artifact tool. The file carries its own scripts and fonts, so it meets the
artifact's rules as long as the page fetches nothing at run time. The host
wraps the file in its own skeleton, whose white background and system font
the build outranks; a page built with `@siyahi/tools` `0.1.9-next.43` or
earlier does not, and shows on white in the system font, so rebuild it with a
later version first. Add no reset of your own to the page. When the
user asked for Siyahi or house style, build the page this way even where the
Artifact tool offers a ready-made type such as Dashboard.
