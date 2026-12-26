import { BlocksIcon } from "lucide-react";
import { Code } from "../code";
import type { Page } from "../page";

// Read through a glob rather than an import, so the shell's source is not a module dependency of this page.
const shellSource = Object.values(
  import.meta.glob<string>("../shell.tsx", { eager: true, query: "?raw", import: "default" }),
)[0];

export const blocks: Page = {
  id: "blocks",
  title: "Blocks",
  icon: <BlocksIcon />,
  lead: "shadcn blocks with their sample data taken out, so an app passes its own.",
  layout: "index",
  families: [
    {
      id: "metric-strip",
      title: "MetricStrip",
      lead: "A row of figures, each with its label, change and recent run, and optionally a picker that scopes the page. From dashboardcn's KPI row.",
      imports: ["MetricStrip", "type MetricStripItem"],
      props: [
        {
          name: "items",
          type: "MetricStripItem[]",
          purpose:
            "{ label, value, change?, changeFormat?, rise?, note?, trend?, tone?, stale?, disabled? } per figure; change draws as a Delta and colours the trend.",
        },
        { name: "title", type: "ReactNode", default: "—", purpose: "Optional, for a strip heading a page." },
        { name: "description", type: "ReactNode", default: "—", purpose: "A muted line under the title." },
        {
          name: "action",
          type: "ReactNode",
          default: "—",
          purpose: "A period toggle, in the card's action row, as on the chart cards.",
        },
        {
          name: "variant",
          type: '"strip" | "blocks" | "lead"',
          default: '"strip"',
          purpose:
            "blocks sets two to four figures as the page's headline, each on a solid block; lead sets the first figure large as the number the page is about, with up to two supporting figures beside it. Neither draws a sparkline or a tone.",
        },
        {
          name: "footer",
          type: "ReactNode",
          default: "—",
          purpose: "Lines under the strip, such as what the figures cover.",
        },
        {
          name: "selected",
          type: "string",
          default: "—",
          purpose: "The label of the picked figure, which takes an outline.",
        },
        {
          name: "onSelect",
          type: "(label: string) => void",
          default: "—",
          purpose: "Makes each figure a button that says whether it is pressed; keep figure content non-interactive.",
        },
        {
          name: "items[].rise",
          type: '"good" | "bad"',
          default: '"good"',
          purpose:
            "bad says a rise is bad news, as for a cost or a debt: the change's icon and the sparkline's last step take red on a rise and green on a fall.",
        },
        {
          name: "items[].tone",
          type: '"negative" | "warning"',
          default: "—",
          purpose: "Marks the figure as the exception on the page: a faint wash of the colour and an outline of it.",
        },
        {
          name: "items[].stale",
          type: "ReactNode",
          default: "—",
          purpose: 'Since when the figure\'s data is old, such as "3 Nov": the figure greys and says so.',
        },
        {
          name: "items[].disabled",
          type: "boolean",
          default: "false",
          purpose:
            "In a picker, a figure that cannot be picked, such as a channel with no orders: faded, its button disabled.",
        },
      ],
      rules: [
        "No box and no rules: space parts the figures, and each figure's text lines up with its neighbours' and the title's.",
        "The columns follow the count, so no figure sits alone under a full row, up to eight of them: five run 3 + 2, seven 4 + 3, and eight fit one row on a wide strip.",
        "A figure is at most 40rem wide, a note's reading measure: on a very wide block the figures keep together at its start, and a lead's supporting figures keep beside it, rather than spread across the screen.",
        "A sparkline sits under its figure at the figure's width; a run of gains or losses takes var(--positive) or var(--negative) from the change's sign.",
        "Set tone on the one or two figures that need a look. The page decides: a falling figure is not an exception when it is a cost.",
        'Set rise: "bad" on a figure whose rise is bad news (a cost, a debt, a fear gauge), so its change and run are coloured by what they mean, not by their sign.',
        "variant=\"blocks\" is the page's headline, one per page, at its top: the figures sit in touching blocks, the first, the one that matters most, on solid orange in the block's own ink and the rest open inside a hairline, each value large and sized by its block's width so a ten-character change and its icon fit two blocks on a phone. It draws no sparkline and no tone; mark an exception in a strip below it.",
        "variant=\"lead\" is for a page about one number, a portfolio's worth or a share's price: the first figure large, in the text colour on the open page, its change and one muted line under it, and up to two supporting figures beside it. It sizes the figure to the strip's width, so sixteen characters fit a phone; pass a longer figure in its compact form. One headline per page: lead or blocks, not both.",
      ],
      examples: [
        {
          name: "metric-strip",
          caption:
            "Six figures for October with their changes, sparklines and a period toggle; the cash flow is marked negative.",
        },
        {
          name: "metric-strip-trend",
          caption: "Three headline figures with the run behind each; the cash flow is marked negative.",
        },
        {
          name: "metric-strip-headline",
          caption: "Three headline figures in blocks, the first on orange, for the top of a page.",
        },
        {
          name: "metric-strip-lead",
          caption: "A share's price as the number its page is about, with the day's move and when it was read.",
        },
        {
          name: "metric-strip-lead-supporting",
          caption: "A portfolio's worth as the lead figure, with its gain and the cash to invest beside it.",
        },
        {
          name: "metric-strip-pair",
          caption:
            "Two figures, the index's move and how many of its members rose: on a wide screen they keep together rather than sit a block apart.",
        },
        {
          name: "metric-strip-rise-bad",
          caption:
            "Costs and a loan, where a rise is bad news: a rising cost and its run take red, a falling loan green.",
        },
        {
          name: "metric-strip-select",
          caption: "Figures as a picker of sales channels; an empty channel is disabled.",
        },
      ],
    },
    {
      id: "app-shell",
      title: "AppShell",
      lead: "The frame of an app: its sidebar, one bar with the page's name, and the page's column. This catalogue sits in one.",
      imports: ["AppShell", "PageFacts", "PageIntro", "type AppShellProps"],
      props: [
        {
          name: "brand",
          type: "{ name, detail?, mark, href }",
          purpose: "The app at the top of the sidebar. Its square mark stands alone when the sidebar collapses.",
        },
        {
          name: "navGroups",
          type: "{ label, items }[]",
          purpose: "The sidebar's titled sections, as AppSidebar takes them.",
        },
        { name: "title", type: "string", purpose: "The page's name in the bar, and its h1." },
        {
          name: "titleAs",
          type: '"h1" | "span"',
          default: '"h1"',
          purpose: "span where the page opens on a PageHeader of its own, as the pages here do.",
        },
        {
          name: "trail",
          type: "{ title, href? }[]",
          default: "[]",
          purpose: "The steps above the page. A narrow bar leaves them out.",
        },
        {
          name: "actions",
          type: "ReactNode",
          default: "none",
          purpose: "The bar's controls, in one row on a phone too.",
        },
      ],
      rules: [
        "Say how fresh the page is with PageFacts: it sits in the bar where there is room, else where the page puts it.",
        "Open the page with PageIntro: one line, and How to read this page for its terms.",
        'A page\'s own control strip is a FloatingBar with placement="bar": it becomes part of the bar and stays put with it.',
        "The code below is this catalogue's shell.",
      ],
      body: <Code>{shellSource ?? ""}</Code>,
    },
    {
      id: "sidebar",
      title: "AppSidebar",
      lead: "shadcn's sidebar-07 block, which AppShell draws; this catalogue's own navigation is the live example.",
      imports: [
        "AppSidebar",
        "SidebarProvider",
        "SidebarInset",
        "SidebarToggle",
        "defaultSidebarOpen",
        "type AppSidebarNavGroup",
      ],
      props: [
        {
          name: "navMain",
          type: "{ title, url, icon, isActive?, linkProps?, items? }[]",
          purpose: "A single group of views; an item with items is a collapsible group of sub-links.",
        },
        { name: "navLabel", type: "string", default: '"Navigation"', purpose: "The single group's label." },
        {
          name: "navGroups",
          type: "{ label, items }[]",
          default: "—",
          purpose:
            "Multiple titled navigation sections, rendered in order instead of navMain. Collapsed to icons, a hairline parts the groups.",
        },
        {
          name: "header",
          type: "ReactNode",
          default: "team switcher",
          purpose: "Shown at the top instead of the team switcher.",
        },
        { name: "collapsible", type: '"icon" | "offcanvas" | "none"', default: '"icon"', purpose: "How it collapses." },
      ],
      rules: [
        "It collapses to icons with SidebarToggle, whose icon and name say what a press does, and becomes a drawer under 768px.",
        "With defaultSidebarOpen it starts as icons in a window under 1024px, until the reader chooses.",
        "Collapsed, a press on a group's icon opens the sidebar on that group.",
        "Give the header a square mark: collapsed, the strip has room for that and no words.",
        "AppShell sets all of this up; take AppSidebar alone only for a frame of another shape.",
      ],
      body: null,
    },
    {
      id: "sidebar-links",
      title: "Flat sidebar links",
      lead: "An AppSidebar item without sub-items is a plain link, for an app of flat views.",
      imports: ["AppSidebar", "SidebarProvider"],
      props: [
        {
          name: "title, url, icon",
          type: "string, string, ReactNode",
          purpose: "All a flat view passes, with isActive.",
        },
        {
          name: "isActive",
          type: "boolean",
          default: "false",
          purpose: 'Marks the open view, with aria-current="page".',
        },
        {
          name: "linkProps",
          type: 'Omit<ComponentProps<"a">, "href">',
          default: "—",
          purpose: "Go onto the link's anchor, for a new tab or hover handlers that prefetch the view's data.",
        },
      ],
      rules: [
        "Collapsed to icons, each link is named in a tooltip.",
        "On a phone, following any link closes the drawer.",
      ],
      examples: [
        { name: "app-sidebar", caption: 'Flat views drawn in place with collapsible="none".' },
        {
          name: "app-sidebar-groups",
          caption: "Multiple titled sections via navGroups, mixing flat views and an expandable group.",
        },
      ],
    },
  ],
};
