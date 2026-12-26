import { ArrowRightIcon, HouseIcon } from "lucide-react";
import { Button, InlineCode, PageHeader } from "@siyahi/ui";
import { Code } from "../code";
import type { Page } from "../page";

// Drawn inline so examples/page-header.tsx stays purely lazy-loaded via import.meta.glob.
function OverviewHeader() {
  return (
    <PageHeader
      eyebrow="@siyahi/ui"
      title="Siyahi"
      lead="Ink for numbers. A design system for pages people read figures from: dashboards, ledgers, reports."
      detail="Stock shadcn/ui on Base UI and Tailwind v4, with a theme for figures, charts and tables that fit a phone, Indian-aware formatters and a lint. Siyahi is Hindi for ink."
      actions={
        <>
          <Button nativeButton={false} render={<a href="#/data" />}>
            Browse the data components
            <ArrowRightIcon />
          </Button>
          <Button variant="outline" nativeButton={false} render={<a href="#/overview/install" />}>
            Install
          </Button>
        </>
      }
      mark={
        <svg viewBox="0 0 16 16">
          <path
            fill="currentColor"
            fillRule="evenodd"
            d="M8 .5C8 .5 2.5 6.3 2.5 10a5.5 5.5 0 0 0 11 0C13.5 6.3 8 .5 8 .5ZM4.75 10A3.25 3.25 0 0 0 8 13.25v-1.5A1.75 1.75 0 0 1 6.25 10Z"
          />
        </svg>
      }
    />
  );
}

const RULES = [
  "A panel holds data, prose sits on the page. Data blocks sit open on the page, with no box, no fill and no rule, parted by space. Corners are square (--radius is 0); the rest of each component is stock shadcn. One level of panel.",
  "A page opens on its masthead, PageHeader: eyebrow, title, one muted line, actions at the right, a hairline under it.",
  "Figures are a MetricStrip: label in small mono capitals, value, change and note, a sparkline under each, no box. Three headline figures or eight small ones, it is the same component. The page marks the figure or table row that needs a look with a tone; colour marks exceptions only.",
  "Charts are AreaChartCard, BarChartCard or LineChartCard: chart tokens only; the card draws a solid hairline grid and the tooltip, names lines at their ends (a legend below on a phone or for bars), draws bars as tints inside full-colour edges; a range or mode toggle goes in action, sitting below the heading. Height follows the width unless the page fixes it. Ranked categories are BarList.",
  "Tables are the registry data table, inside a Card: compact rows, number columns right-aligned, a total row in the footer.",
  "Views switch with Tabs; secondary actions are outline buttons with an icon.",
  "Terminal amber is placed, not spread: links, the eyebrow, and the selected sidebar item. Three meaning colours, positive, negative and a yellow warning, carry gains, losses and caution. Buttons, badges and toggles stay black and white.",
  "Notices are StatusAlert in a tone: information, a warning, an error or a success, the whole card washed in its colour; states are StatusBadge. Never a single coloured edge on any box.",
  "Sizes from the base-nova style, tables denser: open panels parted by space, table rows sized to their content. San Francisco on Apple devices and Geist elsewhere for the page and prose, with tabular figures; JetBrains Mono, drawn narrow, for code, small capital labels over data and price-chart axes.",
  "Indian grouping, compact rupees, IST with zone, signs beside colour, scheme follows the device, reduced motion honoured.",
  "On a phone: one tile per row, cards edge to edge with a 16px gutter, tables hide columns that do not fit, never their meta.compact ones, behind an All columns toggle, sidebar becomes a drawer.",
  "Words explain themselves: a title states the finding (or names the topic when the reader's choice changes the finding), a description says what the figures are and where they came from, a label is a short noun written in full, and an empty or failed block says what happened and what to do.",
];

const START: [href: string, title: string, use: string][] = [
  ["#/foundations", "Foundations", "Colours, type, spacing and how blocks sit: the tokens every page names."],
  ["#/components", "Components", "Buttons, badges, cards, tabs and the other shadcn parts, as shipped."],
  ["#/inputs", "Inputs and overlays", "Forms, menus, dialogs and sheets."],
  ["#/layout", "Page layout", "Sections, headings, facts and code in a long page."],
  ["#/data", "Data", "Charts, tables, figures and heat maps for numbers."],
  ["#/blocks", "Blocks", "Whole compositions to start a dashboard from."],
  ["#/pages", "Pages", "Whole app pages to read as a design: the market after the close, a portfolio and one share."],
];

const INSTALL = `npm install @siyahi/ui@next tailwindcss @tailwindcss/vite
npm install --save-dev @siyahi/tools@next

// vite.config.ts
import tailwindcss from "@tailwindcss/vite";
import { preloadFonts } from "@siyahi/tools/vite";
export default defineConfig({ plugins: [react(), tailwindcss(), preloadFonts()] });

/* src/index.css */
@import "@siyahi/ui/styles.css";

// src/main.tsx
import "./index.css";
import { SiyahiProvider } from "@siyahi/ui";
createRoot(root).render(<SiyahiProvider><App /></SiyahiProvider>);`;

const LOCALE = `<SiyahiProvider locale={{ numberLocale: "en-US", currency: "USD", timeZone: "America/New_York" }}>
  <App />
</SiyahiProvider>`;

const LINT = `npm install --save-dev @siyahi/tools@next oxlint

// .oxlintrc.json
{
  "jsPlugins": ["@siyahi/tools/lint"],
  "settings": { "shadcn": { "ui": "@siyahi/ui", "themeImports": ["^@siyahi/ui/"] } },
  "rules": {
    "siyahi/no-color-literal": "error",
    "siyahi/no-scheme-variant": "error",
    "siyahi/no-numeric-font-size": "error",
    "siyahi/no-chart-theme-map": "error",
    "siyahi/no-accent-border": "error",
    "siyahi/no-restyle": "error",
    "siyahi/no-raw-colors": "error",
    "siyahi/no-arbitrary-values": "error"
  }
}`;

const SCHEME = `// An app's own toggle: "light" or "dark" overrides the device; removing it follows the device again.
document.documentElement.dataset.theme = "dark";`;

export const overview: Page = {
  id: "overview",
  title: "Siyahi",
  icon: <HouseIcon />,
  lead: "Siyahi (Hindi for ink) is stock shadcn/ui on Base UI and Tailwind v4, shipped as @siyahi/ui with a theme for figures, a few compositions, locale-aware formatters, a lint and this catalogue.",
  header: <OverviewHeader />,
  // Overview is the front page: a live dashboard and the setup, read top to bottom.
  layout: "stack",
  families: [
    {
      id: "at-a-glance",
      title: "At a glance",
      lead: "An app page built from the package, on the default open surface: masthead, headline figures, a chart and a table with its total, all live.",
      examples: [
        {
          name: "overview-dashboard",
          caption: "Every figure here is drawn by the package; open the source to copy it.",
        },
      ],
    },
    {
      id: "start",
      title: "Start here",
      lead: "Where a developer goes for a task, before the setup details.",
      body: (
        <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {START.map(([href, title, use]) => (
            <li key={href} className="flex flex-col">
              <a href={href} className="font-medium text-link">
                {title}
              </a>
              <span className="text-sm text-muted-foreground">{use}</span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: "install",
      title: "Install",
      lead: "Pre-1.0 releases are published under the next tag. The app needs React 19 and Tailwind v4 with the Tailwind Vite plugin: the stylesheet is Tailwind source, so without the plugin every component is unstyled. A Next.js app uses @tailwindcss/postcss instead.",
      body: (
        <>
          <Code>{INSTALL}</Code>
          <p className="max-w-prose">
            Everything comes from one import path, <InlineCode>@siyahi/ui</InlineCode>, including the chart cards. Add
            lucide-react only if your own code imports icons.
          </p>
          <p className="max-w-prose">
            <InlineCode>preloadFonts()</InlineCode> has the built page fetch Geist with its scripts rather than after
            the first paint. Until Geist arrives the theme draws Arial scaled to Geist&apos;s metrics, so nothing moves
            when it swaps in.
          </p>
        </>
      ),
    },
    {
      id: "locale",
      title: "Locale",
      lead: "Numbers, money and times default to en-IN, INR and Asia/Kolkata: 1,53,110, ₹2.4L, 14:30 IST. In an Indian-region locale moneyCompact prints amounts under one lakh in full (₹99,999), never as K. Pass another locale to the provider to change every formatter and component under it. Signed figures go through Delta, which adds the arrow; the formatters print only a minus sign.",
      body: <Code>{LOCALE}</Code>,
    },
    {
      id: "lint",
      title: "Lint",
      lead: "@siyahi/tools ships an oxlint plugin. Its rules run only in files that import @siyahi/ui, so older pages are left alone. They reject colour literals, Tailwind palette colours, arbitrary values, dark: and light: variants, numeric font sizes, per-scheme chart theme maps, accent border stripes and component restyling.",
      body: <Code>{LINT}</Code>,
    },
    {
      id: "dark-mode",
      title: "Dark mode",
      lead: 'The scheme follows the device through prefers-color-scheme unless the html element carries data-theme="light" or "dark". An app\'s own toggle sets that attribute, and so may a host that frames the page, such as a Claude artifact. Tokens, native controls and charts all follow it.',
      body: <Code>{SCHEME}</Code>,
    },
    {
      id: "rules",
      title: "The twelve rules",
      lead: "What every Siyahi page keeps.",
      body: (
        <ol className="flex max-w-prose list-decimal flex-col gap-2 pl-5">
          {RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ol>
      ),
    },
  ],
};
