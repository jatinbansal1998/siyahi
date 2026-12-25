# Changelog

## 0.2.0

Published as `0.2.0-next.<n>` pre-releases.

- Eliminated Recharts `<Text>` body-level DOM reflow storms (`recharts_measurement_span`) on
  horizontal bar and value-axis ticks by rendering plain SVG `<text>` with canvas-cached wrapping,
  moved `TimeSeriesChart` crosshair and range-change readouts to a zero-rerender external store
  with cached ISO timestamp parsing and granular `setData` diffing, extracted `barFill` out of
  `chart-frame` so `DataBar`/`ChangeBar`/`DistributionBar` do not pull Recharts into non-chart
  bundles, shortened chart draw-in to 350ms (`EndLabels` at 200ms), and suppressed no-op 1px
  `DataTableRoot` resize re-renders.
- Fixed Safari `< 26` and Firefox stuck left-edge scroll masks (`@supports (animation-timeline: scroll())`),
  `PageSection` anchor occlusion under `AppShell`'s sticky bar (`--app-bar-height`), `PageToc`
  mask override, `FloatingBar` `bottom` scoping, `TimeSeriesChart` mobile/tablet `"All"` range
  truncation (`minBarSpacing`), wrapped lower-pane legend overlaps, duplicate right-axis value/level
  pills, `DataTableHeader` sticky cells for Safari, `fitColumns` excess compact-column shedding on
  phones, `HorizontalAxis` measured label width, `EventNotes` `edge: "start"` right placement,
  `DistributionBar` alike-colour empty-box fallback, `PlacedTooltip` empty-row / first-frame jump,
  `ScatterChartCard` edge quadrant lines and measured `TrailStepTooltip`, `Treemap` tiny selected
  rect clamping, `StatusHeatmap` UTC off-by-one dates (`parseISO`), and `MetricStrip` block hitbox
  overlap.
- Improved readability across light and dark modes: clearer light `--muted` / row hover / selected
  row contrast, softened table body hairlines with roomier `8px × 10px` cells, `--bar-dim-tint` so
  dimmed bars stay filled in dark mode, elevated `bg-popover` chart tooltips, `max-w-prose` on
  `CardDescription`/`PageHeader`/`PageIntro`, sharper heading ladder (`16px` `AppShell`, `17px`
  `CardTitle`, firmer `PageSection` rule and mono caps eyebrow), sans `TimeSeriesChart` legends,
  and raised side-legend breakpoint (`860px`).
- Upgraded `siyahi-shots` to catch stuck scroll masks, blank zero-dimension charts, and clipped
  metric values or `PageFacts`.
- Faster rendering, hover, pan, resize, scroll and toggle interactions across charts, tables,
  heatmaps, sparklines and the app shell: `Sparkline` now draws direct SVG paths instead of
  mounting a Recharts instance per tile, shared text/number formatters cache `Intl` instances
  and style reads, chart and table hot paths skip redundant redraws and layout scans, interactive
  controls transition visual properties only, and horizontal/overlay scrollers contain overscroll.
- A dialog, sheet or drawer dims the page behind it by 40% black (new token `--scrim`) and no
  longer blurs it: in dark the old 10% could not be seen, and the blur hid the figures the dialog
  was about. Menus, popovers, dialogs and chart tooltips take the divider colour (`--border`) on
  their edge, a step firmer. `DESIGN.md` says how Siyahi shows depth: no glass, blur or shadows.

## 0.1.9

- `PageToc` takes `placement="bar"` too, in place of `className="top-12"`: the index is part of
  the `AppShell`'s bar from the top of the page, so the two can't move apart as it scrolls.
- `FloatingBar` takes `placement="bar"`, which makes a page's control strip part of an `AppShell`'s
  bar. Use it in place of `placement="top" className="top-12"`: Safari on an iPhone shook that
  strip against the bar while the page scrolled.
- Added `PeriodStepper`: an arrow to the period before, one to the period after, and the whole
  list behind the period's name.
- A `Treemap` writes a tile's name whole, a size smaller where that makes it fit, or leaves
  it to the list under the map; it no longer cuts one to "BAJAJ…". On a candlestick, arrows
  closer than their words go without them, but for the one at the crosshair. The space an
  unsorted column's arrow needs on hover no longer parts a heading from its help icon.
- Tables look the same in Safari as in Chrome. A `DataTable` that needs two thirds of its
  block fills it there too, row lines are one shade, and the line under the column heads
  runs across a pinned column. A row's line is now drawn by its cells, so a border class
  on a `TableRow` still works, and one on a cell wins over it.
- Sizes step apart: a strip's figures are 24px (20px on a phone; were 18px), a section's
  title 22px (was 20px), a block's 16px (was 17px) and a lead figure at most 40px (was
  48px).
- The first block of a `PageSection` draws no rule of its own under the section's, and a
  section keeps 40px over its rule.
- A `DataTable` that needs two thirds of its block or more fills it. Its column heads start
  and end exactly where its cells do, and the controls over it stand at one height.
- Chart gridlines are fainter than dividers (new token `--grid`). A sideways bar's name
  sits level with its bar. In a `TimeSeriesChart` pane of three series or more only the
  first tags the axis, as the legend holds every value.
- `DistributionBar` draws each listed part at its true share, not stretched to the
  longest. `ChangeGrid`'s figures are in the page's face.
- A series of a bar, line or area chart takes a `figure`, such as its total, which the legend
  writes beside its name. A line chart given figures names its lines in the legend.
- A marked `MetricStrip` figure's box reaches 8px, not 12px, so it stays off a phone's
  edge. A link button without an icon is underlined.
- Added `AppShell`, the frame every app page sits in: the sidebar, one 48px bar with the
  page's name and its controls, and the page's column. `PageFacts` says how fresh a page
  is, in the bar where it has room; `PageIntro` is a page's first line, with "How to read
  this page" for its terms. An app that uses it drops its own bar, sidebar setup and
  gutters.
- Added `FlowChartCard`, a chart of where money or orders went (a Sankey diagram): a band from
  each source to each target, whose amount a hover or a tap writes over the chart.
- `siyahi-shots --browser webkit` draws and checks pages in Safari's engine.
- On a touchscreen a `Textarea` keeps its 64px, not 44px, so Safari shows both lines of a
  long placeholder.
- `siyahi-shots` also shoots at 768px by default, a tablet held upright, where a sidebar
  leaves a page the least room beside it. A page that passed may now fail there.
- A row of tabs or toggles that does not fit scrolls sideways on one line and fades where
  more is hidden, instead of wrapping or widening the page. Remove any `flex-wrap` or
  `overflow-x-auto` wrapper an app put round one.
- Controls and text start on one edge: a data table's toolbar is no longer 4px in from its
  table, nor underlined tabs 3px in from the page.
- On a phone every table fills its block, so a page's tables share one right edge.
- A `MetricStrip` with no sparklines drops the empty row it kept under each line of
  figures, and a `PageSection`'s lead is 14px, as a card's description is.
- The dividers after a `FloatingBar`'s row labels line up.
- Added `SidebarToggle`, the button for `AppSidebar`: its icon and name say whether a press
  collapses or expands it. Use it in place of `SidebarTrigger`.
- The collapsed `AppSidebar` marks the group that holds the open page, and a press on a
  group's icon opens the sidebar on that group; before, it did nothing. The hairline
  between groups no longer runs past the strip's edge.
- The sidebar collapses and expands in one step instead of a 200ms slide, so a page's
  charts lay out once rather than on every frame, which blocked a page of them for up
  to 460ms.
- `defaultSidebarOpen` starts the sidebar as icons in a window under 1024px, so a tablet
  held upright gives the page 720px instead of 512px.
- `DistributionBar` writes each part's name and figure on the part where they fit, on a
  taller bar in a paler tint. The rest are listed under it, each over a line of its own
  length where parts share a colour, as eight funds in green and red do.
- `DataList` sets each label beside its value from 28rem wide, so the values line up. A
  list in a box that shrinks to its content now needs a width.
- `xScaleToggle` and `yScaleToggle` draw one Log scale switch at the end of the header's
  row, in place of Linear and Log buttons. `useAxisScale` returns it as `control`
  (was `buttons`).
- Bars in a table look alike: a `DataBar`, a `Progress` and a `ToneProgress` there are a
  tint inside a full-colour edge, as every other bar is.
- In a table a `Delta` or `ChangeBar` is its figure alone, bad news in red and the
  rest plain, with no trend icon. It keeps its icon everywhere else. The light red
  is a shade deeper, to read at 4.5:1 on a selected row.
- A sortable column's arrow shows on the sorted column, on hover and on focus, and
  faintly on a touchscreen, instead of on every column. In a number column it stands
  before the name, so the name ends where its figures do.
- A headline `MetricStrip` (`variant="blocks"`) puts only its first figure on orange
  and leaves the rest open inside a hairline, so put the figure that matters most
  first. The `--headline-muted` and `--headline-muted-foreground` tokens are gone.
- Added `scale="column"` to `ChangeGrid`, which tints each column against its own
  largest change.
- A table row's own head (`<TableHead scope="row">`, and a `ChangeGrid` row's name)
  reads in the page's face as written, not in a column head's small capitals.

- A value axis always writes an amount on one line, whatever font Recharts measured it
  in, so "₹60,000 Cr" never breaks before its Cr.
- Charts now measure their labels in the page's own face instead of counting 7px a
  character, which was the old mono's width and up to a third too wide: fewer
  names are cut or dropped, and the value axis is as wide as its figures. With
  reduced motion on, a scatter chart's vertical title no longer runs over its figures.
- Fixed a chart with event notes redrawing without end, and freezing its page, at
  some widths: the value axis swung between two widths, and a note that fitted
  one and not the other started the next redraw.
- A `BarChartCard`, `LineChartCard` or `AreaChartCard` of up to six columns with
  `xTickDetail` fits a phone, its names wrapped onto a second line, instead of
  scrolling its last bars out of sight. A chart that does scroll fades at the edge.
- Categories are named at one even step back from the latest (every second or third
  month), where the library dropped whichever labels would collide.
- Added `edge: "start"` to a `referenceLines` event, for a boundary such as a new
  financial year: the line stands between the bars rather than through one.
- `TimeSeriesChart` writes a level's label at the end of its line that is clear of
  the series, as plain text, where a box used to cover the newest bars and any trade
  marked on them. A label that repeats the axis' tag is left out.
- `HistogramChartCard` counts in whole numbers, keeps other marks' lines out of a
  mark's name, and drops the legend its axis title repeated.
- `ScatterChartCard` names every point it has room for (was twelve), writes up to
  twelve more under the plot, and keeps names off the points' trails. Pass `labels`
  to cap them as before.
- `ChangeBar` draws its bar beside the figure, in the change's colour, so the figure
  keeps the row's line. New `changeBarMax(values)` gives a column its scale without
  the one change far past the rest; such a change fills its bar with a cut through it.
- `Treemap` lists many small tiles as what fell and rose most, with the rest one
  press away, instead of a paragraph of names.
- A signed amount in a chart's description or a `MetricStrip` note never breaks
  between its sign and its figure.
- On a phone, a `DataTable` that keeps chosen columns wraps long names and gives the
  details button less of the row, so the columns beside a name stay in view.

- `siyahi-shots --widths` takes a width in one scheme, `1440-light,390-dark`, for
  a run that needs each layout and each scheme once. A width alone still runs in
  both.

- Sideways `BarChartCard` bars with `xTickDetail` now take the compact rows
  too: the row is as tall as its text (40px for a name and a one-line detail,
  was 72px, and 104px on a narrow card), each figure is written at its bar's
  end, and the gridlines and a lone series' legend go as on any sideways bar.
  A page keeps its detail line and gets the short chart on the bump alone; a
  detail that only repeated the bar's figure can now be dropped or trimmed to
  what the bar does not show. A fixed `height` is still honoured.

- `FloatingBar` takes two or more `FloatingBarRow`s, each with its own label
  and controls (a `ToggleGroup`, a `Select`, a `Button`), which stick together
  as one bar at the foot or docked at the head; each row scrolls sideways on
  its own where it does not fit. A bar given plain children is one row, as
  before.
- Fixed rows that scroll sideways also scrolling up and down on a touchscreen.
  A `FloatingBar` row now holds its compact toggles' 44px tap area inside its
  own padding and never scrolls up and down, and a horizontal `TabsList` grows
  to hold its 44px triggers, which stuck 6px out above and below the 32px row.
- `siyahi-shots` fails a short row that scrolls sideways and can also be
  dragged up and down by a few pixels, naming the row.
- `siyahi-shots` fails a chart or table that runs past its box with no fade to say so.

- Sideways `BarChartCard` bars with one line of text a row now sit at a
  table's row pitch: the chart is as tall as its rows (28px each, 36px where
  a name wraps, 20px a bar for grouped series) instead of 45% of its width,
  each bar's figure is written right of it (a bar below zero's just past the
  zero line) in the axis' short form when `yTickFormatter` is given, the
  gridlines go unless the page asks for the value axis, and a lone series
  drops its legend. `xTickDetail`, a stack or `lines` keep the taller rows or
  the legend. A page that passed `xTickDetail` only to repeat the value can
  drop it to get the compact rows.
- Added `benchmark` to `BarChartCard`: a row's x value (its bar turns grey and
  a dashed rule in the text colour carries its value across every bar, under
  its name) or a figure of the page's own, `{ value, label }` (`ChartBenchmark`).
- A control now shows what it changes. A toggle in a card's `CardAction` is
  quiet (plain words 12px apart, the chosen one in the text colour, heavier,
  over a 2px rule; two choices in one row sit 24px apart), and the black fill
  stays with what changes the whole page. `FloatingBar` gains
  `placement="top"`, a strip docked across the head of its container that
  covers no block.
- Added `legend="side"` to `TimeSeriesChart` and `TimeSeriesChartCard` for a
  crowded first pane: a list beside the plot, one row a series in the page
  face with its value and visible-range change, ordered by latest value, in
  place of the name strip and the pane's value tags; under the plot below
  640px of chart.
- A `MetricStrip` of four now keeps one row from a 42rem block (was 48rem),
  the step a strip of seven already took, so a page column beside a sidebar on
  a 1024px laptop no longer folds them 2 + 2. Blocks keep 48rem.
- `DESIGN.md` gains the rules behind these: a control shows what it changes,
  the first screen holds a figure and the start of a chart, sideways bars at a
  table's row pitch, the benchmark, and the side legend.
- Redesigned `CardHeader` anatomy so titles and descriptions always span the
  full card width and interactive `CardAction` controls sit in their own
  left-aligned toolbar row directly beneath the heading (only a lone `Badge`
  stays top-right), removing the brittle `24rem` container-query cliff that
  crushed headings on 412–440px phones and multi-column cards. Kept compact
  `size="sm"` toggles visually 36px on touchscreens (`pointer: coarse`) with an
  invisible 44px vertical tap area, and added a 288px minimum text measure
  (`basis-72`) to `PageHeader` and `PageSection`.
- Upgraded `siyahi-shots` to emulate real touch devices (`hasTouch: true` under
  768px so `@media (pointer: coarse)` runs), test large-phone `440px` by default
  alongside `1920` and `390`, and fail on headings or descriptions squeezed into
  narrow multi-line columns inside wider blocks.
- Hardened `siyahi-page` and the release skill: `siyahi-page` now fails when
  installed `@siyahi/ui` and `@siyahi/tools` versions disagree, stamps
  `<meta name="generator" …>` with both versions into every built HTML file, and
  prints both versions; the release skill now updates and verifies local
  standalone page projects (`~/.local/share/siyahi-pages`, `~/code/dash-pages`)
  as part of the release rather than as a post-release handoff.
- Styled `CardHeader` with a 1px `--border` top hairline (`12px` top padding,
  avoiding underlines that read like links) and `CardTitle` at `17px` semibold
  with tight tracking in the foreground colour so block headings stand out
  clearly on the open page after removing `PanelGrid` counter numbers. Updated
  `skills/siyahi/SKILL.md` and the release skill so shared standalone page
  projects update to the latest published `@siyahi/ui` and `@siyahi/tools`
  before building new pages.
- Added dual Y-axis support across `BarChartCard`, `LineChartCard`,
  `AreaChartCard` (`yAxis: "right"`, `rightAxis`, `curve` on `BarChartCard`,
  and synced left/right plot edges), and `TimeSeriesChart` /
  `TimeSeriesChartCard` (`yAxis: "left" | "right"`, `leftFormat`,
  `leftTickFormat`).
- Added `periods` (shaded x-axis bands with top-layer labels), `annotations`
  (direct point callouts with solid-bar and line-segment collision avoidance
  and narrow-screen footnote fallback), `stacked="percent"` (0–100% normalized
  stacks on `BarChartCard` and `AreaChartCard`), `legendPosition="top"`, and
  generic two-direction `negativeColor` / `negativeLabel` support on
  `BarChartCard` and `TimeSeriesChart` (`histogram` and `baseline` accept any
  `ChartColor` pair).
- Added zoomable multi-segment `type: "stacked-bars"` (`StackedBarsSeries`) and
  `onChartReady` to `TimeSeriesChart` / `TimeSeriesChartCard`, exported
  extensibility primitives (`ChartFrame`, `createThemedChart`, `barFill`,
  `haloLine`, `linearAxis`, `ticksFor`, `seriesRow`, `TONES`, `heat`,
  `useElementWidth`) from `@siyahi/ui`, and updated `skills/siyahi/SKILL.md`
  with a build-in-app-first extension workflow.
- Fixed `ScatterChartCard` hover and trail selection getting stuck dimmed
  (especially in Safari): interactive trail `<g>` nodes and head `<circle>`
  dots keep a fixed DOM order and identity across hover/selection (painting
  the active trail in a `pointerEvents="none"` overlay instead of reordering
  SVG nodes, and reading dot state via context so Recharts does not remount
  dots on hover), leaving the plot or clicking empty plot space or pressing
  `Escape` resets hover and selection cleanly, `selectTrailStep` no longer
  pins the hover tooltip and calls `onSelect` before `onSelectTrailPoint`, and
  data/trail-length changes clear stale hover and trail state.
- `TimeSeriesChart` now renders the first pane's legend in a horizontal wrapping
  strip above the plot canvas (rather than stacked vertically over the top-left
  gridlines and curves) and lays out lower panes' legends horizontally so
  multi-series charts keep their full plot height without overlap.
- `TimeSeriesChart` and `TimeSeriesChartCard` accept `showRangeChange` (on the
  chart/card or per pane) to compute and display each positive series'
  visible-range percentage change in the legend using `signed()`, updating live
  on `rangeToggle` switches, zoom, pan, and data updates.
- `ScatterChartCard` supports multi-period trajectories via `ScatterPoint.trail`
  (connected lines with progressive trail dots leading into each head dot,
  hovering or clicking individual trail stops to inspect each stop's `label` and
  coordinates via tooltip and `onSelectTrailPoint`, and hover/selection dimming
  of other trails) and subtle contrast-checked quadrant surface washes via
  `ScatterQuadrants.tones` (which also colour dots and trails by their head's
  quadrant). Label placement adds clamped side-edge fallbacks and a 2px
  separation buffer so full-name labels stay overlap-free across laptop and
  phone widths.
- `ChangeGrid` accepts per-row `status` (`{ label, tone? }`, rendered as
  `StatusBadge` or outline `Badge` in a dedicated column headed by
  `statusLabel`), untinted top reference rows via `headerRows` (pinned above
  sorted rows and excluded from the heat scale), and `sortable` column headers.
  The sticky first column now unpins automatically when it exceeds 45% of a
  narrow container so long row labels never fail `siyahi-shots` on phones.
- Removed `PanelGrid` CSS counter numbers (`01`, `02` before card titles, which
  rendered `00` on every card in Safari) from the theme, `DESIGN.md`, and the
  catalogue.
- Added `FloatingBar` (`@base-ui/react/toolbar`), a sticky bottom control bar on
  the flat `--popover` surface with square corners, a 1px `--border` hairline,
  an optional small-caps mono `label`, and horizontal scroll with scroll-driven
  edge fade on narrow screens.
- `siyahi-shots` treats opaque floating chrome (`[data-slot="floating-bar"]`,
  `[data-slot="page-toc"]`, and `--chrome`) as its own overlay layer in the
  text-overlap check so page text scrolling behind a floating bar does not
  false-fail while intra-bar overlaps still fail.
- `AppSidebar` accepts `navGroups` (`AppSidebarNavGroup[]`) for multiple titled
  navigation sections (while keeping `navMain` and `navLabel` backwards-compatible).
  When collapsed to icons, a hairline `SidebarSeparator` parts the groups and
  hidden group labels stay `pointer-events-none`.
- `TimeSeriesChart` and `TimeSeriesChartCard` accept `dividers`
  (`TimeSeriesChartDivider[]`) for 1px vertical date seams spanning every pane,
  labelled once below the first pane's legend (muted by default; `tone: "accent"`
  draws in the link colour).
- `TimeSeriesChart` and `TimeSeriesChartCard` accept `toggleSeries` to turn
  legend items in multi-series panes into keyboard-accessible buttons that hide
  or show matching series across panes without losing zoom, keeping horizontal
  `levels` visible when the first series is hidden.
- `ChangeGrid` accepts `valueFormatter` (overriding `format`, still signed with
  `+` / `−` and keeping zero-rounding cells muted), supporting symmetric
  correlation matrices (`range={1}`) and plain decimal grids.
- The page is set in the Apple system face, San Francisco, on an Apple
  device, and in Geist elsewhere, instead of JetBrains Mono. Labels over
  data, block numbers, the eyebrow, chart notes, `TimeSeriesChart`'s axes
  and code keep the mono; other chart ticks take the sans, the face Recharts
  measures them in to drop ones that would collide. A page that wrote its
  own font classes keeps them.
- Roomier: tables at 14px with 32px heads and 6px by 8px cells, sidebar rows
  at shadcn's 32px, `PanelGrid` blocks 24px across and 32px down,
  `MetricStrip` figures 24px apart, a card's title 16px from its content,
  `MetricStrip` rows 8px apart, and a `PageSection` 24px from its rule to
  its content. `DESIGN.md` now stacks a page's blocks 24px apart, as its
  sections are.
- Fuller chart fills: a bar takes 70% of its colour (was 50%), a stack's
  bands 50% (was 25%), a price chart's area 45% (was 30%), a sized scatter
  dot 45% (was 30%), a drawdown 40% (was 25%), and the lighter heat steps
  start at 18% (was 12%).
- `siyahi-shots` checks for Geist by default, skips the Apple system face
  at the head of the stack, and passes a device that draws that face.

- `TimeSeriesChart` draws a hairline at each new day on intraday data (times
  as seconds), by the date in the provider's time zone, in every pane: bars
  sit side by side, so a night or a weekend read as one more bar. Daily data
  draws as before.
- `drawdowns()` gives each point's `fall`: how far it sits below the peak in
  the level's own units, for a running profit that starts at zero or goes
  below it, which has no share of its peak to give.
- A `TimeSeriesChart` pane takes `periods` (`TimeSeriesChartPeriod`):
  stretches of time shaded behind its series, from the first point at or
  after `from` to the last at or before `to` (the last point by default),
  each named at its right end at the plot's foot, such as "last 4 weeks". With a `baseline`
  series it draws a running gain against zero with the stretch a takeaway
  is about. A pane without `periods` draws as before.
- A period with `low` and `high` covers only that price range, as a box with
  a hairline edge named just above it, such as a session's opening range.
  Its prices stay in view.
- A candle takes a `marker` (`TimeSeriesChartMarker`): an arrow and a word
  above its bar (pointing down) or below it (pointing up), in the text
  colour or a `tone`, such as "in" and "out" at a trade.
- A line, area or baseline takes `curve: "step"` (`TimeSeriesChartCurve`),
  for a running total that changes only on some days.
- `siyahi-shots` fails a mode where one piece of visible text sits over
  another, naming both: page text, SVG chart text and the words a canvas
  chart draws all count, so a label that lands on a legend, an axis or
  another label fails instead of passing unseen.
- `TimeSeriesChart` can draw an analysis over a price, such as an Elliott wave
  count over candles. All options are optional; a chart that sets none draws
  as before, except that a pane's `levels` now stay inside its value range
  (a stop or target above every price used to fall off the axis).
  - A line's points take a `label`, written with a dot above a point higher
    than its neighbours and below one lower.
  - A line or area takes `stroke` (`solid`, `dashed`, `dotted`) and `weight`
    (`thin` 1px, `bold` 3px; 2px stays the default).
  - A level (`TimeSeriesChartLevel`) takes a `tone` (`positive`, `negative`,
    `warning`) and a `stroke`.
  - A pane's `trendLines` draw a dotted hairline through two points,
    carried to the plot's right edge with `extend`.
  - `range` also takes `{ from: time }` (`TimeSeriesChartView`), on the chart
    and the card, which then opens with no range button pressed.
  - `spaceAfter` leaves empty bars after the last point, on the chart and the
    card; the right edge stays fixed when it is 0.
- On a phone (a plot under 480px), a candlestick's legend gives its close
  alone: its four prices wrapped over the next series' row.
- A data table's row count (`DataTableRowCount`) follows the toolbar's
  controls instead of pushing itself to the far end of the toolbar, so on a
  wide screen "14 positions" sits by the filters it counts rather than
  across the page from them. 0.1.9-next.46 made a narrow table's toolbar
  and pager take the table's width instead; that is undone, since it also
  narrowed everything a page put inside `DataTableRoot` (a headline strip
  or a chart above the table) to the table's width.
- A `MetricStrip` figure is at most 40rem wide, so on a very wide block
  (a 2560px screen) the figures keep together at the block's start instead
  of spreading across it: a strip of two no longer puts its second figure
  ~1100px from the first. In `variant="lead"` the lead figure stops at
  40rem too, so a long note wraps under it and the supporting figures sit
  48px after it rather than a long line away. Phones and laptops look as
  before, except that a lead's note longer than 40rem now wraps there.
  `variant="blocks"` keeps its full width.
- A page built with `siyahi-page` keeps its background, text colour and font
  when a host wraps it in a skeleton of its own, as a Claude artifact does.
  That host's unlayered `body` rule outranked the theme's base layer, so the
  page drew on white in the system font, and in dark mode its light text sat
  on that white. The build now adds an unlayered `html body` rule that wins
  it back; a page needs no reset of its own. Rebuild and republish a page
  built earlier. The theme sets `tabular-nums` on `<html>` with the mono face,
  where it set it on `body`; every element inherits it as before.
- `countCompact` writes a count short, in the units `moneyCompact` writes
  money in: 4L, 1.2 Cr and 3,412 Cr in en-IN, 400K and 1.2M in en-US, and
  under one lakh in full in an Indian-region locale, 40,000. Given `scale`,
  the largest count on an axis, every tick takes its unit: 4L, 0.5L, 0, −2L.
  It comes standalone and from `useFormat()` as `countCompact(value, scale?)`,
  so an axis of futures contracts needs no hand-written `${count(v / 1e3)}k`.
- **Breaking:** in en-IN, `moneyCompact` writes crore after a space at
  every size, as it already did from a thousand crore: ₹900 Cr, ₹40 Cr,
  ₹412.6 Cr, ₹1.2 Cr (were ₹900Cr and so on), so ₹900 Cr beside ₹2,100 Cr
  reads as one unit. An axis in crore writes ₹50 Cr, ₹25 Cr, ₹0. Lakh
  stays against the figure, ₹2.4L, as does the L of a lakh crore, ₹1.2L Cr.
  An app that tests or matches this text must add the space. An amount
  that rounds up into the next unit is now written in it, as Intl picks:
  `moneyCompact(9_999_999_999)` is ₹1,000 Cr (was ₹1KCr) and
  `moneyCompact(999_999_600_000)` ₹1L Cr (was ₹1,00,000 Cr). Other
  locales, including hi-IN, are unchanged.
- A sideways bar chart's value axis (`horizontal` with `yTickFormatter`)
  keeps only the ticks whose written labels fit apart, as an upright chart's
  axis does: Recharts measured the raw number, so on a phone "−₹10,000 Cr",
  "₹0" and "₹10,000 Cr" ran into each other where the figures were in
  crore, and figures in rupees kept fewer ticks than fit. Its last label now
  centres on the plot's end with room for half of it past the plot, where it
  ran 7px past the chart at every width. A sideways `WaterfallChartCard`
  gains the same.
- `WaterfallChartCard` takes `yFrom`, where its value axis starts in place
  of zero, for a bridge whose changes are small beside its totals: a
  portfolio from ₹1.00Cr to ₹1.24Cr, or an index from 24,415 to 24,312. Its
  changes keep their length; each total is a 2px line at its level rather
  than a bar, whose length a cut axis would misstate, and two slashes mark
  the cut where zero would be. Without it nothing changes. Its dashed
  connectors now draw behind the bars, as they were meant to.
- `HistogramChartCard`'s `marks` take a value of the page's own with its
  name, `{ value: 0, label: "zero" }`, beside the percentiles. Every mark
  now sits at its value, where a percentile sat in the middle of its bucket
  (a median of 0.05% drew where 0.5% falls), on an axis whose ticks sit on
  the bucket edges they name, every one that fits the width. A mark's name
  keeps to the plot and clear of its neighbours' lines; one with no room
  drops a line lower. The buckets reach to cover a mark past the values.
  `HistogramBin` has `middle` in place of `key`; `HistogramMark` is now
  `HistogramPercentile` or `{ value, label }`, and `markLines` is replaced
  by `placeMarks`.
- A `MetricStrip` with `variant="blocks"` sizes each figure by its block's
  width, as a lead figure follows the strip's: 36px as before on a block
  about 270px wide or wider, smaller on a narrower one, so ten characters
  and a `Delta`'s icon (−₹1,42,600) fit any block a headline takes. Two
  blocks side by side on a phone, each holding a signed money `Delta`, ran
  past their padding into the next block or the page's gutter since the
  mono became JetBrains Mono; a longer figure such as −₹1,42,600 did even
  before. A figure written as plain text that is too long for its block
  now breaks onto a second line rather than run out of it.
- With no `valueFormatter`, `WaterfallChartCard` writes its figures with
  `fixed` in the decimals its steps are given in (up to two), and
  `HistogramChartCard` in its bucket edges' decimals, so a negative reads
  "−61.35" where it read "-61.35".
- A line, area or bar chart card places its events' notes (`referenceLines`
  `{ x }` with a `label` and no `labelPosition`) itself, as TimeSeriesChart
  does: beside the event's rule, right or left, whichever is lower, just
  above the marks under it and inside the plot, clear of the limits, their
  labels and the other notes. Notes that would meet stack upward, the
  shortest placed first, and a note never crosses another event's rule. A
  note with no room keeps its rule and is written under the chart with its
  date (`xTooltipFormatter`), so it never needs a hover. An event's note
  used to sit at the plot's top left of its rule, where two close events ran
  into each other; a page that set `labelPosition` on an event to keep two
  apart can drop it, and one that keeps it keeps that note where it was.
  Sideways bars are unchanged.
- Chart cards given one `syncId` share their plot's left and right edges:
  each takes the widest value axis and the widest right gutter (the names at
  a line's end) any of them needs, so a return chart stacked over a drawdown
  chart puts each date at the same x. Before, the line chart's names gutter
  and the two value axes' tick lengths moved its plot's edges away from the
  other's.
- `number` writes a number with the locale's grouping and only the decimals
  it has, up to three: 1,53,110, 0.25, −1,500.5. Chart cards and the scatter
  chart use it for a value with no formatter (were `Intl.NumberFormat`'s
  default, the same digits but with a hyphen for a negative).

- `ChangeBar`, `ChangeGrid` and `Treemap` take `rise`, as `Delta` and a
  `MetricStrip` item do: `rise="bad"` for a cost or a debt shows a rise in
  red and a fall in green (`ChangeBar` on its Delta, `ChangeGrid` and
  `Treemap` in their heat tints). Signs still follow the number.
  `TreemapLegend` takes the same `rise`, so it names the red steps as rises.

- `signed(value, write)` writes a change with `+` or the minus sign `−` and
  its size by a formatter, `signed(-18400, money)` "−₹18,400", and no sign
  where the size rounds to zero. `Delta`, `ChangeGrid`, `Treemap` and
  `WaterfallChartCard` write their signs through it instead of each keeping
  a minus of its own; their text is unchanged, except that a change that
  rounds to zero now reads "0.0%" with no sign, and `Delta` gives it the
  flat, muted icon (was "−0.0%" with a red arrow).

- The formatters write a negative that rounds to zero as zero, with no
  sign: `pct(-0.0001)` is "0.0%" (was "−0.0%"), `money(-0.4)` "₹0". Intl's
  `signDisplay: "negative"` does the same, but Firefox 114 and 115, inside
  the build's baseline target, throw on it, so the formatters compare with
  how −0 is written instead.

- `ChangeGrid` takes `footer`, a row under the grid with each column's
  figure as the page works it out, such as each year's total or average
  when the columns are years, its `total` under the total column. Untinted,
  as totals are.

- `DistributionBar` draws each segment as a tint (`--bar-tint`) inside a 1px
  full-colour edge, as DESIGN.md asks of every bar, where it drew a solid
  slab; its legend swatches match. A segment faded by `highlighted` keeps
  its edge and fades inside to the 10% a chart's dimmed bar takes (was 35%).

- A `DataList` value (`dd`) is set in the mono face, as a figure or a label
  is, so a figure or a `RangePosition` placed there matches the figures
  around it; the theme set it in Geist. A value that reads as a sentence is
  written as a `<p>` inside the item, which stays in Geist.

- `CalendarHeatmap` takes `weekdays`, the days of the week to draw, as
  `WeekdayHeatmap` does: `weekdays={[1, 2, 3, 4, 5]}` draws a market's
  trading days with no empty weekend rows, and a day left out sets no scale
  and counts in no total. A signed legend says grey days "had no change or
  no figure" (was "had no change"), true of a day the market was shut.

- `CalendarHeatmap`: a strip wider than its card opens on its latest weeks,
  and the month tick that left cut at the card's edge is left out; it read
  as its last letters, "6" for "Apr 2026". The first tick in view names the
  year instead: "May 2026".

- **Breaking:** the formatters write a negative figure with the minus sign
  `−` (U+2212), as DESIGN.md asks, where they wrote a hyphen: `money`,
  `moneyCompact`, `count` and `pct` print "−₹18,400", "−₹2.4L", "−5" and
  "−2.1%" (were "-₹18,400" and so on), in every locale. An app that tests,
  parses or splits formatter text on "-" must look for "−".
- **Breaking:** in en-IN, `moneyCompact` writes a thousand crore and more in
  crore with Indian grouping, ₹3,412 Cr and ₹48,210 Cr (were ₹3.4KCr and
  ₹48.2KCr), and one lakh crore and more in lakh crore, ₹1.2L Cr (was
  ₹1.2LCr), as Indian press writes "₹1.2 lakh crore". An axis whose largest
  tick is in that range takes the same unit on every tick: ₹5,000 Cr,
  ₹2,500 Cr, ₹0. Amounts under a thousand crore and other locales,
  including hi-IN's own words, are unchanged.
- `moneyCompact` takes `fractionDigits`, the most decimals the short figure
  keeps, for a headline: `moneyCompact(12_450_000, undefined, 3)` is
  ₹1.245Cr. Axis ticks, which pass no third argument, are unchanged.
- `fixed` writes a number in the locale's grouping with a fixed count of
  decimals, 24,312.45 or `fixed(46.2, 1)` 46.2, and `multiple` writes a
  ratio, 2.4×; both come from `useFormat()`, so a page needs neither
  `toFixed` nor its own `Intl.NumberFormat`.

- `MetricStrip` takes `variant="lead"` for a page about one number, such as
  a portfolio's worth or a share's price: the first figure set large in the
  text colour with no box, its change and a muted line under it, and up to
  two supporting figures beside it. Its size follows the strip's width, so
  ₹12,45,23,800.50 fits a 390px phone. One headline per page, lead or
  blocks.

- `Delta` takes `rise="bad"`, and a `MetricStrip` item `rise: "bad"`, for a
  change whose rise is bad news (a cost, a debt, India VIX): a rise shows in
  red and a fall in green, on the icon and on the item's sparkline. The sign
  and the arrow still follow the number.

- **Breaking:** the mono is JetBrains Mono, drawn at 92.3% of the font
  size by `size-adjust` on its faces, in place of M PLUS 1 Code. No font
  size changes; a character is 0.554em wide (6.64px at 12px, was 6px), so
  mono text runs about 11% wider: the catalogue's Products table is 696px
  wide at a 1280px window (was 678) and 563px at 390 (was 525). Where the
  browser rounds each letter to a whole pixel (Chromium on Linux), 13px
  table text stays 7px a letter and the table keeps its width, while 12px
  text goes from 6px to 7px; chart labels are fitted for 7px. JetBrains
  Mono has no rupee sign, so ₹ comes from Geist Mono under the same family,
  a digit wide. To update an app: the families are now
  `"JetBrains Mono Variable"` and `"JetBrains Mono Fallback"` (were
  `"M PLUS 1 Code Variable"` and `"M PLUS 1 Code Fallback"`), so a page that
  names them in its own font stack renames them; the stylesheet
  `styles/m-plus-1-code.css` is `styles/jetbrains-mono.css` (the theme
  imports it); an app that writes its own preload tags preloads
  `jetbrains-mono-latin-wght-normal.woff2` and
  `geist-mono-latin-ext-wght-normal.woff2` in place of the two
  `m-plus-1-code-*` files; and `siyahi-shots --font` defaults to
  `JetBrains Mono`, `siyahi-cls --font` to `JetBrains Mono Variable`.
  `preloadFonts()` picks the new files by itself.

- `TimeSeriesChart`'s event notes keep clear of the line: each note's text
  sits above everything drawn under its whole width, inside the plot and
  under the legend, centred on its arrow or leaning to the lower side, with a
  hairline down to the arrow when it is lifted. Notes that would crowd stack;
  one with no room keeps its arrow and is written out under the chart with
  its date. They were the library's markers, centred over the point, so a
  rising line struck their text, neighbours ran into each other and the
  plot's edges cut them.
- A `TimeSeriesChart` pane takes `tickFormat` for its axis ticks, apart from
  `format`, which still writes the legend and the latest value's tag: a
  price's axis in whole rupees (₹2,600) and its legend to the paisa
  (₹2,418.65). Left out, the ticks use `format`, as before.
- A `TimeSeriesChart` pane takes `minHeight`, the least a pane without a
  `height` may be. A page's leading price chart sets 360, so on a phone it
  is 360px tall where its width gave it 240, and on a wider screen it
  still follows its width (DESIGN.md, Density).
- The catalogue has a Pages section of whole app pages built only from the
  package, to read as a design: the market after the close
  (`#/pages/market-close`, `agents/examples/market-day.tsx`), one person's
  portfolio (`#/pages/portfolio`, `agents/examples/portfolio-page.tsx`) and
  one share over five years (`#/pages/instrument`,
  `agents/examples/instrument-page.tsx`). Every company and figure in them is
  made up; the indices are real names.
- A `DataTable` whose search or filters leave no row says "No row matches
  the search" (or the filters) with a Reset filters button, and one with no
  data says "No rows to show", where it drew its headers over a blank body.
  A page's own `DataTableEmptyBody` still takes its place, and should, to
  say why a table is empty. `DataTableResetFilters` is the button, also at
  the end of `DataTableActiveFilters`.
- A chart card's tooltip sits centred on the hovered category and clear of
  the marks it spans: above columns and lines, below them where there is no
  room above, right of sideways bars, inside the plot. Beside the cursor it
  covered the next category's marks, the ones a reader compares.
- A phone layout for `DataTable` rows: `dataTableDetailsColumn()` adds a
  first column that, while columns are hidden to fit, opens a row on them as
  label and value pairs. It is gone on a wide table and once the reader picks
  All columns, which stays the way to the whole grid.
- A table is as wide as its columns, up to its block, instead of always
  filling it, so a figure sits by its label. A data table's frame hugs it
  too, and its toolbar and frozen columns still follow the room its block
  gives it. A page sets `--table-width: 100%` on a card to fill the block.
- `DataTablePagination`, niko-table's pagination, pages a large table: a
  page size picker, the rows shown ("1–10 of 240 rows", in the locale's
  grouping) and the page number with previous and next. It pages the sorted,
  filtered rows, and a new search or filter goes back to the first page.
- `DataTableActiveFilters` shows what a table's search and filters are set
  to, a removable chip per value, and "Reset filters", on its own line in
  the toolbar after `DataTableRowCount`. It reads the faceted filters'
  state, so a page keeps one filter model.
- Option labels the faceted filter works out from the data are in sentence
  case: "Out for delivery", where it wrote "Out For Delivery".
- `BlockState` says what a chart, table or list shows in place of its
  data: nothing to show (neutral) or data that failed to load
  (`tone="negative"`, a red wash with an icon, read out as an alert), each
  with a title, a line on what to do and an optional action. It goes in a
  chart card's `placeholder`, inside `DataTableEmptyBody`, or in place of a
  list. `WaterfallChartCard`'s note on a step with no figure is one.
- `Treemap` writes out under the map each tile too small for its name and
  change ("Too small to label: Kochi +58.0%, Guwahati —"), so a phone, which
  has no hover, can read every tile. `ScatterChart`'s gridlines are solid
  hairlines, as every other chart's are; its quadrant lines stay dashed.

- `TimeSeriesChart` writes no price-axis tick that a series' latest value or
  a level would cover with its tag, writes the dates at the data's first and
  last points whole, where "Dec" read "ec", and writes a day's tick with its
  month, "3 Mar", so a day the axis labels where its month's first was
  crowded out still names the month. Panning stops at the first and last
  points. `TimeSeriesChartCard` credits TradingView with its link under the
  chart alone; the logo no longer covers the bottom pane's lines.
- `dateTime` (and `useFormat().dateTime`) writes a date, "20 Oct 2026", or
  any Intl date format, and every date the formatters and the TradingView
  charts write shortens September to "Sep", as `en-IN` would write "Sept".

- Chart cards take `syncId`: charts on a page given the same id mark the
  hovered month or category together, matched by its value, so a dashboard
  of charts over one axis reads as one. `BarChartCard`, `AreaChartCard`,
  `LineChartCard` and `DrawdownChartCard` take it; charts over different
  axes never share one.
- `LineChartCard`, `AreaChartCard` and `BarChartCard`'s `lines` draw in on
  the first draw only. A resize or new data redraws them at once: a line no
  longer stops short of its end dot for a second, and the end dots no longer
  fade in again.
- `BarChartCard` takes `lines`: series drawn as lines over the bars, such
  as each series' moving average, on card-coloured halos. They count on the
  value axis without joining a stack, and the tooltip and legend key them
  with a short stroke instead of a square. A selection fades only the bars.
- **Breaking:** `PriceChart` is gone; `TimeSeriesChartCard` with one pane and
  an `area` series replaces it. The two TradingView charts were one job.
- `TimeSeriesChartCard` is `TimeSeriesChart` as a chart card: `title`,
  `description`, `action`, `stale`, `placeholder` and `footer` as on the
  other chart cards, `rangeToggle` for 1M, 6M, 1Y and All buttons (`range`
  picks the first), `yScaleToggle` for Linear and Log on the first pane, and
  the TradingView credit link written under the chart.
- `TimeSeriesChart` draws more than lines: a series' `type` is `line`,
  `area`, `histogram` (volume bars), `baseline` (the gain colour above a
  base, the loss colour below) or `candlestick` (open, high, low, close).
  A time may be a moment in seconds, shown in the provider's time zone, so
  intraday series work. A `null` value is a gap in the line. An event takes
  a `pane` and lands on the last point at or before its time. A pane's
  `height` may be left out, and then follows the chart's width.
- `TimeSeriesChart` keeps the reader's zoom when its data changes: new data
  in the same panes updates the chart in place, where any new `panes` array
  used to redraw it, so `useMemo` is no longer needed. A resized card keeps
  the dates it showed. The crosshair's labels take theme colours. A vertical
  swipe on a phone scrolls the page, except on the price axis, where it
  stretches the scale (a double tap there fits it again); the wheel scrolls
  the page until the reader clicks into the chart. `aria-label` names the chart. A chart
  drawn before the page's font loads redraws and measures its labels again
  when the font arrives.
- Agent guidance and DESIGN.md send dates and times a reader explores to
  `TimeSeriesChartCard`; months, categories, bars, stacks and forecasts stay
  with the Recharts cards.

- `TimeSeriesChart` stacks several daily series in panes on one time axis,
  TradingView style, for a price and the measures read against it: each
  pane takes its own height, lines, dashed `levels` (zero, 50%) and
  `format`; `events` mark dates over the first pane. Panning, zoom and the
  crosshair move every pane together, and each pane's legend gives every
  line's value at the crosshair's date, or its latest. It follows the scheme
  and `data-theme` as `PriceChart` does, through one shared helper.
  `PriceChart`'s gridlines are now solid, as DESIGN.md has them, and its
  axis drops a tick label that the plot's edge would cut.

- `data-theme="light"` or `data-theme="dark"` on `<html>` overrides the
  device's scheme: tokens, native controls and `PriceChart` follow it, so a
  page framed by a host such as a Claude artifact takes the host's choice.
  An app's own toggle sets the attribute instead of overriding the `dark`
  variant with a `.dark` class. The siyahi skill names Claude artifacts as a
  host for a built page.

- Standalone-page guidance builds and checks HTML in the page project before
  uploading it to a host. The host's dependencies no longer select the page's
  Siyahi version. The lint setup includes React correctness checks.

- Denser terminal pages: the mono is M PLUS 1 Code (6px a character at
  12px, Geist Mono's 7; 20KB, every weight) in place of Geist Mono, with a
  metric-matched fallback and preload. Tables set 13px text, 24px heads and
  2px by 6px cells; a `PanelGrid` parts blocks 16px across and 12px down;
  `MetricStrip` figures sit 16px apart at `text-lg`; an open card's parts sit
  12px apart. Chart label and tick widths are sized for the new mono.
- `MetricStrip` takes `variant="blocks"`: a page's headline of two to four
  figures, each on a solid block (a new `--headline` orange, the text colour,
  a `--headline-muted` grey), touching, with a large value in the block's
  ink, no sparkline and no tone. The contrast check scores both blocks' ink.
- **Breaking (look):** Siyahi reads as a terminal. The page is set in Geist
  Mono, with Geist for sentences (paragraphs, quotes, descriptions); labels over data (table heads, sidebar group labels, menu
  group labels) are small muted capitals. The accent is terminal amber
  (`--link`, the eyebrow, panel numbers, the selected sidebar item, the
  `accent` Callout's tint), and `--warning` moves to yellow so caution stays
  apart from it. Charts keep their palette. `PageHeader`'s line and
  `Callout`'s body carry `-description` slots so they read in sans.
- **Breaking:** the theme sets tokens, not component looks. Stock components
  keep shadcn's shape and states; the theme restyles one only to fix a
  measured problem (contrast, clipping, touch targets, density). Gone: mono
  capital labels on table heads, fields, menus and sidebar groups; ledger
  table type (text-colour head rule, medium first column, mono figures,
  double-ruled total); flush toggle groups; the copy button's own row; recoloured popover and tooltip
  edges; squaring of fully rounded parts (`--radius` stays 0). Kept: the
  selected toggle and pill tab filled in the text colour, compact table and
  sidebar rows, focus, invalid fields, touch targets, number
  columns right-aligned, no shadows.
- **Breaking:** one surface. `SiyahiProvider`'s `surface`, the `Surface` type
  and `useSurface` are gone: a card is always open, and `--card` is the page
  colour in both schemes. The contrast check scores the page and a popover.
- **Breaking:** the `ruled` surface is gone and `open` is the default: a
  card has no fill, ring, padding or rule, and space parts the blocks (24px
  across, 16px down in a `PanelGrid`). `surface` is `"open" | "card"`. Inside
  an open card `--card` is the page colour, so chart halos, dot rings, bar
  tints, washes and sticky table cells match the canvas; the contrast check
  now mixes tints into the canvas too, and light `--chart-4` is a step darker
  to keep 3:1 there.
- **Breaking:** `SectionCards` is gone; `MetricStrip` is the one row of
  figures. It has no box or rules, keeps each figure's text in line, draws
  every sparkline under its figure on one baseline, and takes SectionCards'
  picker (`selected`, `onSelect`, `disabled`) and `stale`. A tile's `badge`
  becomes `change`, and `headline` and `detail` become `note`.
- Density: a `PanelGrid` of 2 takes a third block across from a 140rem grid
  and a grid of 2 or 3 a fourth from 180rem, when it holds that many. A chart
  card's or scatter chart's `height` is optional: left out, it is 45% of the
  chart's width, from 240px to 420px.

- Every shadcn component, unedited: alert dialog, aspect ratio, button group,
  carousel, checkbox, combobox, direction, drawer, empty, hover card, input
  OTP, item, kbd, menubar, native select, navigation menu, pagination, radio
  group, resizable, spinner, switch, toast, and the chat set (attachment,
  bubble, marker, message, message scroller, questionnaire, trace). `cn` is
  exported.
- The look is global, so a component needs no styling of its own: every
  shadow size is transparent (nothing casts a shadow, Siyahi's scatter
  tooltip included), stock shadcn's faint `ring-foreground/10` edge takes the
  card's hairline, every element and its `::before`/`::after` are square
  except what is round by nature (avatar, radio, status dot, spinner), faded
  muted text reads at the muted colour, and any `input`, `textarea` or
  `select` takes the field's focus edge and invalid wash. **Breaking** for a
  page that relied on a rounding class for its own round element: mark it
  `data-slot="status-dot"` or draw it in SVG.

- **Breaking:** the hand-written HTML report path is gone: `report.css`,
  `agents/report-rules.json`, the manifest's `report` and `reportRules`, the
  catalogue's Reports page and `siyahi-shots --report`. A page meant to be
  hosted as one file is a React page built with `siyahi-page`, so it gets the
  components, the lint rules and Geist. `@siyahi/tools/theme`, which only the
  report generator imported, is no longer exported.

- `@siyahi/tools` builds one page into one file: `siyahi-page page.tsx`
  writes a self-contained HTML file (scripts, styles and fonts inline) that
  any static host can serve. The page may sit in a scratch folder; its
  packages resolve from the project the command runs in, and the page sits in
  the catalogue's frame (a centred `<main>`, 16px gutter, 32px from 768px).
  `buildPage()` from `@siyahi/tools/page` does the same and returns the HTML. The build fails on a page that
  builds to more than one file (a Web Worker). `siyahi-shots page.tsx` builds the page that way and
  shoots the result.

- The look reaches the last parts. A menu, a select's list, a popover, a
  dialog, a sheet and a chart's tooltip lie flat: no drop shadow, edged in the
  card's hairline. Heatmap cells and swatches (`blockRadius` now defaults to
  0), treemap tiles, a slider's track and thumb, a scroll area's and a data
  table's scrollbar thumb, `RangePosition`'s thumb, a sort-order badge, the
  sidebar's current-page mark and the chart tooltip's and legend's colour
  chips are square; a signed calendar's loss days stay round. A group's label
  in a menu, a select or the command palette is set in small mono capitals,
  and a selected pill tab drops its shadow. The data table's filter chip has a
  solid hairline. `NavUser`'s account header is a plain block, not a
  `DropdownMenuLabel`, so it keeps its sans face.

- Charts: `LineChartCard` and overlapping `AreaChartCard` series are named at
  their line ends (a legend below on a card under 400px wide or where names
  would take over 30% of it or not fit its height). Series in
  `var(--muted-foreground)` draw first in grey and are named in muted text with
  no square; in the legend each grey name is a button that raises its line in
  the text colour.
  New `forecastFrom` dashes the lines from a point over a hatched FORECAST band
  with hollow end dots; new `today` draws a 1px rule in the link colour.
  Overlapping areas have no fill (they had a gradient on the first series); a
  stack's bands are a flat 25% tint. Gridlines are solid. Every bar,
  `HistogramChart`'s and `WaterfallChart`'s totals included, is a tint
  inside a 1px edge of its colour, square, fading in rather than growing; a
  selection dims the others to a 10% tint (was a 55% mix). Lines draw in over
  1.3s, a stack's fills revealed with them, then the names fade in; reduced
  motion shows all at once. Names at the line ends need every line to end on
  the plot's right edge; otherwise the legend stays. A forecast's dashed lines and its labels sit on card-coloured
  halos over the hatching.
- Every bar's tint is 50% of its colour (the theme's new `--bar-tint`), was
  25% since next.30: at 25% a stacked segment of 2–3% was two edge lines with
  no colour between them, the palest bars sat at 1.3:1 against the card, and
  dark bars were dim. `siyahi-contrast` holds every bar colour's tint at 1.5:1
  against the card and each slot's against the next slot's.
- Stale data: `stale` (since when, such as "3 Nov") on any chart card and on a
  `SectionCards` item greys the block and draws its chart or sparkline at 65%,
  mutes a tile's figure and badge, and shows a boxed "Stale · 3 Nov" note; `StaleNote` is exported for
  other blocks.
- The value axis of `LineChartCard`, `AreaChartCard`, `BarChartCard`,
  `HistogramChart` and `WaterfallChart` ends on the round tick just past the
  data when the page gives no `yDomain` or `yTicks`: a 46,800 peak ends at
  50,000 by 10,000s, where Recharts kept five ticks and ran on to 80,000. A
  stack's axis covers its totals. Bars and stacks reach zero; lines and
  overlapping areas no longer do, so they fill the plot.

- Tables are dense: compact rows, a 1px rule in the text colour under the
  column heads (on a data table's sticky header too), the first column in
  medium weight, and figures (a cell marked `data-numeric`, and a `Delta` in a
  cell) in the mono face. Mark a plain table's figure cells and their heads
  `data-numeric` instead of `className="text-right"`; the attribute
  right-aligns them.
- Forms: shadcn's `Field`, `FieldLabel`, `FieldDescription`, `FieldError` (and
  `Label`) ship in the package. A `FieldLabel` above its control is small
  muted mono capitals. An invalid field keeps its red edge and takes a faint red
  wash (`--field-wash`, 8% in light, 12% in dark).
- Focus is in the text colour, not indigo: `--ring` and `--sidebar-ring` are
  the text colour, and focus is drawn inside every control, so no neighbour or
  clipping box covers it: a 2px ring in the text colour on its edge with a 2px
  ring of the page colour inside it, on any fill (shadcn's half-strength halo
  fell under 3:1 beside a hovered button). A field shows it as its own 2px
  edge, an input group and the command search round the whole group; a
  heatmap cell, treemap tile or scatter point as a dashed stroke, apart from a
  picked one's solid stroke. Indigo is links, the selected sidebar item, the
  first chart series and the accent callout.
- The sidebar has compact rows and mono capital group labels; a
  non-collapsible sidebar gets the page-side hairline a collapsible one already
  has.
- Nothing a component lifts inside itself can sit over, or take a tap from, a
  page's sticky header or section strip: a `SectionCards` picker tile's button,
  an avatar's badge, a calendar's days, a focused toggle and a price chart's
  layers now rank only inside their component.

- A code block's copy button sits in a header row, never floating over the
  code: it no longer covers the end of a line or paints over a sticky section
  strip (`PageToc`) on a phone. Put `CodeBlockActions` in a `CodeBlockHeader`;
  one written straight in the block now takes a row of its own above the code
  too, always shown.

- Siyahi's own look replaces stock shadcn's. Every corner is square
  (`--radius` is 0) and hairlines are a step firmer (`--border` is the text
  colour at 18% in light, white at 20% in dark). `surface="ruled"` is the
  default again (it was `card`), and is ruled on white: blocks, tiles and a
  `MetricStrip`'s figures are filled with the card colour and parted by
  hairlines, with rules above and below each group and none on the sides; a
  card standing alone takes the same rules above and below itself; a short
  last row ends in a blank cell ruled off like the rest; and a stat tile keeps
  its footer's rule and band. `surface="card"` is tight square cards, for a
  page of separate blocks: filled, a hairline ring, no shadow, 8px apart in
  `PanelGrid` and `SectionCards`. The rounded, shadowed card and the unfilled
  ruled page are gone.
- Labels over figures are small monospaced capitals: `SectionCards` labels and
  footer lines, `MetricStrip` labels and every table's column heads (a new
  `text-2xs` size, 11px). A `TableFooter` total sits between a rule and a
  double rule, with no band. `PanelGrid` numbers its blocks' titles 01, 02 in
  the mono face and link colour. A `ToggleGroup`'s items sit flush and share
  borders.
- `PageHeader` is a compact masthead: a small mark and eyebrow, the title, one
  muted line (`lead` then `detail`), the actions at the right and a hairline
  under it, in place of the large hero card. Props are unchanged; `mark` is
  now a small icon before the eyebrow instead of a faint watermark.
  It was `PageHero` (slot `page-hero`) in the 0.1.9-next prereleases and is
  renamed with no alias: import `PageHeader` and select `[data-slot="page-header"]`.
- Exceptions are marked by the page: `tone: "negative" | "warning"` on a
  `SectionCards` item, or `data-tone` on a `TableRow`, takes a faint wash of
  the colour (`--wash`, 7% in light, 12% in dark) and a tile an outline of it.
  The contrast check scores text, icons and badge dots on both washes, and a
  `Pair`'s `bg` may now list fills laid one over another.
- A data table and a `MetricStrip` take the same tones. `getRowTone` on
  `DataTableBody` returns `"negative"`, `"warning"` or `undefined` for each
  row, such as `(h) => (h.flag === "DEEP_LOSS" ? "negative" : undefined)`;
  the row is washed as a `TableRow` with `data-tone` is, its pinned cell
  included. `tone` on a `MetricStripItem` washes that figure and outlines it on
  the hairlines around it, as a `SectionCards` tile's tone does.
- Every optional prop the package declares takes `undefined` too
  (`tone?: "negative" | "warning" | undefined`), so a page compiled with
  `exactOptionalPropertyTypes` can write `tone: loss ? "negative" : undefined`
  instead of `...(loss && { tone: "negative" })`. That holds for what a
  component inherits too: `SiyahiProvider`'s `locale` settings,
  `DataTableRoot`'s TanStack table options and `AppSidebar`'s `Sidebar` props.
  shadcn core components' own optional props and TanStack's column
  definitions are unchanged. `@siyahi/tools/lint` has a new rule for a
  library's own types, `siyahi/optional-accepts-undefined`, not in
  `recommended`.
- `SiyahiProvider` keeps the default for a `locale` setting passed as
  `undefined` (`{ currency: undefined }` set the currency to undefined).
- `TargetRows` wraps a long label or detail onto a second line instead of
  cutting it with an ellipsis, on a phone and in the wide layout's label
  column alike.
- A data table on an open surface paints its pinned cells and sticky header in
  the page colour, not the card's, which drew a stripe down the pinned column
  there (in dark mode most). The theme sets `--table-fill`, the colour under
  the table, for both.
- A data table's sorted column head carries `aria-sort` (`"ascending"` or
  `"descending"`), so a screen reader reads the sort order from the table, not
  only from the sort button's name; an unsorted head has none. Under a sort by
  more than one column, only the first column's head carries it.
- `PanelGrid columns={3}` goes three across from 42rem, as `2` goes two
  across, so three short blocks sit side by side in a reading column (an
  article's 55rem). It went two across at 42rem and three only from 64rem,
  leaving 2 + 1 in such a column.

- Charts offer their own Linear and Log buttons. `xScaleToggle` and
  `yScaleToggle` on `ScatterChartCard`, and `yScaleToggle` on `LineChartCard`
  and `AreaChartCard`, put a small outline toggle in the card's header after
  any `action`, named "<axis label> scale". `xScale` and the new `yScale` set
  which is selected first; the reader's pick then holds. With a toggle on
  both scatter axes, each pair shows its axis label. Ticks, the quadrant
  split, the names beside the dots and the zero line follow a switch; on log a
  value axis ticks at 1, 2 and 5, each in its own unit (₹20,000, ₹1L, ₹5Cr),
  inside a fixed `yDomain` when one is given. `BarChartCard` has no scale:
  bars start at zero.
- Log draws an axis only when every value on it, and a fixed `yDomain`, is
  above zero. Otherwise the axis is linear and Log is disabled with the
  reason shown beside it; stacked areas, which add up from zero, never take
  Log. On
  `ScatterChartCard` a point at or under zero with `xScale="log"` used to be
  left out; the axis is now linear and the point drawn.
- `ScatterChartCard`: a linear x axis ticks in round steps of 1, 2, 2.5 or 5,
  as the y axis does, from the step at or below the smallest value. Shares of
  0.4% to 14.7% read 0%, 5%, 10%, 15% (were 0.5%, 5.5%, 10.5%, 14.7%).
- `ScatterChartCard` places point and corner names by Geist's widths however
  late Geist loads. A width measured in the fallback before Geist arrived was
  cached for the page's life, so names were drawn in Geist up to 8px short of
  their place; the card now measures the names again after each font load and
  draws again when their widths change. A chart whose text a font load leaves
  unchanged does not redraw, so its end dots do not fade in again.
- `WeekdayHeatmap` outlines a hovered, highlighted or keyboard-focused cell
  instead of fading it, as CalendarHeatmap and StatusHeatmap do, and a
  focused cell's ring now draws, also on the picked cell.
- The heat steps are theme tokens, `--heat-1` to `--heat-5`, light and dark
  apart, read by Treemap, ChangeGrid, a signed CalendarHeatmap and the
  contrast check alike (they were typed into `lib/heat.ts` and the checker
  separately). The Foundations page draws them from the tokens, so it shows
  dark mode's own steps. CONTRIBUTING has a "Changing the palette" section.
- New: `HistogramChartCard` counts raw values in buckets of one round width,
  such as response times by 50 ms, and marks the median or a high percentile
  (`marks`), with each exact value written under the chart; marks that share a
  bucket share one line and name. Every chart card's reference lines now sit on
  a card-coloured band, so they stay traceable across bars and areas.
- New: `DrawdownChartCard` shows how far a level sits below the highest it had
  reached, such as a fund's or a cash balance's fall from its peak: the area
  hangs from zero in the loss colour and a dashed line names the deepest fall.
  The page gives the levels; the card keeps the running peak.
  Every chart card's reference-line labels now carry a card-coloured halo, so
  they read over a bar or an area they cross.
- `CalendarHeatmap` takes `signed` (and `range`): each day is green or red by
  its sign, deeper the larger it is, on the same heat steps as Treemap and
  ChangeGrid, inside a full-colour edge, a loss round and a gain square, so
  the sign never rests on colour alone; the legend shows those shapes and,
  given a `valueFormatter`, where the deepest step sits. For a daily profit or
  loss. Hovering, highlighting or focusing a day outlines it instead of fading
  it, and a focused day's ring now draws. Every heat scale treats NaN and
  Infinity as no figure.
- `ScatterChartCard` takes a `size` per point, which sets the dot's area (the
  largest drawn first, as a faint tint inside a full edge, so overlaps show
  through), and `quadrants`, dashed lines at an x and a y value with a name in
  each corner. Names beside dots now keep clear of a big dot's whole area and of
  the corner names.
- `ScatterChartCard`: each item as a dot by two measures, such as size against
  growth, for many items where a treemap's boxes get too small to name. Every
  dot takes one colour, since categories stay neutral. An x axis can be log,
  ticked at 1, 2 and 5. The leading points' names sit beside their dots wherever
  they cover no other name or dot, measured in the page's font at its size. The
  tooltip lists the page's rows, which a screen reader also hears. A tap, Enter
  or Space rings a dot (`selected`, `onSelect`), and the arrow keys walk the
  dots. A point with a null y is not drawn.
- New: `SlopeChart` draws each item as a line from a value on the left to one
  on the right, such as share of sales last year and this, or a store's mix
  against the region's. Lines are grey and `highlighted` ones take `--chart-1`;
  names sit on the left, values at both ends, nudged apart so none overlap; a
  screen reader hears each item's two values. Treemap's label fitting moves to
  `lib/fit-text.ts`, shared with SlopeChart.
- New: `ChangeGrid` lays out signed changes rows by columns, such as sales
  growth by month and year or profit by store and quarter: every cell writes
  its figure with its sign on the Treemap's heat tint, `null` months are muted
  `—`, an optional total column, and row labels that stay in view while a phone
  scrolls. The heat scale moves from `lib/treemap.ts` to `lib/heat.ts`; the
  contrast check adds text on a muted (no change) cell.
- New: `WaterfallChartCard` bridges a running total step by step, such as a
  year's profit month by month or revenue from last year to this by store.
  Rises and falls are tinted green and red inside a full edge, totals are solid
  `--chart-1`, and a dashed line carries each level to the next bar.
  `horizontal` lays it sideways for long names. The band behind a hovered
  category on every chart card is now 40% `--muted` (light `--chart-2` and
  `--chart-4` bars were 2.9:1 against the full band), and a chart card's legend
  wraps on a phone instead of running five series' names past the card.
- `StatusHeatmap` fills a degraded day only in the lower half of its bar,
  over the healthy grey, in the strip and the legend, so degraded and critical
  days differ by shape and not only by hue (amber and red are about 1.4:1
  apart). The bar keeps its full height and tap target.
  A healthy day's faint grey sits inside a solid outline in the field-edge
  colour (3:1 on the card, where the grey alone is 1.5:1), and a day with no
  data is hollow inside a dashed one, unless the page colours that state.
  The legend wraps, so its four states fit a 320 px phone.
- `StatusHeatmap` draws a healthy day at 30% grey (was 40%), so a degraded
  day's amber reaches 3:1 against it in light mode (was 2.7:1). The contrast
  check now covers degraded and critical days against a healthy one.
  Hovering, highlighting or focusing a day outlines it (the text colour, or
  the focus ring's for the keyboard) instead of fading it, which had dropped a
  degraded day under 3:1; a focused day's ring now draws at all.
- `Delta` sits on the text's baseline again: its icon had lifted the line and
  made table rows taller. A button rendered as a popover or menu trigger keeps
  the faint button edge in dark mode instead of the field edge.
- `StatusAlert` replaces `WarningAlert` (rename `<WarningAlert>` to
  `<StatusAlert tone="warning">`): every notice tints the whole card in its
  tone, so an error reads like a warning, only red, with title and description
  in the text colours. `StatusBadge` marks a state (Paid, Pending, Failed) with
  its tone's wash and a coloured dot. Both share Callout's tones (`lib/tone.ts`);
  the contrast check covers each tone's icon and dot on its wash.
- `Delta` writes its figure in the text colour with a `+` or `−` sign, and only a
  small trend icon is green or red (was a coloured ▲/▼ and coloured figure).
  Treemap labels and its legend use the sign too.
- Contrast fixes from a measured light and dark review (WCAG 1.4.3 text 4.5:1,
  1.4.11 marks 3:1):
  - Focus is visible wherever the ring was the only sign of it: toggles, a
    calendar day and a scroll area take an opaque `--ring`; the slider's thumb
    now shows its hidden input's keyboard focus (it showed none); a destructive
    control focuses, and an invalid field is edged, in the full destructive red.
  - `--destructive` is its own colour, deeper than the loss red `--negative`:
    light `oklch(0.49 0.19 27.325)`, dark `oklch(0.8 0.1 22.216)`, so a delete
    button's label reaches 4.5:1 on its tint and on hover.
  - Light `--muted-foreground` is `oklch(0.51 0 0)` (was `0.556`), 4.5:1 on the
    muted fill and every Callout, WarningAlert and Quote wash.
  - `--input` is a field's edge at 3:1: light `oklch(0.64 0 0)`, dark
    `oklch(0.62 0 0)` (was a faint grey and 15% white). Inputs, textareas,
    selects, input groups and the command search take it; buttons, toggles and
    code blocks keep the faint `--border` outline. The command search gets the
    muted placeholder and a muted fill. A slider's track is outlined in it.
  - A selected pill tab fills with the foreground, as a selected toggle does.
  - A chart bar dimmed by a selection, and a DistributionBar segment faded by
    `highlighted`, keep a full-colour outline and fade only inside.
  - Dark `--positive` is `oklch(0.69 0.16 151.711)` (was `0.74`), so a
    treemap's deepest green tile keeps its label at 4.5:1. Light `--chart-4`
    is `oklch(0.65 0.11 235)`, 3:1 on the canvas as well as the card.
  - Meaning colours sit inside sRGB: light positive, negative and warning and
    dark negative, warning and link lose a little chroma.
  - `siyahi-contrast` checks 160 pairs (was 64): every pair on the canvas and
    the card, translucent tints blended over them, the tints above, field
    edges, the focus ring, selected tabs, treemap heat steps, and every colour's
    gamut.
- Corners are shadcn's "small" radius, `--radius: 0.45rem` (was `0.625rem`):
  cards round at 10px (was 14px), buttons and inputs at 7px (was 10px).
- Lint: `siyahi/no-restyle` (shadcn's `no-restyle`) rejects classes that change
  a component's spacing, colour, shape or type; pages may only place it. Add
  `"siyahi/no-restyle": "error"` to an app's oxlint rules. The catalogue's
  examples now style plain wrappers instead of the components.
- The catalogue reads as a design system for any data-heavy app: its examples,
  captions and rules use sales, traffic, uptime, budgets, orders and support
  tickets instead of one stock portfolio. `DESIGN.md` names a team, a region or
  a product line as its neutral categories. The example `chart-bar-sectors` is
  now `chart-bar-teams`.
- Design review batch (#57), from ten rounds of independent design reviews:
  - Tables fit their width: columns marked `meta.compact` stay and the rest
    hide from the right behind `DataTableCompactColumnsToggle` ("All columns
    (+N)"), read from `useDataTable().compactColumns`. Number columns
    right-align; the pinned column is a hairline; a sideways-scrolling table
    fades at its edge.
  - Charts write every axis tick in the largest tick's unit (₹1.6L to ₹0.4L,
    not ₹80,000 halfway up) and step ticks by 1, 2, 2.5 or 5 x 10^n.
    `yTickFormatter` now receives the axis scale as a second argument, which
    `moneyCompact` uses. Gain and loss bars are a tint inside a full-colour
    edge; area fills fade to the axis; lines and areas end in a dot on the
    latest value; sparklines draw their run grey and ink only the last step.
  - Theme: an ink-indigo accent placed on links, focus, the selected sidebar
    item and `chart-1`; the dark chart palette keeps indigo saturated; dark
    muted text is a step brighter. The default surface is `card`.
  - New: `ChangeBar` with `DataTableFootnote`, `TargetRows`, `RangePosition`,
    `PageHeader`, `PageToc`, `WarningAlert`, `Callout` and `Quote`,
    `defaultSidebarOpen`. A warning or callout is tinted across the whole box;
    the skill rules out one-sided coloured edges.
  - Heatmap blocks take `selected` (a ring and `aria-pressed`) and fill their
    card with a unit legend. Treemap hides labels that do not fit, and reports
    `onHover` only for a mouse, so a tap selects instead of opening a hover
    card. BarList labels sit on a full-width track.
  - The catalogue indexes each category as family cards with live previews;
    each family page leads with its example, then the import line, a props
    table and rules. Cmd/Ctrl+K searches it.

- `AppSidebar` reaches the bottom of the screen on a phone in landscape. Core
  sized the fixed sidebar with `h-svh`, the height with the browser's bars
  shown, so it stopped short once Safari hid them; it now passes `h-auto` and
  lets `inset-y-0` size it. Shipped in `0.1.9-next.20`.
- The compact table-filter example keeps search on its own full-width row on
  phones, leaving room to type beside the secondary filter controls.
- The public `siyahi` skill guides agents through the installed package's
  generated component index and catalogue examples. The package ships those
  examples and the report layout rules, so discovery needs no local checkout.
- Ruled `PanelGrid` clips its edge hairlines without trapping sticky children;
  a detail card beside a long list can stick while the page scrolls.
- All series chart cards accept category `xTicks` typed to `xKey`: label selected
  categories while keeping every row plotted and available in the tooltip.
- `siyahi-shots` ignores intentionally clipped, aria-hidden form controls such as
  Base UI Select inputs, while still checking visible controls and descendants.

- Table filter dropdowns grow to fit full option names, stay within the viewport,
  and wrap long labels while keeping checkboxes and counts visible.
- Bar charts select the entire highlighted category area, including zero-height bars.

Page parts that dash and The Book built for themselves. Published as
`0.1.9-next.<n>` pre-releases.

- `CodeBlock`, `CodeBlockHeader`, `CodeBlockTitle`, `CodeBlockActions`,
  `CodeBlockCopyButton`, `CodeBlockContent`, `CodeBlockLine` and
  `CodeBlockFooter`: shadcn's core code block, as the CLI wrote it. A copy
  button sits in the header beside a title, or alone at the top right, shown on
  hover (always on a touch screen). Long lines scroll sideways; `wrap` breaks
  them. No syntax highlighting: the shiki hook shadcn offers with it is left
  out, since no page highlights and its GitHub themes bring colours from
  outside the theme.
- `DataTableSearchFilter`: niko-table's search across columns, from its
  registry, with a `label` prop for the field's accessible name.
- `DataTableSortHeader`: a column header that sorts on one click, largest (or
  Z) first, then the other way; its title defaults to the column's
  `meta.label`. It turns on the table's sorting itself, like niko-table's own
  sort components.
- `DataTableRowCount`: how many rows the filters leave, "12 of 48", or
  "48 positions" when they leave all. `total` covers data the page narrowed
  before the table.
- `SectionCards` takes `selected` and `onSelect`: each tile becomes a button
  with `aria-pressed`, and the picked one takes a primary ring, in dark mode
  too.
- `ToneProgress`: Progress with its bar in `--positive` or `--negative`.
- `TreemapLegend`: the Treemap's colour scale, five steps each way and no
  change, drawn from the same formula as the tiles, each swatch naming its span.
- `PageSection` (rule, eyebrow, h2, muted lead, action), `PageSubheading` (h3),
  `DataList` with `DataListItem` (label and value pairs) and `InlineCode`.
- `count` in the formatters and `useFormat()`: a whole number with the
  locale's grouping, `1,53,110`.
- The catalogue's code samples are code blocks with a copy button, and a new
  Page layout page shows the page parts.
- The chart cards cover what the Dell page and The Book still drew with raw
  Recharts:
  - `footer`, lines under the chart in the card's footer.
  - `placeholder`, shown in the plot's place, at its height, while data loads
    or after it failed.
  - `referenceLines`, labelled limits (a `y`, dashed) and events (an `x`,
    solid), with an `emphasis` and a label corner.
  - `xDomain` and `xTicks` on the line and area cards: a numeric x axis, so a
    mark can sit between samples.
  - `xTooltipFormatter`, a tooltip heading fuller than the tick.
  - `yDomain` and `yTicks`, a fixed value axis such as 0 to 100%.
  - `curve: "linear"` on the line and area cards, for measured samples.
  - `xLabel` and `yLabel`, axis titles.
  - `xTickDetail`, a second line under each x tick from its row.
  - `var(--positive)` and `var(--negative)` as series colours, and a series'
    `negativeColor` for its bars below zero.
  - `selected` and `onSelect` on `BarChartCard`: a click on a bar picks its
    category and fades the rest.
  - `horizontal` on `BarChartCard`: bars sideways, categories down the left.
- `DistributionBar`, from dashboardcn's `distribution-bar`: one stacked bar
  with a legend. `max` (and `min`) fix its scale, a segment below zero stacks
  left of zero, `markers` draw labelled lines at limits, and `highlighted` and
  `onHover` drive a readout.
- `BarList` takes `max`, so two lists share one scale.
- Stacked bar cards stack by sign: money out sits below zero rather than
  hanging from the top of money in.
- Chart ticks take the theme's muted colour. Recharts 3.8 draws tick labels in
  a layer the core chart's muted-tick rule no longer reaches, so every tick
  was Recharts' fixed `#666` in light and dark.
- A chart card calls its value formatter with the value alone. Recharts calls
  a tick formatter as `(value, index)`, so `useFormat().pct` read the index as
  its decimals and `count` as its locale.
- A `SectionCards` tile takes `disabled`: in a picker it fades and cannot be
  picked, such as a class with no positions.
- `CopyButton`, from MiniDev's `copy-button`: an outline button with a label,
  such as "Copy all", that reads "Copied" with a check for 2 s.
  `CodeBlockCopyButton` stays the icon-only one inside a code block.
- A chart card draws every tick a page names in `xTicks`, the ones at both ends
  of `xDomain` included: Recharts' default dropped a label it thought would
  overflow, so the Dell page lost its first one. Crowded labels squeeze to
  their column instead, and the plot keeps room on the right for the last.
- A `BarChartCard` series whose bars are all below zero, rows with no value
  aside, shows its `negativeColor` in the legend too, and bar paths no longer
  carry `name="undefined"`.
- A `SectionCards` headline wraps rather than clipping to one line on a phone.
- A `BarChartCard`'s value axis always reaches zero. With no value above zero,
  unstacked, Recharts fitted the axis to the data, so a series of losses hung
  from the smallest one; The Book stacked its one series to get round it.
- The raw Recharts exports (`Area`, `AreaChart`, `Bar`, `BarChart`,
  `CartesianGrid`, `Line`, `LineChart`, `ReferenceLine`, `XAxis`, `YAxis`) are
  gone. Pages draw charts with `BarChartCard`, `AreaChartCard`,
  `LineChartCard` and `DistributionBar`; dash's pages, the Dell page included,
  and The Book moved to them on `0.1.9-next.2` (dash#95, The Book #34). This
  resolves the dated notes under 0.1.8 and, in this section, under 0.1.9. A page
  that still needs a raw part imports `recharts` from its own dependency.
- `NavMain` and `AppSidebar` require an `icon` on every nav item. The sidebar
  collapses to a strip one icon wide, and an item without an icon showed the
  first letters of its title cut off; an app that left one out now fails to
  typecheck instead.
- `Sparkline`, from dashboardcn's `sparkline`: a small line or area chart with
  no axes, in a chart token or a meaning colour. Its hidden value axis fits the
  data, so a run from ₹38L to ₹45L shows its shape instead of a flat line.
- `MetricStrip`, from dashboardcn's `kpi-row-card`: one card holding a row of
  small figures, each with a `Delta` and a sparkline coloured by the change's
  sign. Rules part the tiles; the columns follow the count, two to a row on a
  phone and up to eight on a wide card.
- `DataBar`: a table cell's figure behind a short bar, its length the figure's
  share of the column's largest, in `--chart-1` or by sign. It sits on the
  figure's line, so the row keeps its height.
- A `SectionCards` tile takes `trend`, a small chart such as a `Sparkline`
  between the figure and the footer lines.
- Core components are shadcn's `base-nova` style instead of `base-luma`: the
  flat, compact one. Cards pad 16px (was 24px) with 14px corners and a 1px
  ring, no `shadow-md`, and a footer drawn as a tinted band; table headers are
  `h-10` and cells `p-2`, so a one-line row is 36px (was 44px), the data table
  included; buttons are 32px (`sm` 28px, `lg` 36px, icon 32px) with rounded
  corners instead of pills. The theme, Geist, the chart palette and the
  meaning colours are unchanged. The highlighter hook shadcn adds with the code
  block is left out again, so `shiki` is not a dependency.
- Surfaces: `SiyahiProvider` takes `surface`. `"ruled"`, the default, takes
  the box off every `Card` (fill, corner, ring and the footer band) on the
  page, in dash and The Book too with no change on their side; `"open"` also
  drops its padding, so a block's content sits level with the page's text;
  `"card"` gives Nova's card back. A nested provider sets it for one part of a
  page. A picked `SectionCards` tile keeps its ring on every surface.
- `PanelGrid`: data blocks side by side, one to four across, with a hairline
  between them and a rule above and below on a ruled page, whitespace on an
  open one and a gap between boxes on a card one.
- Dark scheme, for readability: the canvas is `#121212` (was `#0a0a0a`) and
  text `#e5e5e5` (was `#fafafa`), 14.9:1 rather than 19:1, which blurs for
  many readers once the cards' grey no longer sits behind the text. Cards and
  popovers match the canvas; the sidebar is a shade darker (`#0a0a0a`).
  Muted text is 7.3:1, every meaning colour at least 6.5:1 and every chart
  colour at least 3.4:1. The light scheme is unchanged.
- On a ruled page `SectionCards` parts its tiles with hairlines across and
  down, with a rule above and below the row, as `PanelGrid` parts blocks;
  boxless, the tiles had floated as loose figures. A picked tile's ring sits
  inside the tile there.
- `SectionCards` draws those rules on a `div` around each tile, as
  `PanelGrid` does, instead of on the `Card`. The Card had been shifted 1px
  to hide its outer rule, which started the first tile 1px into the page's
  gutter and failed `siyahi-shots` at 390 wide on every page with stat tiles
  (siyahi#34). Tiles in a row still share one height.
- `SectionCards` tiles are compact: 12px in from each edge instead of 16px,
  a 24px figure at every width instead of 30px on a wide tile, and 4px
  between the footer lines instead of 6px.
- `PageSection` is denser: 24px under its rule instead of 40px, 16px from the
  heading to the content instead of 24px, and a 20px title instead of 24px.
  Stack sections 24px apart (`gap-6`) so the rule sits midway. On an open
  surface `PanelGrid` leaves 32px across and 24px down between blocks,
  instead of 40px and 32px.
- On ruled and open pages a card's footer has no top padding: Nova's footer
  pads itself for the tinted band those pages drop, and the padding stacked
  on the card's gap, leaving a hole between a tile's figure and its lines.
- `MetricStrip` takes its box off with every other card on a ruled page: its
  `data-slot` moved from the `Card`, where it replaced the card's own, to the
  strip inside it.
- Both packages publish through npm trusted publishing, with provenance: npm
  shows which commit and workflow run built each version. No npm token is
  stored anywhere.
- `siyahi-shots --script probe.mjs` runs your Playwright steps (click, hover,
  type) in every mode once the page is ready, at the mode's screen size,
  prints what the script returns as `data=<JSON>`, and checks the page as the
  script left it. The script takes its own picture of an interaction
  (`await card.screenshot(…)`), since the full-page shot grows the viewport
  and can undo a hover. A page error or console error now fails the mode, with
  or without a script: a page that logs a failed request no longer passes.
- `DESIGN.md` has a Words section: titles state the finding, descriptions say
  what the figures are, labels are short nouns written in full, units, signs,
  dates and statuses have one form each, and empty, loading and error states
  say what happened and what to do. The catalogue's examples follow it, so
  some example titles, labels and descriptions read differently.

## 0.1.8

Chart components that take data as props. Published as `0.1.8-next.<n>`
pre-releases.

- `BarChartCard`, `AreaChartCard` and `LineChartCard`, from shadcn's
  `chart-bar-multiple`, `chart-area-stacked` and `chart-line-multiple` blocks.
  A page passes `data`, the `xKey` its x axis reads, the `series` (a list of
  the field to plot, a label and a chart token, in draw and legend order),
  `valueFormatter`, `xFormatter`,
  optional `yTickFormatter` and a pixel `height`; a range or mode toggle goes
  in `action`, which sits in the card's `CardAction`. The card owns the axes,
  the dashed horizontal grid, Geist Mono ticks, the tooltip and the legend
  below. The tooltip's heading is read from the hovered row, so it names the
  category even when the axis holds numbers such as hours: stock
  `ChartTooltipContent` falls back to the series label there, the "Count on
  every row" bug of dash#88. Bars group or `stacked`; areas overlap or
  `stacked`. A zero line draws when a value goes below zero, and a missing
  value shows as — in the tooltip, not 0. `ChartSeries`,
  `ChartSeriesItem`, `ChartColor` and `SeriesChartProps` type them; a series
  colour is one of `var(--chart-1)` to `var(--chart-5)` or
  `var(--muted-foreground)`, so a theme map or a hex value does not compile.
- The catalogue's area, bar and line examples use them, and a new hourly bar
  example shows a numeric axis. Each entry says when to use it and when to use
  `BarList` (ranked counts by category) instead.
- The catalogue's quarterly bar example has a Grouped / Stacked toggle as its
  header action. It starts grouped, the component's default; 0.1.8-next.1 and
  next.2 showed it stacked only.
- The README has a "Which component" table: need → component.
- 2026-10-21: raw Recharts exports (`Area`, `AreaChart`, `Bar`, `BarChart`,
  `CartesianGrid`, `Line`, `LineChart`, `ReferenceLine`, `XAxis`, `YAxis`) stay
  until dash pages move to the chart components; remove after.

## 0.1.7

Published as `0.1.7-next.<n>` pre-releases.

- `Accordion`, `AccordionItem`, `AccordionTrigger` and `AccordionContent`:
  shadcn's core Accordion on Base UI, as the CLI wrote it. A list of
  questions, such as an FAQ, sits in one bordered group instead of one
  `Collapsible` per item. One item is open at a time; pass `multiple` to let
  several stay open. The catalogue shows both under Components.
- `SectionCards` picks its columns from the number of tiles, so the last row
  never holds one tile alone under fuller rows. Five tiles used to show 4 + 1
  on a wide page; now they run 3 + 2, and one row of five once the container is
  80rem (1280px) wide. Three and six run three across from 48rem; four keep the
  stock 2 then 4. A phone still shows one tile per row. More than six tiles
  keep the stock grid.
- A card's header action drops under the title and description, left-aligned,
  when the header is narrower than 24rem (384px, so any phone). Stock
  `CardHeader` kept it in a column of its own at every width: on a phone a
  two-item toggle squeezed the title to a few words and ran past the card's
  edge, where the card cut the second item off. The rule is a container query
  in `styles.css`; `card.tsx` is unchanged. A `CardAction` holding only a
  `Badge`, like a stat tile's, stays top right. Pages that worked around it
  with `max-md:grid-cols-1!` on the header can drop the classes.
- `siyahi-shots` fails a page when a heading, text, link, button or field is
  cut off at the side by a box that hides its overflow, and names it:
  `button "Monthly return" by 56px`. The page-level sideways-scroll check
  could not see this, since a card that cuts content off never makes the
  document wider.

## 0.1.6

Treemap tiles can be tapped, and two open looks are settled. Published as
`0.1.6-next.<n>` pre-releases.

- `Treemap` takes `selected` and `onSelect`. A tap or click on a tile gives
  `onSelect` the item; pass it back as `selected` and its tile gets a ring. A
  second tap on it, or a tap anywhere else, gives `null`. The page owns the
  selection, so filtering the item out drops its ring with it. A phone has no hover,
  so this is how a reader there gets a tile's figures; the catalogue example
  prints them in a line under the map. `onHover` is unchanged.
- Cards stay as luma draws them: every `Card`, stat tiles included, keeps
  `shadow-md`. Flat cards (every card, or only the stat tiles) were tried side
  by side and not taken, which closes the question 0.1.5 left open. Apps may
  build on the shadow.
- Categories stay neutral: a sector, a broker or a unit's kind is an outline
  `Badge`. A badge tinted from a chart hue was tried and not taken, so nothing
  new ships for it.

## 0.1.5

shadcn's `base-luma` style replaces `base-vega`, published as `0.1.5-next.<n>`
pre-releases.

- Core components are luma's: cards are `rounded-4xl` with `shadow-md` and a
  fainter ring, buttons and the filter trigger are pills, menu panels
  (dropdown, context menu, select) are `rounded-3xl` with `rounded-2xl` items,
  and tables are roomier: headers `h-10` → `h-12`, cells `p-2` → `p-3`. A
  one-line row is 8px taller; a row whose cells wrap grows more. The theme is unchanged: luma's neutral surfaces and
  radius are vega's, and Siyahi keeps Geist, its chart palette and its meaning
  colours. Contrast is unchanged (64/64 pairs).
- Sizes apps will see: `SidebarMenuButton size="lg"` is `h-14` (was `h-12`),
  so a brand row in the sidebar, like The Book's and the catalogue shell's,
  is 8px taller; dropdown and context menus have a 192px minimum width
  (`min-w-48`, was 128px), so data-table column menus open wider.
- Data table: header and body cells take the core table's luma padding, so the
  data table and a plain `Table` share one row height.
- Open for 0.1.6: cards, stat tiles included, now carry luma's `shadow-md`.
  The owner prefers flat cards (no gradient, and likely no `shadow-md` on
  stat tiles), so expect that shadow to go in 0.1.6. Apps should not build
  on it.

## 0.1.4

Four small fixes, published as `0.1.4-next.<n>` pre-releases.

- Data table: a page's sticky header no longer slides under the table. The
  table's pinned cells (z-index 10 and 20) and sticky header row (30) ranked
  against the whole page, so The Book's `sticky top-0 z-10` masthead was
  painted under the table's header row and pinned column, on a phone and on
  desktop alike. The table's scroll container
  is now `isolate`, a stacking context of its own, so those z-indexes only
  rank inside the table. A sticky header above a data table needs a z-index of
  1 or more (`z-1` will do); it no longer has to outrank 30. At 0 or `auto`
  the table, coming later in the page, still paints over it.
- `SectionCards`: stat tiles use the plain card surface; the dashboard-01
  gradient is gone. A tile is the stock `Card` in light and dark, like every
  other card on the page.
- `siyahi-shots --report` checks a static HTML report, which loads no font
  file by design. Without it, every page on `report.css` failed with "Geist is
  named but never loaded". With it, the body must still name `--font` first,
  but the viewer's installed font or the system fallback may draw it, and the
  run prints `font=Geist (report, system fallback allowed)`. Without the flag
  the check is as strict as before: a page that names Geist and loads no font
  fails.
- A merge to `main` that changes only `docs/` or Markdown files at the repo
  root no longer publishes a pre-release.

## 0.1.3

The page no longer moves when Geist loads. On a first visit over a slow
network the system font painted first and every paragraph rewrapped when
Geist swapped in (CLS 0.069 on the catalogue's home page at 1920 wide).
Published as `0.1.3-next.<n>` pre-releases.

- The theme names `Geist Fallback` and `Geist Mono Fallback` right after Geist
  and Geist Mono: Arial (or Liberation Sans, Arimo) and Courier New (or
  Liberation Mono, Cousine) scaled to Geist's width at each weight and given
  its ascent, descent and line gap. `scripts/generate.ts` writes them to
  `styles/fallback-fonts.css`. Text set in the fallback is within 1% of
  Geist's width.
- `max-w-prose` is 43.1em, the 65ch it measured in Geist. A ch is the width of
  the "0" in whichever font is drawing, so every prose block rewrapped on the
  swap, fallback or not.
- `@siyahi/tools/vite` exports `preloadFonts()`, a Vite plugin that preloads
  Geist's Latin and Latin Extended (₹) files and Geist Mono's Latin file from
  the built `index.html`, so the fonts download with the scripts and are
  usually in before the first paint.
- `siyahi-cls` measures how far a page moves after its first paint on a slow
  network, at 1920 and 390 wide: CLS, the shifts behind it, when the font
  loaded, and an overlay of the first paint and the settled page.
- Catalogue: the colour swatches on Foundations read their values while
  rendering instead of after, so they no longer grow a line after the first
  paint.

## 0.1.2

Gaps found while porting The Book's Holdings view, published as
`0.1.2-next.<n>` pre-releases.

- Data table column menus no longer crash. Opening `DataTableColumnActions`,
  `DataTableColumnSortMenu` or a menu holding `DataTableColumnSortOptions`
  threw `Base UI: MenuGroupContext is missing` and unmounted the app; their
  labels now sit in a `DropdownMenuGroup`.
- Data table, dark mode: the pinned column and the sticky header paint the
  card's colour (`--card`), not the page's, so a table in a card has no darker
  stripe or header row. A table placed straight on the page in dark mode now
  shows a slightly lighter pinned column and header instead. Pinned cells also
  take their row's hover and selected tint, which their inline background used
  to hide.
- `Treemap`:
  - `onHover(item | null)` gets the item under the pointer, and null when the
    pointer moves onto a group's name or leaves the map, for a tooltip or for
    highlighting the same item elsewhere. `Treemap` is generic over the item type, so `onHover` hands back
    the caller's own fields.
  - `range` sets ±range, the change as a fraction that takes the deepest of
    the five heat steps. Default `0.05` (±5%), as before; a range that is not a
    positive number uses the default.
  - `TreemapItem.change` takes `null`: a muted tile marked "—" rather than
    "0.0%".
  - `TreemapItem.key` keys a tile when names repeat, such as one symbol held at
    two brokers. Defaults to `name`.
  - `TreemapItem.group` puts the tiles of one group, such as a sector, together
    under its name. The name draws even for a group of one.
  - A zero, negative or non-finite `weight` draws no tile. Negative weights
    used to push tiles out of the box, and an infinite one blanked the map.
  - A tile's name and change are clipped to the tile instead of running into
    the next one.
- `BarList`: `BarListItem.detail` is a `ReactNode` drawn after the label and
  outside its link, such as a `Delta`. It keeps its own colour and does not
  shrink, so a long label truncates first.

## 0.1.1

Fixes from the first two consumers, dash and The Book, published as
`0.1.1-next.<n>` pre-releases.

- `AppSidebar` and `NavMain`: an item without `items` is a plain link with
  `isActive` and a tooltip, so a nav of flat views navigates; an item with
  `items` stays a collapsible group. A flat item's optional `linkProps` are
  spread onto its anchor (handlers such as `onMouseEnter` included). On a phone,
  following any link in the drawer closes it. `AppSidebar` accepts
  `collapsible="none"` to draw in place.
- Alert icons: the documented warning icon is `text-warning!`. Stock `Alert`
  colours its icons through a selector that outranks a plain `text-warning`,
  which drew the icon in the foreground colour.
- `LocalTime withDate`, `useFormat().time(value, { withDate: true })` and
  `time(value, locale, { withDate: true })` write the date before the time in
  the same zone: `26 Jun 2026, 09:41 IST`.
- `siyahi-shots`: a page taller than 16,000px is written as `-1`, `-2`, …
  segments that cover all of it, instead of failing. The page is measured only
  once `--wait-for` (default `h1`) is visible, two animation frames have passed
  and the fonts are ready.

## 0.1.0

First release, published as `0.1.0-next.<n>` pre-releases.

- `@siyahi/ui`: shadcn/ui in the `base-vega` style on Base UI and Tailwind v4,
  with the stock neutral theme, `--positive`, `--negative`, `--warning`, `--link`
  and a five-hue chart palette, all checked for contrast in light and dark.
- Registry add-ons: niko-table data table, three heatmaps, dashboardcn bar list,
  `SectionCards` and the `sidebar-07` shell.
- `Delta`, `PriceChart`, `Treemap`, `LocalTime`, `SiyahiProvider`, and the
  `money`, `moneyCompact`, `pct` and `time` formatters, defaulting to en-IN,
  INR and Asia/Kolkata.
- `report.css` for static HTML reports.
- `@siyahi/tools`: the oxlint plugin, `siyahi-contrast` and `siyahi-shots`.
