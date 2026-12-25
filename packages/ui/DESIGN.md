# Siyahi design guidelines

These rules bind every page built on `@siyahi/ui`: The Book, Dash and any other
app. Agents must follow them when designing or changing UI; a reviewer treats a
breach as a defect. The catalogue (https://siyahi.jatinbansal.com) shows each
component; this file says how to use them.

## Colour

Colour is placed, not spread. A page is neutral greys plus colour that carries
a meaning:

- **Terminal amber** is the accent: links, the page's eyebrow,
  the selected sidebar item and an `accent` `Callout`. Buttons,
  badges, toggles and focus stay monochrome. Charts keep their own five-hue
  palette, indigo first.
- **Green and red** mean good news and bad. A signed figure is `Delta`: the figure in the text colour with its
  `+` or `−`, and only a small trend icon in green or red. In a table, where a run of icons repeats what the signs
  say, the same `Delta` is its figure alone: bad news in red, everything else plain, so the losses stand out of the
  column. In plain text (labels, tooltips) write the sign with
  `signed(value, money)`; never
  colour a run of figures green and red. A rise is green unless the page says otherwise: for a cost, a debt or a
  fear gauge such as India VIX, `rise="bad"` on `Delta` (`rise: "bad"` on a `MetricStrip` item, which also
  colours its sparkline; `rise="bad"` on `ChangeBar`, `ChangeGrid` and `Treemap` with its legend, which tint by it)
  shows a rise in red and a fall in green. The sign and the arrow still follow the number.
  **Yellow** means caution, kept apart from the amber accent. None of them decorates.
- **Emphasis tints the whole surface.** A notice is `StatusAlert` in its tone (an
  error reads like a warning, only red); a state is `StatusBadge`; a point set
  apart is `Callout` (`neutral`, `accent`, `warning`, `positive`,
  `negative`); a quotation is `Quote`. Each takes a faint wash of its colour
  inside a 1px border of the same colour all round. Large marks follow the same
  rule: every bar is a tint inside a 1px full-colour edge, not a solid slab.
  A bar is read by its edge, which reaches 3:1 against the card; the tint is a
  fill carried by that edge: most of its colour (`--bar-tint`, 70%), so a
  chart reads as filled rather than washed out, a thin stacked segment, mostly
  edge, still shows its colour against the next, and a pale slot's bar does
  not read as the card. Other filled marks are lighter, as they cover more of
  the plot: half for a stack's bands, 45% for a price chart's area and a
  sized scatter dot, 40% under a drawdown.
- **Never a stripe down one side.** Do not mark a notice, card, row or quote
  with a left (or any single-side) coloured border; tint the box or add an
  icon. 1px neutral dividers between columns are separators, not accents, and
  are fine.
- **Edges that matter reach 3:1; the rest are hairlines.** A field's edge (input,
  textarea, select, input group, the command search) is `--input`, at 3:1 on the
  canvas and the card; dividers, card rings and the outlines of
  buttons, toggles and code blocks are the `--border` hairline (the text colour
  at 18% in light, white at 20% in dark), firm enough to carry the page's
  structure. Focus is drawn inside the control, so no neighbour or clipping box
  covers it: a 2px ring in the text colour (`--ring`) on its edge with a 2px
  ring of the page colour inside, which reads on a black, white or hovered
  fill alike. A field shows it as its own edge, 2px in the text colour; a chart
  mark as a dashed stroke, apart from a picked mark's solid one. A destructive
  control and an invalid field focus in the destructive red. Menu items show
  focus as their highlight. A selected toggle or pill tab fills with the
  foreground, as stock's faint grey cannot be told from the rest; a toggle in
  a card's header is quiet instead (Surfaces, below). A chart bar that a selection
  dims keeps its full-colour outline and fades only inside.
- **Destructive is not loss.** `--destructive` (delete, an invalid field) is a
  deeper red than `--negative` (a loss figure), so its label reads on its own
  tint; never use one for the other.
- Categories (a team, a region, a product line) stay neutral: outline badges,
  never a hue each. Ordered buckets (largest 5, next 5, rest) use steps of one
  colour, not separate hues.
- **Colour marks exceptions.** The one figure or table row that needs a look
  is marked by the page: `tone: "negative"` or `"warning"` on a `MetricStrip`
  item, `data-tone="negative"` or `"warning"` on a `TableRow`,
  and `getRowTone` on a `DataTableBody`, returning the tone for the row. It
  takes a faint wash of the colour over the card (7% in light, 12% in dark),
  and a figure an outline of it, reaching 8px past the figure so its text
  stays in line with its neighbours'. The page decides, never the sign: a falling cost is good news.
  Mark one or two; a page where every row is washed marks nothing.

## Surfaces

A data block sits open on the page: a `Card` has no fill, no ring and no
padding, so its content sits level with the page's text. Space, not a box or a
rule, parts the blocks: 24px across and 32px down in a `PanelGrid`, and 24px
between `MetricStrip` figures. Inside a card, `CardHeader` opens with a 1px
`--border` hairline across its top (`12px` above the title, never under the
text where a rule can read as a link) and sets `CardTitle` at 17px semibold
with tight tracking in the foreground colour, 16px above the content, so each
block's heading stands apart on the open page. A block's title and description
always span the full card width so prose never competes with controls at any
screen or panel size; interactive controls in `CardAction` (range and scale
toggles, filters, buttons) sit in their own toolbar row directly below the
description, left-aligned, and only a lone `Badge` stays top-right beside the
title. On touchscreens (`pointer: coarse`), standalone buttons and fields take
a 44px target while compact `size="sm"` toggles stay 36px tall visually with an
invisible 44px vertical tap area, keeping a chart's toolbar compact on a phone.
**A control shows what it changes.** Three kinds, each with its own look, so a
reader never has to guess a button's reach. Tabs under the title change the
page's content. What changes every block on the page (a horizon, an index, a
row of view chips) fills black when chosen and sits in a `FloatingBar`: at the
viewport's foot, or docked under the tabs with `placement="top"` where charts
carry labels or legends at their feet, which a bar at the foot would cover; in
an `AppShell` that strip takes `placement="bar"` and joins the app's bar.
Two kinds of page-wide control take a `FloatingBarRow` each, with its own label
("Horizon", "View"): the rows stick together as one bar, and each scrolls
sideways on its own where it does not fit, never up and down. Two rows, three
at most: on a phone each takes 44px of the screen for good. A
toggle in a card's `CardAction` changes that block alone, so the theme draws
it quiet: plain words 12px apart, the chosen one in the text colour, heavier,
over a 2px rule, and two choices in one row (a range, then a scale) 24px
apart. A screen of charts then holds one black control, not one a chart.
A lighter box on the canvas cuts off abruptly
and spends room on its own padding, so data sits on the page. `--card` is the
page colour, so what a block's marks mix into is what lies under them. The
page colour is fixed: never tint the canvas.

## Density

A page is read on a phone, a laptop and a large monitor, and each gets more of
the page, not bigger type.

- **Lay out by the room, not the device.** `PanelGrid` and the tile rows step
  their columns by their own width (container queries), so a block inside a
  sidebar layout or a one-file page steps the same way. Below 42rem blocks
  stack; from 42rem they sit two or three across.
- **A large monitor shows more blocks, not wider ones.** From a 140rem grid a
  `PanelGrid` of 2 takes a third block across, and from 180rem a grid of 2 or
  3 a fourth, when it holds that many. Text stays at its size. A
  `MetricStrip` figure stops at 40rem, a note's reading measure, so on a
  very wide block the figures keep together, and a lead's supporting
  figures stay beside it, rather than spread across the screen.
- **A chart's height follows its width** unless the page fixes one: 45% of
  its width, from 240px on a phone to 420px, so a chart on a wide screen
  stays a chart and one on a phone keeps room for its marks. Fix a height
  only where the block must line up with a neighbour. A page that leads
  with one chart, such as an instrument's price, raises that chart's floor
  to 360px (`minHeight: 360` on its first pane), so on a phone it is the
  page's main block rather than a strip; from 800px wide it follows its
  width as any chart. One chart per page, never the blocks under it.
- **The first screen holds a figure and the start of a chart.** On a laptop
  (1366 by 850) a page's first figure sits in the top third and its first
  chart begins above the fold. Whatever stands before them earns its room:
  put "updated" and "data to" lines in
  `PageFacts`, and write a takeaway as one plain line under the title, not
  a boxed `Callout`. A `MetricStrip` of four keeps one row down to a 42rem
  block, so a page column beside a sidebar still shows them level.
- **One line of controls, not a block of them.** A row of tabs or toggles that
  does not fit scrolls sideways and fades at the edge; never give it
  `flex-wrap`, nor a scrolling wrapper of your own.
- **Gaps are set, not invented.** Stack a page's blocks 24px apart (`gap-6`). A
  `PageSection` takes 40px over its rule and 24px under it, so a new part of the
  page reads as one; add no padding or gap of your own around a block. The first
  block of a section stands under the section's own rule and draws none, so give
  a section a title only when it holds more than one block or the block has none. The room goes inside the blocks (a table's rows,
  a grid's gaps, a card's title), where the eye reads; more space around the
  rules only floats a block between two lines.

## Shape

- **The look is shadcn's, set by tokens.** Siyahi sets colours, fonts,
  `--radius` and shadows; stock components keep the shape and states shadcn
  gives them. Beyond the house type (Type, below), the theme restyles a
  stock component only to fix a measured problem (contrast, clipping, touch
  targets, density), never for taste.
- **Square corners**: `--radius` is 0, so every corner a component takes from
  the theme is square. A part shadcn rounds fully (a dot, a pill, a switch)
  stays round. Never add a `rounded-*` class to a box.
- **Floating surfaces lie flat.** Depth comes from three things: a solid
  surface, a 1px `--border` hairline round it and, under a dialog or a sheet,
  a dimmed page. Nothing casts a drop shadow (every shadow size is
  transparent) and nothing is see-through or blurred: glass over figures can take
  a label under 4.5:1 where a chart's mark passes beneath it, and a shadow
  all but vanishes in dark. Never add `backdrop-blur`, a `shadow-*` or a
  see-through fill to a bar, a menu or a header.
  - A bar, a menu, a popover or a chart's tooltip covers what it needs and
    leaves the page at full strength, since the reader is still on the page.
  - A dialog, a sheet or a drawer stops the page, so the page dims behind it by
    `--scrim`, 40% black in light and dark, and stays sharp: the row or the
    figure the dialog is about can still be read.
  - A page-wide control bar (`FloatingBar`) sits on the `--popover` surface,
    sticks near the foot of the viewport as the reader scrolls, and settles at
    the end of the page without covering the last block.
- Badges stay boxed (an outline), the primary button and the pressed toggle
  black (white in dark).

## Type

The page is set in the Apple system face, San Francisco, on an Apple device,
and in Geist everywhere else: titles, figures, controls, tables and
sentences alike. San Francisco is already on the device, so it costs no
download, and Geist is drawn to sit close to it. Figures take tabular digits,
so they line up in columns. Tables set it at 14px, the page's own size.
Labels over data (a `MetricStrip` figure's label, a table's column heads, a
sidebar group's label, a group's label in a menu) are small capitals, muted,
in JetBrains Mono, as are the masthead's
eyebrow, a chart's notes, a price chart's axes and code: the mono marks what
labels the data, not the data itself. Other chart axes take the page face,
which is the face their ticks are measured in. The theme sets every face, so a page writes no
font classes. Never set a figure or a title in small capitals.

## App frame

Every page of an app sits in `AppShell`: the sidebar, one 48px bar and the
page's column. No app draws a bar, a gutter or a sidebar of its own.

- **The bar names the page**, once: its title is the h1, with the steps above it
  before it where there is room. The page does not repeat it.
- **Facts go in `PageFacts`**: when the figures were read and what they cover.
  They sit in the bar where it has room and open the page on a phone. Never a
  badge for a fact.
- **The page opens on `PageIntro`**: one line saying what it is, and "How to read
  this page" for its terms. Then its figure.
- **What stays at the top is one box.** A strip of page-wide controls is a
  `FloatingBar`, and a long page's index a `PageToc`, each with
  `placement="bar"`, drawn inside the bar. Never stick a
  second box under it: Safari on an iPhone moves the two apart as the page
  scrolls, so the strip shakes and the page shows between them.
- **The bar's controls fit a phone in one row.** What a control reports (a
  refresh that failed) goes on the page.

## Sizes

Six steps carry a page, each plainly larger than the one below: 14px text and
tables, 17px a block's title, 22px a section's, 24px a figure in a strip (20px on
a phone), 40px the figure a page is about, with 12px for notes and 11px capitals
for labels. Never set a size between two of them.

- **The whole leads its parts.** The largest figure on a page is the one the page
  is about, never a part of a larger one above it.
- **Say a figure once.** A note under a figure adds something, such as what it
  covers; it does not write the figure again in another form.
- **Black means chosen.** Only a selected control is filled black. A state or a
  side in the data is an outline or plain words, and never a solid green or red
  slab: large marks take the same tint inside a full-colour edge as a bar.

## Page header

A page outside an app's frame, such as a report or this catalogue's own, opens on
its masthead, `PageHeader`: a small mark and eyebrow in the mono face and link
colour, the title, one muted line saying what the page is, the actions at the
right, and a hairline under it. One per page; no hero card.

A page may lead with its two to four main figures as a headline, under the
masthead: `MetricStrip` with `variant="blocks"`, the figures in touching blocks,
each value large. The first, the figure that matters most, stands on solid
orange with every word in the block's own ink; the rest are open inside a
hairline. So order them: orange points at one figure, not at a position. The value's size follows its
block's width, so a change of ten characters with its icon (−₹1,42,600) fits
two blocks side by side on a phone. It draws no sparkline and no tone, so an
exception goes in a strip below it.

A page about one number, a portfolio's worth or a share's price, leads with
that number instead: `MetricStrip` with `variant="lead"`. The first figure is
the largest thing on the page, in the text colour on the open page with no
box, block or colour of its own, its change and one muted line (when it was
read) under it; one or two supporting figures may sit beside it at the
strip's size. Its size follows the strip's width, so a figure of up to
sixteen characters (₹12,45,23,800.50) fits a phone; pass a longer one in its
compact form. Choose blocks when the page weighs several figures equally,
the lead when one figure is what the reader came for. One headline per page,
blocks or lead, never both.

## Words

A page is read by someone who acts on its figures. Its words are plain English,
in sentence case, and explain themselves: a reader needs no other page to know
what a figure is, where it came from and what to do next. These rules bind what
a page's reader sees. The catalogue's own notes (the text that introduces a
component, its rules and its captions) teach the package and are exempt from
them, and so are the words in a demo that only name a component's variant or API
("Ghost", "moneyCompact") or show a bare state (a field disabled with no reason
given). Everything else in an example is bound like any app's copy, including
the error, empty, loading and busy text of a state demo. Each rule's example is
from the catalogue.

- **A title states the finding** when the block makes one point: "Search is
  near its slowest of the month, login near its fastest". In an app, work its
  figures out from the data the block draws, so it cannot go stale. When the
  finding changes with the reader's choice (a toggle, a filter, a pick), the
  title names the topic instead: "Revenue by channel and quarter". No full
  stop, no pun or metaphor.
- **A description says what the figures are**: the measure, its scope and
  period, how it was counted, whatever the title left out. A single fragment
  takes no full stop: "Each month's revenue against its target". Once there are
  two parts, each ends with one: "Each week's balance against the highest it
  had been so far. At zero the bakery was at a new high." Page copy never names
  a component, a token or a prop.
- **Explain what the reader cannot guess.** Say how to read a mark that is not
  obvious ("Money in above the line, money out below it"), and define a term
  on first use, in the description, a tooltip or a popover: "Churn counts
  customers who did not renew this month."
- **Say where the figures come from and how fresh they are**: the system or
  report they are read from, "From sar -r", and when, "Prices as of the last
  market close."
- **Labels and column heads are short nouns, written in full.** The theme sets
  them in small mono capitals, so write them in sentence case and never
  abbreviate to fit: no "vs", "p95", "Qty". Name what the figure is, then its
  period if the block has several: "Cash flow this year". A note on a plot or
  beside a figure is lowercase: "new limit, 50%", "new this year".
- **Units.** A figure from the formatters carries its unit (₹2.4L, 14.2%,
  14:30 IST). Any other unit is named once: after a label in brackets, "Hour of
  day (IST)", or after a title with a comma, "Memory in use, GiB". Keep the
  symbols readers know (%, ₹, ms, s, GiB); anything else is a word. A
  difference between two percentages is in points, to one decimal, the
  figure from `fixed` and the word written: "Sales is 5.6 points under its
  budget".
- **Numbers** go through `useFormat()` and `Delta`, never `toFixed` or a
  page's own `Intl.NumberFormat`. In the default locale that is Indian
  grouping (1,53,110), compact rupees (₹2.4L, ₹3.1 Cr, ₹3,412 Cr, ₹1.2L Cr:
  crore after a space at every size, lakh against the figure) and amounts
  under a lakh in full; a page under another locale keeps its forms.
  An index level or other plain decimal is `fixed` (24,312.45), a multiple is
  `multiple` (2.4×). A figure on its own (a cell, a tick, a tooltip) carries
  its sign, as Colour says; a sign is `+` or the minus `−`, never a hyphen,
  as the formatters write it: "+₹21,300", "−₹18,400". In a phrase a word may
  carry the direction instead: "5.6 points under". A range
  takes an en dash, "0–12 GiB"; a multiple takes ×, "about 1.5× a month". A
  missing figure is —, and a page that leaves items out says how many.
- **Dates and times** read as the formatters write them, in the default locale
  day before month: "20 Oct 2026, 14:30 IST", and a short month in three
  letters, "Sep" as the formatters and hand-written month labels write it,
  never "Sept". Every block says its time zone
  once, on its axis title, its description or each time: "Hour of day (IST)". A
  period is in words, "Last 30 days", "April to March"; a financial year is
  "FY26", with the block saying when it ends: "FY26 ends in March 2026". A
  tooltip's heading says more than the tick under it: "Week ending 1 Nov 2026"
  against "Nov".
- **A status names a state, not a task**, in a few words that match its tone:
  "Paid", "Out for delivery", "Needs review".
- **The components write the chart and staleness notes**: FORECAST, TODAY and
  "Stale · 3 Nov". The page passes the point or the date and nothing more, and
  says in its description which stretch is a forecast: "November and December
  are a forecast". It never writes a note of its own for the same thing.
- **A button or menu item says what happens**, as a verb, in one to three
  words: "Export CSV", "Copy order number". A busy button keeps its label as
  "Saving"; a finished one says so briefly, "Copied". An icon-only button names
  its action in `aria-label`: "Refresh". A toggle names its options in words
  ("Cumulative growth", "Last year"); only a range toggle in a card's header or
  a `FloatingBar` shortens them, such as 1D, 1W, 1M, 3M, YTD, 1Y, 3Y and All. A control disabled for a reason the
  page does not show says why beside it, as a chart's Log button does.
- **Empty, loading and error states say what happened and what to do.** Empty
  names what is missing and why: "No holding matches the search." Loading is
  a `Skeleton` in the block's shape; long work names itself, "Orders imported",
  with its progress, and a waiting line ends in one "…". An error's title says
  what happened, "Import failed"; its line says why and what the reader can
  do: "The CSV could not be read. Export it again and retry." A field's error
  states the rule with an example: "A PIN code is six digits, such as 560001".
- **Address the reader as you and the business as we**: "What you own, what it
  is worth today", "Our store".

## Labels and totals

- **Labels over data are small capitals** (Type, above). The components and
  the theme set them; never set a label in this style by hand.
- **A total row** goes in `TableFooter`.

## Charts

- **Names at the line ends.** A line chart and overlapping areas name each
  series at its line's end, in the text colour beside a square of its colour,
  in a gutter after the last point; ends that crowd are spread 14px apart with
  a short leader. A legend goes below instead on a card under 400px wide (a
  phone), where the names would take more than 30% of it or not fit the
  plot's height, and where a line ends short of the plot's right edge (a
  missing last reading, a single point, an x axis running past the data). Bars and stacks
  keep a legend.
- **A legend may carry each series' figure.** Where the reader's question is how much each series comes to, give the
  series a `figure`, such as its total over the months drawn: it stands beside the name in the legend, in the text
  colour. The description says what it is ("Totals are for the six months shown"). A line chart given figures names
  its lines in the legend rather than at their ends. Never put a figure in a series' `label`, which the tooltip
  repeats.
- **Five colours, then grey.** Past five series, the page names the few it is
  about in chart colours and gives the rest `var(--muted-foreground)`: they
  draw first, in grey. Every line is still named: a grey one's name at its end
  is muted with no square, and its place says which line it is. Never a count
  standing in for names. In the legend a grey name is a button that raises its
  line in the text colour, since a shared grey square cannot tell lines apart;
  a stack's grey bands read in the legend's order, bottom to top.
- **No fill under overlapping areas**: from three series on, fills bury each
  other. A stack fills each band with a flat tint, never a gradient.
- **The value axis just covers the data.** Unless the page fixes it, it ends
  on the round tick just past what is drawn (a 46,800 peak at 50,000, by
  10,000s), a stack's totals for a stack. Bars and stacks reach zero, since
  their length is the value; lines and overlapping areas need not, so a
  revenue line from ₹38L to ₹45L fills the plot rather than its top fifth.
- **Dual axes when two measures share a plot.** On `BarChartCard` (such as
  stacked contracts with an index line over them), `LineChartCard` and
  `AreaChartCard`, a second measure with its own unit or scale takes
  `yAxis: "right"` on its series and `rightAxis` on the card. The right axis
  fits its own lines without forcing zero, names its series in the legend
  below (since the right axis takes the right gutter), and counts in the
  shared right edge when `syncId` pairs the chart with a single-axis chart
  below it. On `TimeSeriesChart`, a pane's primary axis is on the right, so a
  second measure on the same pane takes `yAxis: "left"` with `leftFormat` and
  `leftTickFormat`. Name each axis' side in the series labels ("left",
  "right") so the reader never has to guess.
- **Named two-direction bars and baselines.** Give a diverging bar series
  `negativeColor` and optional `negativeLabel` so both directions appear in the
  legend and the tooltip names the active side without splitting one signed
  field into two sparse columns. Both `BarChartCard` and `TimeSeriesChart`
  (`histogram` and `baseline`) accept any two `ChartColor` tokens: use
  `var(--positive)` and `var(--negative)` when sign means gain or loss, and
  neutral chart slots (`var(--chart-1)` and `var(--chart-2)`) when above and
  below zero are neutral opposing flows (inflows vs outflows, imports vs
  exports).
- **Periods, callouts, 100% stacks and top legends.** On `BarChartCard`,
  `LineChartCard` and `AreaChartCard`, `periods` shades an x-axis stretch
  behind the marks, `annotations` pins compact point callouts with a dot and
  short leader (moving crowded callouts under the chart on phones), and
  `legendPosition="top"` places a horizontal legend strip above the plot.
  `stacked="percent"` on `BarChartCard` and `AreaChartCard` normalizes each
  category's stack to 0–100% shares while keeping any right-axis line
  untouched.
- **Stacked bars and custom extensions on `TimeSeriesChart`.** For zoomable
  daily or intraday histories, `type: "stacked-bars"` stacks multiple segments
  from zero at each timestamp (combinable with a line on the opposite axis in
  one pane). For one-off custom charts, consuming apps can compose directly on
  Siyahi's exported primitives (`ChartFrame`, `createThemedChart`,
  `TimeSeriesChart`'s `onChartReady`, `barFill`, `haloLine`, `linearAxis`,
  `TONES`, `heat`).
- **Sideways bars sit at a table's row pitch.** A `BarChartCard` with
  `horizontal` is as tall as its rows, 28px each (36px where a name wraps,
  20px a bar where series sit side by side), so nine figures take nine rows,
  not a screen. A second line under each name (`xTickDetail`) adds its own
  height and no more, 40px a row: use it for a fact the bar does not show
  ("+5.4% price"), never to repeat the bar's figure, which already stands at
  its end. Each bar's figure is written
  right of it, a bar below zero's just past the zero line where its row is
  empty, in the axis' short form when the page gives one (`yTickFormatter`).
  The gridlines and the value axis then go unless the page asks for the axis,
  and one series needs no legend: the card's title names it. A stack or
  lines over the bars keep the legend, and write no figure at a bar's end.
- **A benchmark is a bar the others are read against.** Where a ranking has a
  yardstick (an index, a target, an average), name it with `benchmark` on
  `BarChartCard`: a row's x value, whose bar turns grey and whose value a
  dashed rule in the text colour carries across every bar under its name, so
  it follows the data; or a figure of the page's own, `{ value, label }`,
  which greys no bar. One benchmark a chart, with one series. The title states
  the gap in words ("Nifty 50 trailed S&P 500 by 3.5 points a year"), so no
  bar carries a second figure.
- **A bridge may cut its axis, and then draws no total as a bar.** Where a
  waterfall's changes are small beside its totals (₹24L on a ₹1 Cr
  portfolio, 103 points on an index at 24,415), the page starts its value
  axis near the levels (`yFrom`). A change keeps its true length on a cut
  axis, since it is a difference; a total would not, so each total is a 2px
  line at its level, and two slashes on the axis' foot, where zero would be,
  mark the cut. No other bar chart cuts its axis.
- **A mark on a value sits at that value.** A histogram's lines (a
  percentile, zero, today's move) sit where their value falls on the axis,
  whose ticks sit on the bucket edges they name, never in a bucket's middle.
  Each is named beside its line, on the side where the name stays on the
  plot and crosses no other mark, and its value is written under the chart.
- **Flows from one split to another go on `FlowChartCard`.** Each broker's buying by asset class, or each channel's
  money by what it paid for: a band is as thick as its amount and takes its source's colour at half strength, and
  targets are grey, since a colour a side would mean nothing. One line over the chart writes the total, or the amount
  and share of the band or name the reader points at or taps, so nothing is on hover alone. About six names a side at
  most.
- **Trajectories and quadrant washes on `ScatterChartCard`.** Points moving
  over periods (such as a Relative Rotation Graph) take a `trail` ordered
  oldest to newest into the head dot, with progressive trail dots; hovering or
  selecting one point dims the other trails. Quadrants with distinct meanings
  may take `tones` for a faint `--wash` per quadrant (matching the contrast bar
  in light and dark) that also colours dots and trails inside each quadrant.
- **Forecast and today.** `forecastFrom` dashes every line from that point,
  hatches the stretch faintly behind lines on card-coloured halos, labels it
  FORECAST and hollows the end dots (a stack keeps solid edges and no hatching:
  its fills cover the stretch);
  `today` is a 1px rule in the link colour, labelled TODAY.
- **A tooltip leaves the neighbours in view.** It sits centred on the hovered
  category, above its columns and lines (below them where there is no room
  above), right of sideways bars, and inside the plot, so the reader can still
  compare the hovered category with the ones beside it.
- **A name on a mark is never on hover alone**: a phone has no hover. A
  scatter chart names every dot it has room for and writes the few left over
  under the plot; a treemap's tiles too small for their whole name and figure
  are written out under the map, many of them as what fell and rose most. A name
  is never cut short on a mark: "BAJAJ…" could be any of three.
- **A label never hides data.** It stands clear of the marks, its own trail
  and other marks' lines: a level's name sits at the end of its line where the
  price is not. One that only repeats the axis ("50%" at 50%) is left out.
- **A chart of a few bars fits its card.** Up to six columns wrap their names
  onto a second line on a phone rather than scroll; a chart that must scroll
  fades at the edge with more behind it. Months are named at one even step back
  from the latest, and a line for a new financial year stands between two bars
  (`edge: "start"`), never through one.
- Gridlines are solid hairlines a step fainter than a divider (`--grid`), the scatter chart's too. Lines draw in left to right over 0.35s on
  first draw, a stack's fills revealed with them; then the names fade in, and
  each end dot as its line finishes; bars fade in rather than grow. Reduced
  motion shows them at once.
- **Dates and times a reader explores go on `TimeSeriesChartCard`**: a long
  daily series, a price, anything intraday. It pans, zooms and gives every
  series' value at the crosshair, so its first pane's series sit in a horizontal
  wrapping legend strip above the plot (never over the gridlines or curves),
  with lower panes taking a compact horizontal legend at the top of each pane,
  not at the line ends, and it draws at
  once, with no draw-in. One measure per pane by default, or two directly
  compared measures on one pane with `yAxis: "left"` and `leftFormat`. Its volume bars and
  candlesticks are a few pixels wide, all edge, so they draw solid. A
  baseline and candlesticks take green and red, so they are for a gain and a
  loss only. Its axis ticks drop what a round value does not need: a price's
  ticks in whole rupees (`tickFormat`), its legend to the paisa. Its notes
  (`events`, such as results days) sit above the line with a short leader
  where they lift off it; those with no room are written out under the chart
  with their dates, so keep a note to a few words. A stretch a takeaway is
  about (the last four weeks, the hour entries are allowed) is a pane's
  `periods`: a flat muted shade at 40% behind the lines, named in a few
  lowercase words at its right end, at the plot's foot; with a price range it is a
  box with a hairline edge, such as an opening range. A trade's entry and
  exit are arrows at their bars (a candle's `marker`, "in" and "out"), not
  rules across the plot; where arrows stand closer than their words, only the one
  at the crosshair writes its word, so say on the page what up and down mean. A running total that changes only on some days
  steps (`curve: "step"`): a slope between two days would show a change on
  days nothing happened. Intraday bars over several days get a hairline at
  each new day, drawn by the chart, since bars sit side by side whatever the
  night or weekend between them. A cross-pane date seam (where paper trading
  started, a contract rolled or policy changed) is `dividers`: a 1px vertical
  rule down every pane, labelled once below the first pane's legend (`tone:
  "accent"` for a single standout seam, muted by default). When a chart
  compares several strategies or benchmarks across panes, `toggleSeries` turns
  each multi-series legend row into a button that hides or shows matching
  series across panes while keeping zoom. On positive series (prices, Base=100
  indices, equity curves), `showRangeChange` prints each series' visible-range
  percentage change in the legend using `signed()`, updated live as the reader
  switches range, zooms or pans. A crowded first pane, six lines or more,
  takes `legend="side"`: a list beside the plot, one row a series in the page
  face with its value and its change, ordered by latest value as the lines end
  on the plot, so a grey line is found by its place and every name is written
  in full. It replaces the name strip and that pane's value tags, which pile
  up on the axis and hide its ticks; under 860px of chart it drops below the
  plot. A strategy's profit and how far it sits
  below its best go in two panes of one chart, the fall from `drawdowns()`
  in points as a baseline from zero. Months, categories, bars,
  stacks and forecasts stay with the other chart cards.
- **Charts over one axis hover together.** Where blocks side by side cover the same months or categories, the page
  gives their chart cards one `syncId`: hovering October in one marks October in each of them, with the same band or
  line and tooltip as a hover of its own, so the page reads as one instrument. Linked charts also share their plot's
  left and right edges, so stacked one under another a date sits at the same x in each. Charts over different axes
  (months beside quarters, a time beside a category) never share an id, as a linked mark would point at nothing.
- **Event notes keep clear.** An event on a chart card (a solid rule at a date, `referenceLines` `{ x }`) carries a
  note of a few words, which the chart places beside its rule, above the lines and clear of the limits and the other
  notes; notes that would meet stack, and one with no room is written under the chart with its date. Leave
  `labelPosition` off an event unless the page must pin its note.
- **Stale data is marked by the page**: `stale` on a chart card or a
  `MetricStrip` item, with since when ("3 Nov"). The block greys and its
  chart or sparkline draws at about 65% strength, a figure turns muted, and a small "Stale · 3 Nov" note says so. A stale block is meant
  to be harder to read, so its marks are exempt from the 3:1 mark bar; the
  note and the figure keep their text contrast. Never infer it from dates.

## Tables

Tables are roomy enough to read across: 14px text, 32px column heads and
cells 8px by 10px, and column heads in small muted capitals.
A number column is marked
`data-numeric`, which right-aligns it, so figures line up by their units (the
data table marks its number columns; a plain `TableCell` or `TableHead` takes
the attribute). Row hairlines stay; never stripes, never column rules.
Only the sorted column shows a sort arrow; another's shows on hover, or
faintly on a touchscreen.

- **A table is as wide as its columns**, so each figure sits by its label. A
  `DataTable` that needs two thirds of its block or more fills it, as a frame that
  stops just short of everyone else's edge reads as a mistake. A wider table
  scrolls sideways inside its block. On a phone every table fills its block, so
  their edges line up. Where a table must fill its block elsewhere, such
  as one lined up with a chart beside it, the page sets `--table-width: 100%`
  on its card.
- **A row is one line tall**, so the rows read as an even grid (a compact
  table folding a hidden figure under a kept one is the exception). A cell holds
  one thing: a name's kind or category goes in a column of its own, as plain
  text, never beside the name in its cell, where on a narrow block it wraps
  under the name and doubles that row.

## Forms

- Every field is a `Field` with a `FieldLabel` above the control, a
  `FieldDescription` hint or a `FieldError` under it. Never write a bare
  `<label>` with its own styles.
- An invalid field (`aria-invalid` on the control, `data-invalid` on its
  `Field`) keeps its red edge and takes a faint red wash.

## Sidebar

The sidebar is parted from the page by a hairline on its page-side edge, its
group labels are small capitals and its rows keep shadcn's 32px height. Multiple
sections use `navGroups`, parted by a hairline only when collapsed to icons.
`SidebarToggle` opens and closes it, its icon and name saying which. The header
opens on a square mark (32px), since collapsed there is no room for a word. Under
1024px it starts collapsed (`defaultSidebarOpen`), so a tablet gives the page the
room.
Everything else stays as shadcn draws it.
