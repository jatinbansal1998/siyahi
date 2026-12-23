import { LayoutTemplateIcon } from "lucide-react";
import type { Page } from "../page";

export const layout: Page = {
  id: "layout",
  title: "Page layout",
  icon: <LayoutTemplateIcon />,
  lead: "The parts of a long page that are not data: its sections, headings, facts and code in prose. Siyahi's own, each a few lines.",
  layout: "stack",
  families: [
    {
      id: "page-header",
      title: "Masthead",
      lead: "PageHeader is the page's masthead: a small mark and eyebrow, the title, one muted line saying what the page is, the actions at the right, and a hairline under it.",
      imports: ["PageHeader"],
      props: [
        { name: "title", type: "ReactNode", purpose: "The page's h1." },
        {
          name: "eyebrow",
          type: "ReactNode",
          default: "—",
          purpose: "A short line above the title in the mono face and the link colour, such as the app's name.",
        },
        { name: "lead", type: "ReactNode", default: "—", purpose: "What the page is, in a sentence, muted." },
        {
          name: "detail",
          type: "ReactNode",
          default: "—",
          purpose: "Scope or sources, run on after the lead in the same muted line.",
        },
        {
          name: "actions",
          type: "ReactNode",
          default: "—",
          purpose: "The one or two places a reader goes next, at the right: a primary Button and an outline one.",
        },
        {
          name: "mark",
          type: "ReactNode",
          default: "—",
          purpose: "A small mark before the eyebrow, such as a logo SVG that paints with currentColor.",
        },
      ],
      rules: [
        "One per page, above everything else; the parts below it are PageSections or a PanelGrid.",
        "Compact on purpose: an app page opens on its figures, so the masthead takes one line of muted text, not a hero card.",
        "At most one primary action.",
      ],
      examples: [
        {
          name: "page-header",
          caption: "The catalogue's own front page: its ink drop and eyebrow, title, lead, detail and two actions.",
        },
      ],
    },
    {
      id: "callout",
      title: "Callouts and quotes",
      lead: "Callout sets a point apart from the prose, tinted whole in its tone; Quote sets a quotation on a muted panel.",
      imports: ["Callout", "Quote", "StatusAlert"],
      props: [
        {
          name: "Callout tone",
          type: '"neutral" | "accent" | "warning" | "positive" | "negative"',
          default: '"neutral"',
          purpose:
            "neutral for an aside, accent for a key point, warning for a caution, positive or negative for a gain or a loss.",
        },
        {
          name: "Callout icon",
          type: "ReactNode",
          default: "—",
          purpose: "A lucide icon, drawn in the tone's colour.",
        },
        { name: "Callout title", type: "ReactNode", default: "—", purpose: "A bold first line." },
        {
          name: "Quote source",
          type: "ReactNode",
          default: "—",
          purpose: "Who said it, or where it is from, under the quote.",
        },
      ],
      rules: [
        "Never mark a notice, card, row or quote with one coloured edge (a side stripe): tint the whole box, as these do.",
        "A notice that interrupts is a StatusAlert; a Callout is content the reader reads in order.",
        "One accent Callout per section at most; warning only for a real caution.",
      ],
      examples: [{ name: "callout", caption: "Every tone, a quotation with its source, and a warning StatusAlert." }],
    },
    {
      id: "page-section",
      title: "Sections and facts",
      lead: "PageSection is one part of a long page; DataList holds its facts and InlineCode its identifiers.",
      imports: ["PageSection", "PageSubheading", "DataList", "DataListItem", "InlineCode"],
      props: [
        { name: "PageSection title", type: "ReactNode", purpose: "The section's h2." },
        {
          name: "PageSection id",
          type: "string",
          default: "—",
          purpose: "Anchor for a table of contents; it scrolls in with room above.",
        },
        {
          name: "PageSection eyebrow",
          type: "ReactNode",
          default: "—",
          purpose: "A small muted line above the title, such as Part 2.",
        },
        {
          name: "PageSection lead",
          type: "ReactNode",
          default: "—",
          purpose: "Muted prose under the title: a sentence, or several paragraphs as elements.",
        },
        {
          name: "PageSection action",
          type: "ReactNode",
          default: "—",
          purpose: "A control for the whole section, on the right beside the heading.",
        },
        { name: "DataListItem label", type: "ReactNode", purpose: "A short muted label; it may carry a badge." },
      ],
      rules: [
        "A PageSection draws a rule above, then its eyebrow, title, lead and action, then its content.",
        "PageSubheading is the h3 inside a PageSection.",
        "DataList holds label and value pairs, such as a record's fields in a card. From 28rem wide each label stands beside its value; in a narrower block it stands over it. A value is a figure or a label, set in mono as a table cell is; write one that reads as a sentence as a <p>, which takes Geist.",
        "InlineCode marks a command, file or identifier in prose.",
      ],
      examples: [
        {
          name: "page-section",
          caption: "A section with an eyebrow, lead and action, a subheading, a fact list and inline code.",
        },
      ],
    },
    {
      id: "floating-bar",
      title: "Floating bar",
      lead: "FloatingBar keeps a page's shared scope or timeframe selector in reach as the reader scrolls, then settles at the end of the page without covering the last block.",
      imports: ["FloatingBar", "FloatingBarRow", "ToggleGroup", "ToggleGroupItem"],
      props: [
        {
          name: "aria-label",
          type: "string",
          purpose: 'Names the toolbar for assistive technology, such as "Dashboard timeframe".',
        },
        {
          name: "label",
          type: "ReactNode",
          default: "—",
          purpose:
            'Optional scope or index label shown before the controls, such as "Nifty 50", set in small mono capitals.',
        },
        {
          name: "aria-controls",
          type: "string",
          default: "—",
          purpose: "Optional id of the page region the toolbar updates.",
        },
        {
          name: "children",
          type: "ReactNode",
          purpose:
            "Controls inside the bar: a ToggleGroup, or a Select and ToggleGroup parted by a vertical Separator. Or two or more FloatingBarRow, each with its own label and controls, which stick together as one bar.",
        },
        {
          name: "placement",
          type: '"foot" | "top" | "bar"',
          default: '"foot"',
          purpose:
            '"top" docks the bar as a strip across the head of its container, under the page\'s tabs, where it covers no block. "bar" makes it part of an AppShell\'s bar; outside an AppShell it is "top".',
        },
        {
          name: "className",
          type: "string",
          default: "—",
          purpose: "Layout only, such as bottom-6 or fixed inset-x-4 bottom-4.",
        },
      ],
      rules: [
        "A control shows what it changes: the black fill is for what changes the whole page, here and in a row of view chips, and a toggle in a card's action row is quiet (plain words, the chosen one heavier over a 2px rule), since it changes that block alone.",
        'With placement="top", place it first in the page or scroll container: it sticks to the container\'s head and covers no block. Choose it where charts carry labels or legends at their feet, which a bar at the foot would cover.',
        'In an AppShell, a strip for the whole page takes placement="bar", never "top" with top-12: Safari on an iPhone moves two sticky boxes apart as the page scrolls, so the strip shakes against the bar.',
        "A page with two kinds of page-wide control gives each a FloatingBarRow with its label (Horizon, View): the rows stick together, and each scrolls sideways on its own where it does not fit, never up and down. Keep it to two rows, three at most: on a phone each row takes 44px of the screen for good.",
        "Place FloatingBar at the end of the page or scroll container: sticky bottom positioning keeps it 16px above the viewport's foot while scrolling, centred in the content column, and lets it rest below the last block at the bottom.",
        "Use a ToggleGroup with its default variant (no outline) and spacing={0} inside the bar, so the bar's own 1px hairline frames the group without double borders.",
        "On narrow screens or touch devices the inner strip scrolls sideways with a scroll-driven edge fade and no visible scrollbar; siyahi-shots checks text inside the bar without flagging page text scrolling behind it.",
      ],
      examples: [
        {
          name: "floating-bar",
          caption: "A scrollable dashboard pane with a Nifty 50 label and a 1D–3Y timeframe selector in FloatingBar.",
        },
        {
          name: "floating-bar-top",
          caption:
            "placement=\"top\" docks the page's horizon as a strip that covers no chart; the toggle in a card's action row is quiet, since it changes that block alone.",
        },
        {
          name: "floating-bar-rows",
          caption:
            "Two rows docked at the head, each with its label: a horizon, and a view with a button beside it. Both stay as the page scrolls, and each scrolls sideways on its own on a phone.",
        },
        {
          name: "floating-bar-app",
          caption:
            "placement=\"bar\" puts a page's horizon in the app's own bar: here, in the bar at the top of this catalogue page.",
        },
        {
          name: "floating-bar-scope",
          caption:
            "An index Select and timeframe ToggleGroup composed inside FloatingBar, parted by a vertical Separator.",
        },
      ],
    },
  ],
};
