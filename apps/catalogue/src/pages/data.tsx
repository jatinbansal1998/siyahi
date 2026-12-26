import { ChartAreaIcon } from "lucide-react";
import type { Page, PropRow } from "../page";

// What LineChartCard and AreaChartCard take beyond SERIES_PROPS: a forecast stretch and today.
const LINE_MARKS_PROPS: PropRow[] = [
  {
    name: "forecastFrom",
    type: "T[K]",
    default: "—",
    purpose:
      "The x value from which the data is a forecast: the lines dash, a hatched band labelled FORECAST covers the stretch, and end dots are hollow.",
  },
  {
    name: "today",
    type: "T[K]",
    default: "—",
    purpose: "The x value of today: a 1px rule in the link colour, labelled TODAY.",
  },
];

const LINE_RULES = [
  "Each series is named at its line's end, in the text colour beside a square of its colour, in a gutter after the last point; ends that crowd are spread 14px apart with a short leader. They go in a legend below instead on a card under 400px wide (a phone), where they would take more than 30% of it or not fit its height, and where a line ends short of the right edge.",
  "The palette has five colours. Past five series, name the few the page is about in colour and give the rest var(--muted-foreground): they draw first, in grey, each still named at its end in muted text.",
  "Lines draw in left to right over 0.35s on first draw, then the dots and names fade in; reduced motion shows them at once.",
  "A forecast's lines dash over a card-coloured halo, so the hatching never runs beside them; a stack keeps solid edges and no hatching.",
];

// The props every chart card shares; each family adds its own after them.
const SERIES_PROPS: PropRow[] = [
  { name: "data", type: "T[]", purpose: "One row per point on the axis, in axis order." },
  {
    name: "xKey",
    type: "keyof T",
    purpose: "The field the x axis reads: a month, an hour, a size bucket. A repeated value hides behind the first.",
  },
  {
    name: "series",
    type: "ChartSeries<T>",
    purpose:
      '{ key, label, color, negativeColor?, negativeLabel?, figure?, yAxis? } per series; color is a --chart-N slot or a meaning colour. Set negativeLabel to name the below-zero chip in the legend and tooltip; set figure to write the series\' total or average beside its name in the legend; set yAxis: "right" to plot a series on the right axis.',
  },
  { name: "title", type: "ReactNode", purpose: "The card's title." },
  { name: "description", type: "ReactNode", default: "—", purpose: "A muted line under the title." },
  {
    name: "action",
    type: "ReactNode",
    default: "—",
    purpose: "A range or mode toggle, in the card's action row below the heading (a lone badge stays top right).",
  },
  {
    name: "height",
    type: "number",
    default: "fits the width",
    purpose: "Height of the plot and legend, in pixels. Left out, 45% of the chart's width, from 240px to 420px.",
  },
  {
    name: "valueFormatter",
    type: "(value: number) => string",
    default: "locale numbers",
    purpose: "A series' figure in the tooltip, and the y ticks unless yTickFormatter is set.",
  },
  {
    name: "yTickFormatter",
    type: "(value: number, scale: number) => string",
    default: "valueFormatter",
    purpose:
      "Shorter y ticks than the tooltip's figures: moneyCompact against money. scale is the axis' largest tick, so every tick is written in one unit.",
  },
  {
    name: "xFormatter",
    type: "(value: T[K]) => string",
    default: "the value as text",
    purpose: "Writes the x ticks, and the tooltip's heading unless xTooltipFormatter is set.",
  },
  {
    name: "xTooltipFormatter",
    type: "(value: T[K]) => string",
    default: "xFormatter",
    purpose: "A tooltip heading that says more than the tick, such as the full month.",
  },
  {
    name: "xTicks",
    type: "T[K][]",
    default: "every row",
    purpose: "The categories to label, or tick positions with xDomain. Every named tick is drawn.",
  },
  { name: "xLabel", type: "string", default: "—", purpose: "A title under the x axis. Not drawn on sideways bars." },
  {
    name: "stale",
    type: "ReactNode",
    default: "—",
    purpose:
      'Marks the data as old, with since when ("3 Nov"): the chart greys out and fades to about 65%, and a "Stale · 3 Nov" note sits under the title.',
  },
  {
    name: "yLabel",
    type: "string",
    default: "—",
    purpose: "A title beside the value axis, read bottom to top. Not drawn on sideways bars.",
  },
  {
    name: "syncId",
    type: "string",
    default: "—",
    purpose:
      "Charts on the page given the same id mark the hovered month or category together, matched by its value, and share their plot's left and right edges. Only for charts over the same axis.",
  },
  {
    name: "yDomain",
    type: "[number, number]",
    default: "round ticks just over the data",
    purpose:
      "A fixed value axis, such as [0, 100]. Without it the axis ends on the tick just past the data (46,800 at 50,000); bars and stacks reach zero.",
  },
  { name: "yTicks", type: "number[]", default: "—", purpose: "Where the value axis puts its ticks." },
  {
    name: "xTickDetail",
    type: "(row: T) => string",
    default: "—",
    purpose: "A second line under each x tick from its row, so a figure reads without a hover.",
  },
  {
    name: "referenceLines",
    type: "ChartReferenceLine[]",
    default: "—",
    purpose:
      "Limits ({ y, yAxis? }, dashed) and events ({ x }, solid), each with label?, emphasis? and labelPosition?. The chart places an event's note clear of the marks, limits and other notes.",
  },
  {
    name: "periods",
    type: "ChartPeriod[]",
    default: "—",
    purpose: "Shaded x-axis stretches behind the marks ({ from, to?, label? }), such as a rally or incident window.",
  },
  {
    name: "annotations",
    type: "ChartAnnotation[]",
    default: "—",
    purpose:
      "Compact callouts ({ x, y?, yAxis?, label, color? }) with a dot and short leader, without a full vertical rule. Crowded callouts move under the chart on phones.",
  },
  {
    name: "legendPosition",
    type: '"top" | "bottom"',
    default: '"bottom"',
    purpose: 'Places the legend in a horizontal strip above the plot ("top") or centred below it ("bottom").',
  },
  {
    name: "placeholder",
    type: "ReactNode",
    default: "—",
    purpose: "Stands in for the plot, at its height, while data loads or after it failed.",
  },
  { name: "footer", type: "ReactNode", default: "—", purpose: "A caption or takeaway under the chart." },
];

const X_DOMAIN: PropRow = {
  name: "xDomain",
  type: "[number, number]",
  default: "one slot per row",
  purpose: "Makes the x axis numeric over this range, so a tick or event can sit between samples.",
};
const VALUE_SCALE_PROPS: PropRow[] = [
  {
    name: "yScale",
    type: '"linear" | "log"',
    default: '"linear"',
    purpose:
      "log spreads values that run from tiny to large across powers of ten, ticked at 1, 2 and 5. With yScaleToggle, the first selection.",
  },
  {
    name: "yScaleToggle",
    type: "boolean",
    default: "false",
    purpose:
      'A Log scale switch for the value axis at the end of the header\'s row, named "<yLabel> scale" for a screen reader.',
  },
];
const VALUE_SCALE_RULE =
  "Offer Log for values that run from tiny to large and are all above zero, such as users or a price. With a value at or below zero, or a yDomain reaching zero, the axis stays linear and the switch is disabled, with the reason beside it. A yDomain stays the axis' ends on log. Bars always start at zero and take no scale.";
const CURVE: PropRow = {
  name: "curve",
  type: '"monotone" | "linear"',
  default: '"monotone"',
  purpose: "linear joins measured samples with straight segments; monotone smooths them.",
};
const RIGHT_AXIS: PropRow = {
  name: "rightAxis",
  type: "ChartRightAxis",
  default: "—",
  purpose:
    'Configures the right value axis drawn when any series or line sets yAxis: "right": { label?, valueFormatter?, tickFormatter?, domain?, ticks? }.',
};

export const data: Page = {
  id: "data",
  title: "Data",
  icon: <ChartAreaIcon />,
  lead: "Charts, tables and figures. Each data block sits on the page with space around it, no box, and a chart's height follows its width.",
  layout: "index",
  families: [
    {
      id: "area-chart",
      title: "Area chart",
      lead: "AreaChartCard draws values over an ordered axis (months, days, hours): overlapping series as lines, or stacked into a total.",
      imports: ["AreaChartCard", "type ChartSeries"],
      props: [
        ...SERIES_PROPS,
        ...LINE_MARKS_PROPS,
        X_DOMAIN,
        {
          name: "stacked",
          type: 'boolean | "percent"',
          default: "false",
          purpose:
            'Adds the series into a total, each band a flat tint of its colour; pass "percent" for 0–100% shares. By default areas overlap, unfilled.',
        },
        CURVE,
        ...VALUE_SCALE_PROPS,
        RIGHT_AXIS,
      ],
      rules: [
        "The card draws the axes, a solid hairline grid, tabular ticks, and a tooltip with each series' formatted value at the hovered point.",
        "Overlapping areas have no fill: from three series on, fills bury each other. A stack fills each band with a flat tint, keeps solid edges through a forecast and names its series in a legend below.",
        ...LINE_RULES,
        "A range toggle goes in action, below the heading.",
        VALUE_SCALE_RULE,
        "Stacked areas add up from zero, so their Log button is disabled.",
        "Ranked counts by category, with no order between the rows, are a BarList (Ranked list), not an area chart.",
      ],
      examples: [
        {
          name: "chart-area",
          caption: "Monthly revenue filled, its target drawn as a line over it, with a range toggle.",
        },
        {
          name: "chart-area-log",
          caption:
            "Money managed since launch, from ₹2L to ₹3.1 Cr, linear first, with a Log scale switch at the end of the range toggle's row.",
        },
      ],
    },
    {
      id: "bar-chart",
      title: "Bar chart",
      lead: "BarChartCard draws values over an ordered axis as bars: one series, or several grouped or stacked.",
      imports: ["BarChartCard", "type ChartSeries"],
      props: [
        ...SERIES_PROPS,
        {
          name: "stacked",
          type: 'boolean | "percent"',
          default: "false",
          purpose:
            'One bar per point; negative values run down from zero, positive ones up. Pass "percent" to normalize each bar to 0–100% shares.',
        },
        {
          name: "horizontal",
          type: "boolean",
          default: "false",
          purpose:
            "Bars run sideways with categories down the left, for long names. The chart is as tall as its rows, at a table's row pitch, each figure right of its bar; xTickDetail adds a second line under each name and 12px to the row. A stack or lines keep the legend and write no figure.",
        },
        {
          name: "benchmark",
          type: "T[K] | { value: number; label: string }",
          default: "—",
          purpose:
            "The yardstick the other bars are read against, for one series: a row's x value, whose bar turns grey and whose value a dashed rule carries across the plot under its name, or a figure of the page's own with its label, such as a target.",
        },
        {
          name: "selected",
          type: "T[K] | null",
          default: "null",
          purpose: "The picked category: its bars keep their tint and the rest fade to a fainter one, edges kept.",
        },
        {
          name: "onSelect",
          type: "(value: T[K] | null) => void",
          default: "—",
          purpose: "Gets a clicked category, or null when the picked one is clicked again.",
        },
        {
          name: "lines",
          type: "ChartSeries<T>",
          default: "[]",
          purpose:
            'Series drawn as lines over the bars, unstacked, such as a moving average on the left axis or an index on the right (yAxis: "right"); a null value breaks a line.',
        },
        CURVE,
        RIGHT_AXIS,
      ],
      rules: [
        "Use it when the axis has an order of its own: quarters, hours of day, size buckets. A ranked list (name, bar, figure, largest first) is a BarList.",
        'Series take --chart-1 to --chart-5 in order and never skip a slot: each reaches 3:1 against the card and its neighbours, and slots two apart share a lightness and differ by hue. Past five, fold the rest into "Other" in --muted-foreground.',
        "A gain and a loss take var(--positive) and var(--negative): give the series color and negativeColor, and each bar takes the one its sign calls for. Add negativeLabel to name both directions in the legend and tooltip without splitting one signed field into two columns.",
        "The value axis always includes zero, so a series of losses runs down from it.",
        "Every bar is a 70% tint (--bar-tint) of its colour inside a 1px full-colour edge, square, so a thin stacked segment keeps its colour. Bars fade in rather than grow.",
        "The page owns the pick: hold selected in its state and set it from onSelect.",
        'A trend over noisy bars is a line in lines, in its bars\' colour: the data brings the figures, such as a 3-month average, and the chart only draws them. A second measure with its own unit or scale (such as an index over stacked contracts) takes yAxis: "right" on the line and rightAxis on the card; its axis fits the line without forcing zero. A selection fades the bars, never the lines.',
      ],
      examples: [
        { name: "chart-bar", caption: "Five series grouped by quarter, with a toggle that stacks them." },
        {
          name: "chart-bar-hourly",
          caption: "One series by hour, with xFormatter writing 09:00 and xLabel and yLabel titling the axes.",
        },
        {
          name: "chart-bar-years",
          caption: "Profit and loss by year in the meaning colours, xTickDetail under each tick, click to pick a year.",
        },
        {
          name: "chart-bar-losses",
          caption: "A loss every year, running down from zero, with the negative colour in the legend.",
        },
        {
          name: "chart-bar-teams",
          caption:
            "Horizontal bars for long team names, against the plan or last year, with xTickDetail writing each team's gap under its name.",
        },
        {
          name: "chart-bar-benchmark",
          caption:
            "Sideways bars at a table's row pitch, each figure at its bar's end, read against one row as the benchmark.",
        },
        {
          name: "chart-bar-figures",
          caption: "Each series' figure beside its name in the legend: totals for the bars, the latest for the line.",
        },
        { name: "chart-bar-flows", caption: "Stacked money in and out: out runs down from zero, in runs up." },
        {
          name: "chart-bar-sectors",
          caption:
            "Sideways bars either side of zero with the value axis kept: each figure sits right of its bar, a sale's just past zero.",
        },
        {
          name: "chart-bar-average",
          caption: "Two series of monthly orders, each with its 3-month average drawn as a line over its bars.",
        },
        {
          name: "chart-bar-dual-axis",
          caption:
            "Stacked index futures open interest (toggleable to 100% share) with Nifty 50 close on the right axis, shaded rally period, point callouts and top legend, synced to signed daily cash flows below.",
        },
      ],
    },
    {
      id: "line-chart",
      title: "Line chart",
      lead: "LineChartCard draws values over an ordered axis as lines, for comparing series such as a store against its category.",
      imports: ["LineChartCard", "type ChartSeries"],
      props: [...SERIES_PROPS, ...LINE_MARKS_PROPS, X_DOMAIN, CURVE, ...VALUE_SCALE_PROPS, RIGHT_AXIS],
      rules: [
        ...LINE_RULES,
        "A zero line draws by itself whenever a value goes below zero.",
        VALUE_SCALE_RULE,
        "A mode toggle goes in action, sitting left-aligned under the title and description so long titles and labels are never crushed.",
        "Ranked categories are a BarList, not a line chart.",
      ],
      examples: [
        {
          name: "chart-line",
          caption:
            "Sales growth against the category, with valueFormatter for the tooltip and yTickFormatter for the axis.",
        },
        {
          name: "chart-line-log",
          caption: "A year of user growth on a log axis first, with a Log scale switch beside a scope badge.",
        },
      ],
    },
    {
      id: "chart-panels",
      title: "Chart panels",
      lead: "Line, area and bar cards side by side in a PanelGrid, as a page of figures uses them.",
      imports: ["PanelGrid", "LineChartCard", "AreaChartCard", "BarChartCard"],
      rules: [
        "Gridlines are solid hairlines. Lines are named at their ends; bars are tints inside full-colour edges, grouped or stacked.",
        "Charts over the same months or categories link their hover with one syncId; charts over different axes never share one.",
      ],
      examples: [
        {
          name: "chart-panels",
          caption:
            "Five funds with a forecast, five kinds as lines, and money added by quarter, side by side and stacked. Hover a month or a quarter: its twin chart marks it too.",
        },
        {
          name: "chart-panels-three",
          caption:
            "Three short panels across a 56rem reading column (max-w-4xl): columns={3} goes three across from 42rem, hover linked by one syncId.",
        },
      ],
    },
    {
      id: "stale-data",
      title: "Stale data",
      lead: "A block whose data is old loses its colour and says since when: stale on a chart card or a MetricStrip figure.",
      imports: ["MetricStrip", "AreaChartCard", "StaleNote"],
      props: [
        {
          name: "stale",
          type: "ReactNode",
          default: "—",
          purpose: 'Since when, as the page writes it: "3 Nov". The block greys and shows "Stale · 3 Nov".',
        },
      ],
      rules: [
        "The page decides what is stale, as it decides a tone; nothing is inferred from dates.",
        "A stale block's colours turn grey, its chart or sparkline draws at about 65%, and a MetricStrip figure turns muted: stale is meant to read faintly, so its marks are exempt from the 3:1 mark bar, while the note and figure keep their text contrast. Another kind of block can show StaleNote on its own.",
      ],
      examples: [
        {
          name: "stale-blocks",
          caption: "A tile and a chart whose data last came in on 3 November, beside a fresh tile.",
        },
      ],
    },
    {
      id: "forecast-and-today",
      title: "Forecast and today",
      lead: "LineChartCard and AreaChartCard mark today with a rule and draw a forecast stretch dashed over a hatched band.",
      imports: ["LineChartCard", "type ChartSeries"],
      props: LINE_MARKS_PROPS,
      rules: [
        "today is a 1px rule in the link colour, labelled TODAY; forecastFrom dashes every line from that point, hatches the stretch to the last point, labels it FORECAST and hollows the end dots.",
        "Give the forecast rows in data like any other; the page says where they start. A stacked area keeps solid edges, since a dashed copy of a band would stack twice; the band still marks the stretch.",
      ],
      examples: [
        {
          name: "chart-line-forecast",
          caption: "Growth against plan: today marked, November and December a dashed forecast over a hatched band.",
        },
      ],
    },
    {
      id: "many-series",
      title: "Many series",
      lead: "Past five series, the page picks the few it is about for colour; the rest draw first in grey. Every line keeps its name.",
      imports: ["LineChartCard", "type ChartSeries"],
      rules: [
        "The palette has five colours. Give the series that matter --chart-1 onwards and the rest var(--muted-foreground): they draw first, under the coloured ones.",
        "Every line is named at its end, a grey one in muted text with no square: its place says which line it is. Where the names do not fit, the legend lists every series, and each grey name there is a button that raises its line in the text colour.",
      ],
      examples: [
        {
          name: "chart-line-quiet",
          caption: "Eight funds: the two being watched in colour, the other six in grey, each named at its end.",
        },
      ],
    },
    {
      id: "limits-and-events",
      title: "Limits and events",
      lead: "A LineChartCard over samples in time, with limits and events marked on the plot.",
      imports: ["LineChartCard", "type ChartReferenceLine"],
      props: [
        X_DOMAIN,
        {
          name: "xTicks",
          type: "number[]",
          default: "every row",
          purpose:
            "Tick positions on the numeric axis, such as whole minutes; the ones at both ends of xDomain draw too.",
        },
        {
          name: "referenceLines",
          type: "ChartReferenceLine[]",
          default: "—",
          purpose: "A limit is { y } and dashed, an event { x } and solid; label names it.",
        },
        {
          name: "referenceLines[].edge",
          type: '"middle" | "start"',
          default: '"middle"',
          purpose:
            'Where an { x } line stands on its category: through its middle for an event in that month, or at its "start" for a boundary such as a new financial year, clear of the bars.',
        },
        {
          name: "referenceLines[].labelPosition",
          type: '"insideTopLeft" | "insideTopRight" | "insideBottomLeft" | "insideBottomRight"',
          default: "insideTopLeft; an event's placed by the chart",
          purpose: "Pins a label against its line. Leave it out on an event so the chart keeps its note clear.",
        },
        {
          name: "referenceLines[].emphasis",
          type: '"muted" | "strong"',
          default: '"muted"',
          purpose: "strong draws the line that matters in the text colour.",
        },
        {
          name: "xTooltipFormatter",
          type: "(value: number) => string",
          default: "xFormatter",
          purpose: "A fuller tooltip heading than the tick: 19:34:13 IST against 19:34.",
        },
        {
          name: "yDomain, yTicks",
          type: "[number, number], number[]",
          default: "fits the data",
          purpose: "Fix the value axis, here 0 to 100%.",
        },
        CURVE,
      ],
      rules: [
        "An event's note sits beside its rule, right or left, whichever is lower, just above the lines under it and inside the plot, clear of the limits and their labels. It never crosses another event's rule.",
        "Notes that would meet stack upward, the shortest placed first. A note with no room on the plot keeps its rule and is written under the chart with its date, so it never needs a hover; keep notes to a few words.",
      ],
      examples: [
        {
          name: "chart-line-events",
          caption:
            "Memory pressure every 15 s, with dashed limits, solid events and a fixed 0–100% axis. On a phone the last event's note has no room beside its rule and is written under the chart.",
        },
        {
          name: "chart-bar-year-starts",
          caption:
            'Two years of months with a line at the start of each financial year, edge: "start", which stands between the bars. Every other month is named, back from the latest.',
        },
        {
          name: "chart-line-timeline",
          caption: "Ten-minute samples with explicit ticks, the two at the domain's ends included.",
        },
      ],
    },
    {
      id: "category-ticks",
      title: "Sparse category ticks",
      lead: "xTicks names the categories to label on BarChartCard, LineChartCard and AreaChartCard, using values from xKey.",
      imports: ["AreaChartCard", "BarChartCard", "LineChartCard"],
      props: [
        {
          name: "xTicks",
          type: "T[K][]",
          default: "every row",
          purpose:
            "The categories that get a label; the others keep their marks and tooltips without one. No xDomain needed.",
        },
        {
          name: "xTooltipFormatter",
          type: "(value: T[K]) => string",
          default: "xFormatter",
          purpose: "Keeps the full month in the tooltip when xFormatter shortens the tick.",
        },
      ],
      rules: [
        "Every named tick draws at its normal text size; when the labels need more room the plot scrolls inside its card.",
      ],
      examples: [
        {
          name: "chart-category-ticks",
          caption: "Seven years of demo monthly orders with only April labelled, as bars, sideways bars and a line.",
        },
      ],
    },
    {
      id: "waterfall-chart",
      title: "Waterfall",
      lead: "WaterfallChartCard bridges a running total step by step: where it starts, each change that moved it, and where it ends.",
      imports: ["WaterfallChartCard", "type WaterfallStep"],
      props: [
        {
          name: "steps",
          type: "WaterfallStep[]",
          purpose:
            '{ kind: "change", label, value } moves the running total; { kind: "total", label, value? } draws it from the axis\' foot, zero unless yFrom cuts it. Labels may repeat.',
        },
        {
          name: "steps[].value (total)",
          type: "number",
          default: "the running total",
          purpose: "Sets the total instead of reading it, as an opening balance does.",
        },
        {
          name: "horizontal",
          type: "boolean",
          default: "false",
          purpose: "Bars run sideways with the labels down the left, for long names; give a height that fits the rows.",
        },
        {
          name: "yFrom",
          type: "number",
          default: "zero",
          purpose:
            "Starts the value axis here, on the round tick at or under it, for levels far from zero. Totals then draw as a line at their level and the axis is marked cut.",
        },
        {
          name: "labels",
          type: "{ rise, fall, total }",
          default: '"Increase", "Decrease", "Total"',
          purpose: "What the legend and the tooltip call each kind of bar.",
        },
        {
          name: "valueFormatter",
          type: "(value: number) => string",
          default: "fixed, in the steps' decimals up to two",
          purpose: "Writes the tooltip's figures; a change gets its + or − in front.",
        },
        {
          name: "yTickFormatter",
          type: "(value: number, scale: number) => string",
          default: "valueFormatter",
          purpose: "Shorter value ticks than the tooltip's figures: moneyCompact against money.",
        },
        { name: "title, height", type: "ReactNode, number", purpose: "As on BarChartCard." },
        {
          name: "description, action, yLabel, referenceLines, placeholder, footer",
          type: "as BarChartCard",
          default: "—",
          purpose: "As on BarChartCard.",
        },
      ],
      rules: [
        "A rise is green and a fall red, each a tint inside a full-colour edge; a total is solid --chart-1. Use it where up is good, such as profit or revenue; for costs, show the saving as the change.",
        "A dashed line carries each level across the gap to the next bar, so the eye follows the running total.",
        "A total with a value that differs from the running total starts a new level, and no line joins it to the bar before.",
        "A step whose value is not a number (NaN) leaves every later balance unknown, so the card names that step instead of drawing.",
        "Give yFrom when the changes are small beside the totals, such as ₹24L on a ₹1 Cr portfolio: from zero they would be hairlines. A change keeps its true length on a cut axis, a total would not, so each total is a 2px line at its level and two slashes on the axis' foot mark the cut. A bridge that starts with a change starts from zero, so its axis is never cut.",
        "Changes that share no running total, such as each team's growth, are a BarChartCard with negativeColor.",
      ],
      examples: [
        {
          name: "waterfall-chart",
          caption: "A year's profit month by month, ending on a total read from the running sum.",
        },
        {
          name: "waterfall-chart-stores",
          caption: "Sideways bars from last year's revenue to this year's, store by store, with long names.",
        },
        {
          name: "waterfall-chart-portfolio",
          caption:
            "A ₹1 Cr portfolio's year, with the axis cut at ₹90L so the changes fill the plot and each total is a line at its level.",
        },
      ],
    },
    {
      id: "drawdown-chart",
      title: "Drawdown",
      lead: "DrawdownChartCard shows how far a level sits below the highest it had reached, over time: a fund's or a cash balance's fall from its peak.",
      imports: ["DrawdownChartCard", "LineChartCard"],
      props: [
        {
          name: "data, xKey",
          type: "T[], keyof T",
          purpose: "One row per point in time, in order, and the field the x axis reads.",
        },
        {
          name: "levelKey",
          type: "keyof T",
          purpose: "The field holding the level, such as the week's cash balance. Levels must be above zero.",
        },
        {
          name: "levelFormatter",
          type: "(value: number) => string",
          default: "useFormat().money",
          purpose: "Writes the level and the peak in the tooltip.",
        },
        {
          name: "label",
          type: "string",
          default: '"Below peak"',
          purpose: "Names the fall in the legend and tooltip.",
        },
        {
          name: "title, description, action, height, xFormatter, xTooltipFormatter, xTicks, placeholder, footer, syncId",
          type: "as AreaChartCard",
          default: "—",
          purpose: "As on the other chart cards.",
        },
      ],
      rules: [
        "Give it the levels, not the falls: the card keeps the running peak and works out each fall as a share of it.",
        "The area hangs from zero in the loss colour; a dashed line names the deepest fall.",
        "A level that is null or NaN leaves a gap and does not move the peak.",
        "For the level itself over time, use AreaChartCard or TimeSeriesChartCard; put this under it when how deep and how long the falls were is the question.",
        "Under a chart over the same days, give both one syncId: they hover together and share their plot's left and right edges, so a date sits at the same x in each, whatever their tick labels or the names at the line ends.",
      ],
      examples: [
        {
          name: "drawdown-chart",
          caption:
            "A year of a bakery's weekly cash balance as its fall from the best so far, with the deepest fall marked.",
        },
        {
          name: "drawdown-chart-stacked",
          caption:
            "A fund's return against the Nifty 50 over its falls, one under the other on one syncId: both plots end at the same x, and the three events' notes stack or move under the chart on a phone.",
        },
      ],
    },
    {
      id: "histogram-chart",
      title: "Histogram",
      lead: "HistogramChartCard shows how values spread: counts in buckets of one round width, with a percentile or a value of the page's own marked.",
      imports: ["HistogramChartCard", "type HistogramMark"],
      props: [
        {
          name: "values",
          type: "number[]",
          purpose: "The raw values, one per item, such as each request's response time. NaN is left out.",
        },
        {
          name: "bins",
          type: "number",
          default: "12",
          purpose:
            "About how many buckets; the width is rounded to 1, 2, 2.5 or 5 × 10ⁿ, so the count varies a little.",
        },
        {
          name: "valueFormatter",
          type: "(value: number) => string",
          default: "fixed, in the edges' decimals",
          purpose: "Writes the bucket edges and the marks, such as (v) => `${v} ms`.",
        },
        {
          name: "tickFormatter",
          type: "(value: number) => string",
          default: "valueFormatter",
          purpose: "Shorter bucket edges under the axis, with the unit in xLabel: 1,000 against 1,000 ms.",
        },
        {
          name: "countLabel",
          type: "string",
          default: '"Count"',
          purpose: "What is counted, in the legend and tooltip.",
        },
        {
          name: "marks",
          type: '("median" | "p90" | "p95" | "p99" | { value, label })[]',
          default: "[]",
          purpose:
            'Lines at a percentile of the values, or at a value of the page\'s own with its name, such as { value: 0, label: "zero" }. Each is named on the plot and written with its value under the chart.',
        },
        {
          name: "title, description, action, height, xLabel, yLabel, placeholder, footer",
          type: "as BarChartCard",
          default: "—",
          purpose: "As on the other chart cards.",
        },
      ],
      rules: [
        "Give it the raw values; the card buckets them. Counts already bucketed, such as orders by hour, are a BarChartCard.",
        "Every bar is --chart-1: a bucket is a range of one measure, not a category, and not a gain or a loss.",
        "A mark's line sits at its value on the axis, named on the plot; its value, a percentile worked out between the two nearest values as spreadsheets do, is written under the chart, so a phone reads it without a hover. The buckets reach to cover a mark past the values.",
        "A mark's name sits beside its line on the side that stays on the plot and crosses no other mark's line, so two marks a few pixels apart name outwards; a name with no room drops a line lower.",
        "Ticks sit on the bucket edges they name, every one that fits the width, and the tooltip gives a bucket's range. Name the bucket width in the description.",
      ],
      examples: [
        {
          name: "histogram-chart",
          caption:
            "2,000 checkout requests' response times in 100 ms buckets, with the median and 95th percentile marked.",
        },
        {
          name: "histogram-chart-moves",
          caption:
            "A year of NIFTY 50 daily moves with zero, the median and today's move marked: zero and the median name outwards, and today's name keeps to the plot at its left edge.",
        },
      ],
    },
    {
      id: "data-table",
      title: "Data table",
      lead: "niko-table on TanStack Table: faceted filters, sorting and a pinned first column, inside a card.",
      imports: [
        "DataTableRoot",
        "DataTable",
        "DataTableHeader",
        "DataTableBody",
        "DataTableToolbarSection",
        "DataTableSearchFilter",
        "DataTableFacetedFilter",
        "DataTableSortHeader",
        "DataTableRowCount",
        "DataTableActiveFilters",
        "DataTableCompactColumnsToggle",
        "DataTablePagination",
        "dataTableDetailsColumn",
        "useDataTable",
        "type DataTableColumnDef",
      ],
      props: [
        {
          name: "DataTableSortHeader title",
          type: "string",
          default: "meta.label",
          purpose: "As a column's header it sorts on one click, largest (or Z) first.",
        },
        {
          name: "DataTableSearchFilter label",
          type: "string",
          purpose: "Names the search across columns for screen readers.",
        },
        {
          name: "DataTableRowCount unit",
          type: "string",
          purpose: 'What a row is, plural: "3 of 6" while filtered, "6 products" when nothing is.',
        },
        {
          name: "DataTableRowCount total",
          type: "number",
          default: "the table's data",
          purpose: "Rows before any filter; pass it when the page narrowed the data before the table.",
        },
        {
          name: "DataTableBody getRowTone",
          type: '(row) => "negative" | "warning" | undefined',
          default: "—",
          purpose:
            "Marks the row that needs a look with a faint wash of the colour, as data-tone on a TableRow does, the pinned cell included.",
        },
        {
          name: "DataTablePagination pageSizeOptions",
          type: "number[]",
          default: "[10, 25, 50, 100]",
          purpose: "The page sizes a reader can pick; the first is where the table starts.",
        },
        {
          name: "meta.compact",
          type: "boolean",
          default: "false",
          purpose:
            "Marks a column that answers the table's question; the others hide, rightmost first, when columns do not fit.",
        },
        {
          name: "dataTableDetailsColumn()",
          type: "DataTableColumnDef",
          default: "—",
          purpose:
            "A first column that, while columns are hidden to fit, opens a row on them as label and value pairs; gone when nothing is hidden.",
        },
        {
          name: "useDataTable().compactColumns.hidden",
          type: "ReadonlySet<string>",
          purpose: "The columns hidden to fit, so a cell can fold a hidden figure under a kept one.",
        },
      ],
      rules: [
        "Below 40rem of table space, horizontal freezing is suspended so every column scrolls inside the card. It follows the room the table's block gives it, a narrow laptop panel included; search and sorting survive the change.",
        "DataTableColumnActions with DataTableColumnSortOptions is the menu version of the sort header.",
        "Past about a hundred rows, put DataTablePagination after DataTable: it pages the sorted, filtered rows, and a new search or filter goes back to page one. Sorting and search still cover every row.",
        "In the toolbar, DataTableSearchFilter comes first and DataTableRowCount last; DataTableActiveFilters follows it on a line of its own, and shows only while a search or filter is set.",
        "A table that a search or filter leaves empty says so, with Reset filters, and one with no data says it has no rows. Add DataTableEmptyBody only to say why there are none, as Empty, error and loading shows.",
        "Scrolling sideways hides the figure a reader came for, on a phone and a laptop alike: mark the few answering columns meta.compact, and put DataTableCompactColumnsToggle in the toolbar to show them all and back.",
        "On a phone a row carries the instrument, its value and its signed change; fold the change under the value when the three do not fit. Put dataTableDetailsColumn() first, so each row opens on the rest, and keep the All columns toggle for a reader who wants the whole grid.",
      ],
      examples: [
        {
          name: "data-table",
          caption:
            "Search, a category filter, one-click sort headers, the row count and a pinned product column; the one product selling under 50 units is marked warning.",
        },
        {
          name: "data-table-filter-bar",
          caption:
            "Opened on the shipments still on the road: a chip for each status picked, each removable, the count left and Reset filters.",
        },
        {
          name: "data-table-filters",
          caption:
            "Search stays in the toolbar; the other filters move into a sheet when space is narrow, and the chips under the toolbar say what the sheet holds.",
        },
        {
          name: "data-table-pagination",
          caption:
            "240 invoices, 10 to a page, with the page size, the rows shown and the page number under the table.",
        },
        {
          name: "data-table-compact",
          caption:
            "The phone layout: product and revenue on the row with the week's change folded under it, a row opening on its category and units, and the All columns toggle.",
        },
      ],
    },
    {
      id: "block-state",
      title: "Empty, error and loading",
      lead: "BlockState stands where a chart's, table's or list's data would, when it has none or the data failed to load; a Skeleton in the block's shape stands there while it loads.",
      imports: [
        "BlockState",
        "Skeleton",
        "DataTableEmptyBody",
        "DataTableEmptyMessage",
        "DataTableEmptyFilteredMessage",
        "DataTableResetFilters",
        "DataTableSkeleton",
      ],
      props: [
        {
          name: "title",
          type: "ReactNode",
          purpose: 'What happened: "No refund today", "Returns failed to load".',
        },
        {
          name: "description",
          type: "ReactNode",
          default: "—",
          purpose: "Why, and what the reader can do about it.",
        },
        {
          name: "action",
          type: "ReactNode",
          default: "—",
          purpose: 'The button that does it: "Retry", "Reset filters".',
        },
        {
          name: "tone",
          type: '"neutral" | "negative"',
          default: '"neutral"',
          purpose: "negative for an error: a faint red wash inside a red border, with an icon, read out as an alert.",
        },
      ],
      rules: [
        'In a chart card it is the placeholder, at the plot\'s height. In place of a list it stands alone. A data table has its own: "No row matches the search" with Reset filters, and "No rows to show". To say why a table is empty, put BlockState inside DataTableEmptyBody, with DataTableEmptyMessage for no data and DataTableEmptyFilteredMessage for no match; DataTableResetFilters is the default\'s button.',
        "Loading draws the block's shape, not a message: placeholder={<Skeleton className=\"size-full\" />} on a chart, DataTableSkeleton under DataTableRoot's isLoading in a table.",
        "An empty block is not an error: keep tone neutral when there is simply nothing to show.",
      ],
      examples: [
        {
          name: "block-state-chart",
          caption:
            "One chart loading, one with nothing to show, and one whose data failed to load, with a Retry button.",
        },
        {
          name: "block-state-table",
          caption:
            "A page overriding a table's own empty message to say why it has no rows, and what a search that matches nothing leaves; a loading table draws skeleton rows.",
        },
        {
          name: "block-state-list",
          caption: "A ranked list with nothing to rank says so in its place.",
        },
      ],
    },
    {
      id: "data-bar",
      title: "Table bars, sparklines",
      lead: "DataBar puts a short bar before a cell's figure, so a column reads as a bar chart without leaving the table.",
      imports: ["DataBar", "Sparkline"],
      props: [
        { name: "value", type: "number", purpose: "The cell's figure; the bar's length is its share of max." },
        {
          name: "max",
          type: "number",
          purpose:
            "The column's largest figure, so every row draws to one scale: Math.max(...rows.map((r) => r.value)).",
        },
        {
          name: "tone",
          type: '"chart" | "sign"',
          default: '"chart"',
          purpose: "sign draws a gain in --positive and a loss in --negative; chart draws every bar in --chart-1.",
        },
        { name: "children", type: "ReactNode", purpose: "The figure, as the page formats it." },
        {
          name: "Sparkline animate",
          type: "boolean",
          default: "true",
          purpose: "Kept for compatibility; Sparkline renders directly as an SVG without animating.",
        },
      ],
      rules: [
        "The bar sits on the figure's line, so the row keeps its height.",
        "A Sparkline in a cell gives each row its recent run.",
      ],
      examples: [
        {
          name: "data-bar",
          caption:
            "Sales as bars to one scale, change in the sign tone, and a sparkline of each store's last ten days.",
        },
      ],
    },
    {
      id: "change-bar",
      title: "Change bars",
      lead: "ChangeBar sets a bar of the change's size beside a cell's Delta, so a column of changes ranks by eye; DataTableFootnote says how to read it.",
      imports: ["ChangeBar", "changeBarMax", "DataTableFootnote"],
      props: [
        { name: "value", type: "number", purpose: "The signed change, as Delta takes it; for pct a fraction." },
        {
          name: "max",
          type: "number",
          purpose:
            "The change that fills the bar: changeBarMax(rows.map((r) => r.change)), the column's largest but for one far past the rest. A larger change fills its bar with a cut through the end.",
        },
        {
          name: "diverging",
          type: "boolean",
          default: "false",
          purpose:
            "Bars grow from a centre line, losses left and gains right. Pass it when the column holds both signs.",
        },
        { name: "format", type: '"pct" | "money"', default: '"pct"', purpose: "How the Delta writes the change." },
        {
          name: "rise",
          type: '"good" | "bad"',
          default: '"good"',
          purpose: "As on Delta: bad for a cost or a debt, so a rise shows in red and a fall in green.",
        },
        {
          name: "DataTableFootnote children",
          type: "ReactNode",
          purpose: "One sentence on the encoding, in a full-width last row after DataTableBody.",
        },
      ],
      rules: [
        "The bars start at the cell's left edge and the figures end at its right, so both line up down the column.",
        "Every row draws to one scale, so give each cell the same max.",
        "The footnote stays at the card's width while a wide table scrolls under it.",
      ],
      examples: [
        {
          name: "change-bar",
          caption:
            "A month's change per region, diverging around a centre line, January's values muted, with a footnote.",
        },
        {
          name: "change-bar-costs",
          caption: 'Delivery cost per region, where a rise is bad news: rise="bad" shows it in red.',
        },
      ],
    },
    {
      id: "change-grid",
      title: "Change grid",
      lead: "ChangeGrid lays out signed changes rows by columns, such as each month of each year, every cell tinted by its sign and size and written with its sign.",
      imports: ["ChangeGrid", "type ChangeGridRow", "type ChangeGridStatus"],
      props: [
        { name: "columns", type: "string[]", purpose: "The column heads, such as the months of a financial year." },
        {
          name: "rows",
          type: "ChangeGridRow[]",
          purpose:
            "{ label, values, total?, status?, key? } per row; values follow columns, null where there is no figure.",
        },
        {
          name: "rows[].total",
          type: "number | null",
          default: "—",
          purpose: "The row's total as the page works it out: returns compound, so the grid never adds them up.",
        },
        {
          name: "rows[].status",
          type: "{ label: string; tone?: Tone }",
          default: "—",
          purpose:
            "Renders a StatusBadge (with tone) or outline Badge (without tone) in a dedicated status column whenever any row sets it.",
        },
        {
          name: "headerRows",
          type: "ChangeGridRow[]",
          default: "—",
          purpose:
            "Untinted benchmark or reference rows pinned at the top of the grid (matching footer), excluded from the colour scale and never reordered by sorting.",
        },
        {
          name: "statusLabel",
          type: "string",
          default: '"Status"',
          purpose: "Heads the status column when any row sets status.",
        },
        {
          name: "sortable",
          type: "boolean",
          default: "false",
          purpose:
            "Turns column headers (and the total column) into sort buttons: first click descending, second ascending, third resets; headerRows and footer stay put.",
        },
        {
          name: "format",
          type: '"pct" | "money"',
          default: '"pct"',
          purpose: "pct takes fractions, 0.025 is 2.5%; money writes amounts short, in one unit for the grid.",
        },
        {
          name: "valueFormatter",
          type: "(value: number) => string",
          default: "—",
          purpose:
            "Writes a figure's size (the grid adds + or −) and overrides format, such as (v) => fixed(v, 2) for a correlation matrix.",
        },
        {
          name: "range",
          type: "number",
          default: "the largest in scale",
          purpose: "The size that takes the deepest tint; give grids that sit together the same range.",
        },
        {
          name: "scale",
          type: '"grid" | "column"',
          default: '"grid"',
          purpose:
            "What a tint is read against. column gives each column its own scale, for columns that differ in size, such as a week's return beside a year's; money then takes each column's own unit.",
        },
        {
          name: "rise",
          type: '"good" | "bad"',
          default: '"good"',
          purpose:
            "As on Delta: bad for a cost or a debt, so a rise is tinted red and a fall green; signs follow the number.",
        },
        {
          name: "footer",
          type: "ChangeGridRow",
          default: "—",
          purpose:
            "A row under the grid with each column's figure as the page works it out, such as each year's total or average when the columns are years; its total sits under the total column.",
        },
        { name: "totalLabel", type: "string", default: '"Total"', purpose: "Heads the total column." },
        { name: "label", type: "string", purpose: "Names the table for a screen reader." },
      ],
      rules: [
        "Every cell writes its figure with its + or −; the tint is the Treemap's five steps of --positive and --negative, so the eye finds the big months without reading colour as the only cue.",
        "A month with no figure is a muted cell marked —; a month with no change is muted and writes 0.",
        "Totals and headerRows are untinted, a footer's too: a benchmark or year is on a different scale from the tinted cells.",
        "Put it in a Card: the cells mix into the card colour. On a phone the grid scrolls sideways; short row labels stay pinned, and long labels that would take more than 45% of a narrow container unpin automatically so every column scrolls freely.",
        "One value per category with no second axis is a BarList or a BarChartCard.",
      ],
      examples: [
        {
          name: "change-grid",
          caption:
            "Sales growth by month for three financial years, the current one part done, with each year's total.",
        },
        {
          name: "change-grid-money",
          caption:
            "Profit and loss by store and quarter, in one money unit, with the year's sum and a footer of all stores.",
        },
        {
          name: "change-grid-costs",
          caption: "Change in cost per meal by kitchen and quarter, where a rise is bad news and tinted red.",
        },
        {
          name: "change-grid-correlation",
          caption:
            "Symmetric strategy correlation matrix from −1.00 to +1.00 using valueFormatter and range={1}, diagonal muted.",
        },
        {
          name: "change-grid-heatmap",
          caption:
            "Multi-horizon sector returns with an untinted Nifty 50 benchmark in headerRows, quadrant status badges, sortable horizon headers and automatic narrow-screen unpinning for long sector names.",
        },
      ],
    },
    {
      id: "slope-chart",
      title: "Slope chart",
      lead: "SlopeChart draws each item as a line from a value on the left to one on the right: one year against the next, or our mix against a benchmark's.",
      imports: ["SlopeChart", "type SlopeItem"],
      props: [
        {
          name: "items",
          type: "SlopeItem[]",
          purpose: "{ name, from, to, key? } per line; from is the left value, to the right.",
        },
        {
          name: "fromLabel, toLabel",
          type: "string",
          purpose: 'Head the two sides: "2025" and "2026", "Region" and "This store".',
        },
        {
          name: "highlighted",
          type: "string[]",
          default: "[]",
          purpose: "Keys, or names, of the lines to draw in --chart-1; the rest stay grey.",
        },
        {
          name: "valueFormatter",
          type: "(value: number) => string",
          default: "useFormat().pct",
          purpose: "Writes the value at each end.",
        },
      ],
      rules: [
        "Lines are grey; pick the two or three the page is about with highlighted, such as the ones furthest from the benchmark. Up is not a gain here, so never colour lines green and red.",
        "Names sit on the left with the left value, the right value on the right; labels that would touch are nudged apart, and each line still starts and ends at its true value.",
        "Put the comparison (last year, the benchmark) on the left and the figure the page is about on the right.",
        "An item without both values (null or NaN) is not drawn and not read out: say on the page how many are left out.",
        "The height follows the number of items. Past about fifteen lines, show the ones that moved most and list the rest in a table.",
        "A change for each item with no shared before and after is a BarList or a ChangeBar column.",
      ],
      examples: [
        {
          name: "slope-chart",
          caption: "A bookshop's sales by channel, last year against this, the two that moved most in colour.",
        },
        {
          name: "slope-chart-market",
          caption:
            "A store's aisles against the region's mix, with long names and the aisles three points apart in colour.",
        },
      ],
    },
    {
      id: "time-series-chart",
      title: "TimeSeriesChart",
      lead: "TradingView Lightweight Charts in theme colours, for anything measured over dates or times that a reader will pan, zoom and read off: a price, its volume, and the measures read against it, in panes on one time axis.",
      imports: [
        "TimeSeriesChartCard",
        "TimeSeriesChart",
        "type TimeSeriesChartPane",
        "type TimeSeriesChartSeries",
        "type TimeSeriesChartPoint",
        "type TimeSeriesChartCandle",
        "type TimeSeriesChartTime",
        "type TimeSeriesChartRange",
        "type TimeSeriesChartPeriod",
        "type TimeSeriesChartDivider",
        "type TimeSeriesChartMarker",
        "type TimeSeriesChartCurve",
      ],
      props: [
        {
          name: "panes",
          type: "TimeSeriesChartPane[]",
          purpose:
            "Top to bottom: { height?, minHeight?, series, levels?, trendLines?, periods?, format?, tickFormat?, leftFormat?, leftTickFormat?, showRangeChange? } per pane. New data in the same panes updates the chart in place and keeps the reader's zoom.",
        },
        {
          name: "panes[].height, panes[].minHeight",
          type: "number",
          default: "—",
          purpose:
            "A pane's height in pixels, legend included. Left out, the first pane follows the width (45% of it, 240 to 420) and a later one takes 120; minHeight raises that floor, 360 for a page's leading price chart.",
        },
        {
          name: "panes[].format, panes[].tickFormat, panes[].leftFormat, panes[].leftTickFormat",
          type: "(value: number) => string",
          default: "two decimals, format",
          purpose:
            'format writes the right-axis legend values and latest-value tag; tickFormat its axis ticks. leftFormat and leftTickFormat do the same for series with yAxis: "left".',
        },
        {
          name: "panes[].periods",
          type: "{ from; to?; label?; low?; high? }[]",
          default: "—",
          purpose:
            "Stretches of time shaded behind the pane's series, such as the last four weeks a takeaway is about, from the first point at or after from to the last at or before to (the last point by default), each named at its right end at the plot's foot: \"last 4 weeks\". With low and high, only that price range, as a box with a hairline edge named above it, such as an opening range.",
        },
        {
          name: "series[].type",
          type: '"line" | "area" | "histogram" | "baseline" | "candlestick" | "stacked-bars"',
          default: '"line"',
          purpose:
            "A line, area, histogram (supports optional negativeColor for any two-direction bars), baseline (supports custom color and negativeColor), candlesticks, or stacked-bars (multiple segments stacked from zero).",
        },
        {
          name: "series[].yAxis",
          type: '"left" | "right"',
          default: '"right"',
          purpose:
            'Which price axis plots this series. Give a second measure in the same pane yAxis: "left" (with leftFormat / leftTickFormat) when comparing two scales directly.',
        },
        {
          name: "series[].curve",
          type: '"linear" | "step"',
          default: '"linear"',
          purpose:
            "How a line, area or baseline runs between points: straight, or in steps for a running total that changes only on some days.",
        },
        {
          name: "series[].data",
          type: "TimeSeriesChartPoint[] | TimeSeriesChartCandle[]",
          purpose:
            'Each { time, value }, or { time, open, high, low, close, marker? } for candlesticks, where marker is { label, position: "above" | "below", tone? }: an arrow and a word at the bar, such as "in" and "out" at a trade. A time is a day, "2026-11-02", or a moment in seconds since 1970, shown in the provider\'s time zone. A null value is a gap in the line.',
        },
        {
          name: "events",
          type: "{ time; label; pane? }[]",
          default: "—",
          purpose:
            "Notes over a pane's first series, at their date or the last point before it. Each text sits clear of the lines, inside the plot; notes that crowd stack, and one with no room keeps its arrow and is written out under the chart with its date.",
        },
        {
          name: "dividers",
          type: "{ time; label?; tone?; stroke? }[]",
          default: "—",
          purpose:
            'Vertical 1px rules spanning every pane at a date or time (snapped to the first point at or after it), labelled beside the rule in the first pane below its legend. tone defaults to "muted"; "accent" draws in the link colour.',
        },
        {
          name: "legend",
          type: '"top" | "side"',
          default: '"top"',
          purpose:
            '"side" lists the first pane\'s series beside the plot, one row each in the page face, ordered by latest value, in place of the name strip and the value tags; under the plot below 860px.',
        },
        {
          name: "toggleSeries",
          type: "boolean",
          default: "false",
          purpose:
            "Makes legend items in panes with more than one series clickable buttons that hide or show matching series across panes without losing zoom.",
        },
        {
          name: "showRangeChange",
          type: "boolean",
          default: "false",
          purpose:
            "Shows each positive series' percentage change from the first visible bar to the last visible bar in its pane's legend, updated live on range switches, zooms and pans. Also available per pane.",
        },
        {
          name: "range, rangeToggle",
          type: '"1M" | "6M" | "1Y" | "All", boolean',
          default: '"All", false',
          purpose: "How much shows first, counted back from the last point, and the buttons that change it.",
        },
        {
          name: "yScale, yScaleToggle",
          type: '"linear" | "log", boolean',
          default: '"linear", false',
          purpose: "The first pane's value axis, and a Log scale switch for it.",
        },
        {
          name: "title, description, action, stale, placeholder, footer",
          type: "ReactNode",
          default: "—",
          purpose: "The card's parts, as on every chart card.",
        },
        {
          name: "onChartReady",
          type: "(context: TimeSeriesChartContext) => (() => void) | void",
          default: "—",
          purpose:
            "Escape hatch receiving { chart, series, color } so an app can attach custom Lightweight Charts plugins, overlays or primitives while keeping Siyahi's theming and layout.",
        },
        {
          name: "credit",
          type: "boolean",
          default: "true",
          purpose:
            "The library's logo on the chart and the credit link under it; pass false on every chart after the first on a page.",
        },
      ],
      rules: [
        "Use it when the x axis is dates or times and the reader gains from zooming or reading exact values: long daily series, prices, anything intraday. Months or categories, bars, stacks and forecasts stay with the chart cards above.",
        "Dragging pans and a pinch zooms. The wheel scrolls the page until the reader clicks into the chart; then it zooms, until the pointer leaves. The All button shows everything again.",
        "Panning, zoom and the crosshair move every pane together. Each pane's legend names its series and gives their values at the crosshair's time, or the latest when the pointer is off the chart.",
        'One measure per pane by default: put unrelated measures in panes of their own, or pair two directly compared scales on one pane with yAxis: "left" and leftFormat.',
        "A pane's format writes its legend values, and its axis ticks unless it has a tickFormat, so give a signed pane a format that writes + and −.",
        "Keep a note to a few lowercase words: on a phone, notes with no room on the plot are written out under the chart.",
        "Levels are dashed lines in the muted colour, such as zero for a net position or 50% for a share; gridlines stay solid.",
        "A baseline and candlesticks draw in the gain and loss colours, so use a baseline only where above the base is a gain, such as profit; a net position that is merely positive or negative stays a line with a zero level.",
        "TimeSeriesChart is the chart alone, for a card you lay out yourself; then put the credit link under one chart on the page.",
      ],
      examples: [
        {
          name: "time-series-chart",
          caption:
            "A year of made-up index closes over two groups' net futures positions and the share of them that is long, with range buttons.",
        },
        {
          name: "time-series-chart-price",
          caption:
            "A leading price chart: one area series, 360px tall on a phone, its axis in whole rupees and its legend to the paisa, with notes on the news that moved it. Opened on its last year, with a Log scale switch.",
        },
        {
          name: "time-series-chart-candles",
          caption: "Candlesticks over volume bars and a gain and loss baseline.",
        },
        {
          name: "time-series-chart-live",
          caption:
            "Readings a minute apart in IST with a gap. Zoom in, then add readings: the view stays where you left it.",
        },
        { name: "time-series-chart-states", caption: "Stale data, and a placeholder while the data loads." },
        {
          name: "time-series-chart-waves",
          caption:
            "An analysis drawn over candles: labelled points on a line, a dashed running leg, levels in a tone, a trend line carried to the edge, opened from a time with room after the last bar.",
        },
        {
          name: "time-series-chart-edge",
          caption:
            "A running total of what a new rule gained over the old one, as a stepped gain and loss baseline from zero, with its last four weeks shaded.",
        },
        {
          name: "time-series-chart-trade",
          caption:
            "A morning's one-minute bars in IST with a breakout trade: the opening range as a box, the entry window shaded, in and out arrows at the bars, and the stop.",
        },
        {
          name: "time-series-chart-equity",
          caption:
            "A strategy's running profit over how far it sat below its best, from drawdowns()' fall in points, with the deepest marked.",
        },
        {
          name: "time-series-chart-sessions",
          caption: "Three sessions of five-minute bars with a hairline at each new day, so a weekend reads as a break.",
        },
        {
          name: "time-series-chart-strategies",
          caption:
            "Multiple strategies and a benchmark over their drawdowns, with an accent vertical divider marking live paper start and clickable legend toggles across both panes.",
        },
        {
          name: "time-series-chart-range-change",
          caption:
            "Base=100 indexed sector indices with showRangeChange: each legend row shows the percentage change across the visible range and updates live on 1M, 6M, 1Y, All, zoom or pan.",
        },
        {
          name: "time-series-chart-dual-axis",
          caption:
            "Zoomable stacked index futures open interest on the left axis with Nifty 50 close on the right axis, over neutral two-direction net flow bars below.",
        },
        {
          name: "time-series-chart-side-legend",
          caption:
            'Nine indices with legend="side": a ranked list beside the plot names every line in full, the grey ones by their place, and leaves the axis clear of value tags.',
        },
      ],
    },
    {
      id: "treemap",
      title: "Treemap",
      lead: "Treemap tiles items by weight and colours each by its signed change, with TreemapLegend for the scale.",
      imports: ["Treemap", "TreemapLegend", "type TreemapItem"],
      props: [
        {
          name: "items",
          type: "TreemapItem[]",
          purpose: "{ name, weight, change, key?, group? } per tile; change is a fraction, or null when unknown.",
        },
        { name: "height", type: "number", purpose: "Fixed height in pixels." },
        {
          name: "range",
          type: "number",
          default: "0.05",
          purpose: "±range takes the deepest heat step, ±5% by default. Give TreemapLegend the same range.",
        },
        {
          name: "rise",
          type: '"good" | "bad"',
          default: '"good"',
          purpose:
            "As on Delta: bad for a cost or a debt, so a rise is tinted red and a fall green. Give TreemapLegend the same rise, so it names the red steps as rises.",
        },
        {
          name: "onHover",
          type: "(item: T | null) => void",
          default: "—",
          purpose:
            "Gets the item under the pointer, null on a group's name or off the map: drive a tooltip or a highlight.",
        },
        {
          name: "selected",
          type: "T | null",
          default: "—",
          purpose: "The tile that carries a ring, matched by key; pass back what onSelect gave.",
        },
        {
          name: "onSelect",
          type: "(item: T | null) => void",
          default: "—",
          purpose: "Gets a tapped tile, and null on a second tap or a tap anywhere else.",
        },
      ],
      rules: [
        "Heat is five steps of --positive and --negative mixed toward the card colour, the deepest at ±range.",
        'A change of null is a muted tile marked "—".',
        "Items with a group sit together under its name, which draws even for a group of one.",
        "Give items a key when names repeat, such as one city selling through two channels.",
        "A phone has no hover, so a tap selects a tile. The selection is the page's state, so a filter that drops the item drops its ring too.",
        "A tile too small for its name and change is written out under the map, so neither needs a hover: a few in a line, more as what fell and what rose most, with the rest one press away.",
        "TreemapLegend draws five steps of loss, no change and five of gain, each swatch naming its span on hover.",
      ],
      examples: [
        {
          name: "treemap",
          caption:
            "Cities grouped by region, with a hover tooltip, tap to select and the selection printed under the map.",
        },
        {
          name: "treemap-costs",
          caption: 'A café chain\'s costs by line, where a rise is bad news: the map and its legend take rise="bad".',
        },
      ],
    },
    {
      id: "flow-chart",
      title: "Flow chart",
      lead: "FlowChartCard draws where money, orders or people went: a band from each source to each target, as thick as its amount.",
      imports: ["FlowChartCard", "type FlowItem"],
      props: [
        {
          name: "items",
          type: "FlowItem[]",
          purpose:
            "{ from, to, value } per amount, in any order. Rows with the same from and to add up; a value not above zero is not drawn.",
        },
        {
          name: "totalLabel",
          type: "string",
          purpose:
            'Names the sum of every amount, shown over the chart while nothing is picked, such as "Bought in all".',
        },
        {
          name: "colors",
          type: "Record<string, ChartColor>",
          default: "—",
          purpose:
            "A source's colour by its name, for one that has a colour elsewhere on the page. The rest take the chart slots in order, and grey past the fifth.",
        },
        {
          name: "valueFormatter",
          type: "(value: number) => string",
          default: "useFormat().money",
          purpose: "Writes an amount. Use moneyCompact where full amounts would crowd a phone.",
        },
        {
          name: "height",
          type: "number",
          default: "56px a name, 200px at least",
          purpose: "The bands' height in pixels.",
        },
      ],
      rules: [
        "Use it for one total split two ways at once, such as each broker's buying by asset class. For one split, use DistributionBar or BarList.",
        "Keep each side to about six names: group the small ones as Other in the page's data.",
        "Pointing at a band or a name shows its amount over the chart and fades the rest; a tap or Enter holds it, and a second one lets go. The arrow keys walk the marks from one Tab stop.",
        "Amounts moving are not a gain or a loss, so sources take chart colours, never green and red.",
      ],
      examples: [
        {
          name: "flow-chart",
          caption: "A café's sales channels on the left and what they paid for on the right.",
        },
      ],
    },
    {
      id: "scatter-chart",
      title: "Scatter chart",
      lead: "ScatterChartCard plots each item as a dot by two measures, such as size against growth, with the leading names beside their dots.",
      imports: [
        "ScatterChartCard",
        "type ScatterPoint",
        "type ScatterTrailStep",
        "type ScatterTrailSelection",
        "type ScatterDetail",
        "type ScatterQuadrants",
      ],
      props: [
        {
          name: "points",
          type: "ScatterPoint[]",
          purpose:
            "{ name, x, y, key?, size?, trail? } per dot, most important first; y is null when unknown and the dot is not drawn.",
        },
        {
          name: "points[].trail",
          type: "ScatterTrailStep[]",
          default: "—",
          purpose:
            "Historical { x, y, label? } positions ordered oldest to newest ending at (x, y), drawn as a connected trajectory with progressive dots leading into the head. Hovering or selecting a point dims other trails.",
        },
        {
          name: "points[].size",
          type: "number",
          default: "—",
          purpose: "A weight, such as revenue: the dot's area follows it. Give every point a size, or none.",
        },
        {
          name: "quadrants",
          type: "{ x, y, labels?, tones? }",
          default: "—",
          purpose:
            "Dashed lines at x and y split the plot into four; labels names the corners and tones gives each quadrant a subtle surface wash and colours points and trails inside it.",
        },
        {
          name: "sizeLabel, sizeFormatter",
          type: "string, (value: number) => string",
          default: '"Size", locale numbers',
          purpose: "The size's row in the tooltip.",
        },
        {
          name: "height",
          type: "number",
          default: "fits the width",
          purpose: "Height of the plot in pixels. Left out, 45% of the plot's width, from 240px to 420px.",
        },
        { name: "xLabel, yLabel", type: "string", purpose: "What each axis measures, written along it." },
        {
          name: "xScale, yScale",
          type: '"linear" | "log"',
          default: '"linear"',
          purpose:
            "log spreads values that run from tiny to large across powers of ten, ticked at 1, 2 and 5; linear ticks in round steps. With a toggle, the first selection.",
        },
        {
          name: "xScaleToggle, yScaleToggle",
          type: "boolean",
          default: "false",
          purpose:
            'A Log scale switch for that axis at the end of the header\'s row, named "<axis label> scale" for a screen reader. With both, each shows its axis label.',
        },
        {
          name: "xFormatter, yFormatter",
          type: "(value: number) => string",
          default: "locale numbers",
          purpose: "The ticks and the tooltip's figures.",
        },
        {
          name: "labels",
          type: "number",
          default: "every point",
          purpose:
            "How many points get their name beside the dot, at most. Left out, up to twelve with no room are written out under the plot.",
        },
        {
          name: "details",
          type: "(point: T) => ScatterDetail[]",
          default: "the two figures",
          purpose:
            'The tooltip\'s rows under the name, each [label, figure], such as ["Sales", "₹9.8L"]; a screen reader hears them too.',
        },
        {
          name: "selected, onSelect",
          type: "T | null, (point: T | null) => void",
          default: "—",
          purpose:
            "The ringed point, matched by key. A tap, Enter or Space selects; a second one, Escape or a tap on the plot clears.",
        },
        {
          name: "onSelectTrailPoint",
          type: "(selection: ScatterTrailSelection<T> | null) => void",
          default: "—",
          purpose:
            "Gets a tapped historical stop along a point's trail ({ point, step, index }), or null when cleared; hovering any trail dot also surfaces its label and coordinates in a tooltip.",
        },
        {
          name: "title, description, action, footer",
          type: "ReactNode",
          default: "—",
          purpose: "As on the other chart cards.",
        },
      ],
      rules: [
        "Use it when the question is how two measures relate across many items, such as 80 stores' size and growth; a few items read better as a bar list.",
        "Give points most important first: labels go to the earliest points that have room.",
        "Every dot takes one colour unless quadrants.tones assigns meaning tones to quadrants (such as Leading, Improving, Weakening, Lagging); categories such as a region stay neutral (DESIGN.md) in details.",
        "When points carry trail trajectories, hovering or selecting one point dims other trails and dots so a single path reads cleanly.",
        "A name goes beside its dot only where it covers no other name and no other dot; the rest are in the tooltip, so names never pile up.",
        "A point with a null y is not drawn: say on the page how many are left out.",
        "Log draws an axis only when every value on it is above zero; otherwise the axis is linear and its Log scale switch is disabled, with the reason beside it. A share or a size is positive, so its axis can switch; a growth that goes below zero cannot.",
        "Sized dots are a faint tint inside a full edge with a card-coloured ring outside it, the largest drawn first, so overlapping dots keep their outlines and a small one is never hidden. Area, not radius, follows size; a size that is not a positive number draws the smallest dot.",
        "Corner names sit in a band the axis keeps above and below the data, so no dot covers them; a name that cannot fit its quadrant in two lines is left out. On a log axis a split at or below zero draws nothing. Ticks, the split, the names and the zero line follow a switch of scale.",
        'Split at a value that means something to the reader, usually zero for two changes, and name each corner for what it means, not its sign: "Dearer, sells less".',
        "A phone has no hover, so a tap selects a dot. With onSelect, Tab reaches the dots and the arrow keys walk them left to right. The selection is the page's state, so a filter that drops the point drops its ring too.",
      ],
      examples: [
        {
          name: "scatter-chart",
          caption:
            "Stores by share of sales and growth, the size axis on log first with a Log scale switch beside a scope badge, a tap to select and one store left out.",
        },
        {
          name: "scatter-chart-quadrants",
          caption:
            "A grocer's products by change in price and in units sold, split at zero into four named corners, each dot sized by revenue.",
        },
        {
          name: "scatter-chart-scales",
          caption:
            "Products by units sold and price, both axes on log first with a named Log scale switch each, split into named corners.",
        },
        {
          name: "scatter-chart-trails",
          caption:
            "Relative Rotation Graph of equity sectors with five-week trails, progressive trail dots, subtle quadrant washes and hover or tap isolation.",
        },
      ],
    },
    {
      id: "heatmaps",
      title: "Heatmaps",
      lead: "Calendar, weekday by hour and status timeline heatmaps from the @heatmap registry.",
      imports: ["CalendarHeatmap", "WeekdayHeatmap", "StatusHeatmap"],
      props: [
        {
          name: "CalendarHeatmap signed",
          type: "boolean",
          default: "false",
          purpose:
            "Colours each day green or red by its sign, deeper the larger it is, for a daily profit or loss; the legend shows the loss and gain steps.",
        },
        {
          name: "CalendarHeatmap range",
          type: "number",
          default: "the largest day",
          purpose: "With signed: the size that takes the deepest step; give calendars shown together the same range.",
        },
        {
          name: "CalendarHeatmap weekdays",
          type: "readonly (0 | 1 | 2 | 3 | 4 | 5 | 6)[]",
          default: "every day",
          purpose:
            "The days of the week to draw, 0 Sunday to 6 Saturday: [1, 2, 3, 4, 5] for trading or working days, so the weekend takes no empty rows. Days left out are not drawn, scaled or counted.",
        },
      ],
      rules: [
        "Counts fade in --chart-1.",
        "A signed calendar uses the Treemap's and ChangeGrid's heat steps inside a full-colour edge, a loss round and a gain square, so the sign never rests on colour alone. A day with no change, or no figure (NaN, Infinity, or no entry, such as a market holiday), is muted inside the field edge, and the legend says so. Pass CalendarHeatmapLegend a valueFormatter, so its scale line says where the deepest step sits. Write the picked day's figure with its sign.",
      ],
      examples: [
        {
          name: "heatmap-calendar",
          caption: "A year of working days, each coloured by its count of deploys, with the weekend left out.",
        },
        {
          name: "heatmap-calendar-signed",
          caption:
            "Six months of a café's daily profit or loss, signed: square green days made money, round red days lost it.",
        },
        { name: "heatmap-weekday", caption: "Support tickets by weekday and office hour." },
        {
          name: "heatmap-status",
          caption:
            "Sixty days of an API's status: healthy in quiet grey inside an outline, degraded as a half bar in --warning, critical as a full bar in --destructive, days with no reading hollow and dashed.",
        },
      ],
    },
    {
      id: "ranked-list",
      title: "Ranked list",
      lead: "dashboardcn's BarList: ranked counts or amounts by category, each row a name, a bar and a figure, for top-N and needs-attention lists.",
      imports: ["BarList", "type BarListItem"],
      props: [
        {
          name: "data",
          type: "BarListItem[]",
          purpose:
            "{ name, value, href?, icon?, detail?, key? } per row; detail, such as a Delta, sits after the label.",
        },
        {
          name: "valueFormatter",
          type: "(value: number) => string",
          default: "—",
          purpose: "Writes each row's figure.",
        },
        {
          name: "max",
          type: "number",
          default: "the largest value",
          purpose: "The value a full bar stands for; give two lists the same max to draw them on one scale.",
        },
        {
          name: "sortOrder",
          type: '"descending" | "ascending" | "none"',
          default: '"descending"',
          purpose: "Row order.",
        },
        { name: "color", type: "string", default: "var(--chart-1)", purpose: "The bars' colour." },
        {
          name: "showPercentage",
          type: "boolean",
          default: "false",
          purpose: "Each row's share of the total beside its value.",
        },
        { name: "onItemClick", type: "(item: BarListItem) => void", default: "—", purpose: "Makes each row a button." },
      ],
      rules: [
        "Values over an ordered axis, such as time, go in BarChartCard.",
        "A row's detail keeps its own colour; a long label truncates before the detail does.",
      ],
      examples: [
        { name: "bar-list", caption: "Customers that need attention, each drop as a Delta after its name." },
        { name: "bar-list-sides", caption: "The biggest rises and falls as two lists sharing one max." },
        {
          name: "bar-list-labels",
          caption: "Long category names that stay readable beside their counts in a narrow panel.",
        },
      ],
    },
    {
      id: "stacked-bar",
      title: "Stacked bar",
      lead: "dashboardcn's DistributionBar: one bar split into parts, each carrying its name and its share or value where it has room.",
      imports: ["DistributionBar", "type DistributionSegment"],
      props: [
        {
          name: "segments",
          type: "DistributionSegment[]",
          purpose: "{ name, value, color?, key? }; colours default to --chart-1 onward, var(--muted) for free space.",
        },
        {
          name: "max",
          type: "number",
          default: "the positive total",
          purpose: "Fixes the scale, for a budget or capacity the segments do not fill; the legend then gives values.",
        },
        {
          name: "min",
          type: "number",
          default: "the negative total, or 0",
          purpose:
            "Below zero, a negative segment stacks leftward from zero, so losses and gains pull against each other.",
        },
        {
          name: "markers",
          type: "{ at: number; label?: string }[]",
          default: "—",
          purpose: "A labelled line at a limit.",
        },
        {
          name: "highlighted",
          type: "string | null",
          default: "null",
          purpose: "The segment, by key or name, to keep solid; the rest fade.",
        },
        {
          name: "onHover",
          type: "(segment: DistributionSegment | null) => void",
          default: "—",
          purpose: "Gets the segment under the pointer, to drive a readout.",
        },
        {
          name: "valueFormatter",
          type: "(value: number) => string",
          default: "—",
          purpose: "Writes values in the legend.",
        },
        {
          name: "showLegend",
          type: "boolean",
          default: "true",
          purpose:
            "Each part's name and figure: on the part where they fit, and in a legend under the bar where they do not.",
        },
        { name: "showValues", type: "boolean", default: "false", purpose: "Values in the legend as well as shares." },
      ],
      rules: [
        "A ranked list of categories is a BarList, not a stacked bar.",
        "Parts may share a colour, such as green and red for up and down: names stand on the parts, and in the legend each part without room stands over a line of its own length rather than beside a swatch.",
      ],
      examples: [
        {
          name: "distribution-bar-funds",
          caption: "Eight funds in green and red, each named on its own part; the ones too small are listed under it.",
        },
        { name: "distribution-bar-budget", caption: "A memory budget on a fixed 0–12 GiB scale with a limit marker." },
        {
          name: "distribution-bar-tug",
          caption: "Finished campaigns' losses left of zero and gains right, with a readout of the hovered one.",
        },
      ],
    },
    {
      id: "target-rows",
      title: "Target rows",
      lead: "TargetRows sets each figure against its target as a bullet row: a solid bar for the value, a tall tick for the target, grey bands for the ranges that matter.",
      imports: ["TargetRows", "type TargetRow", "type TargetStatus"],
      props: [
        {
          name: "rows",
          type: "TargetRow[]",
          purpose: "{ label, value, target, detail?, bands?, status?, key? } per row.",
        },
        {
          name: "rows[].bands",
          type: "[number, number][]",
          default: "—",
          purpose: "Ranges behind the bar; each later band is a grey step darker, so list the widest first.",
        },
        {
          name: "rows[].status",
          type: "TargetStatus",
          default: "—",
          purpose: '{ kind: "met" | "missed" | "warning", label }: ✓, — or an amber ⚠ before the label.',
        },
        {
          name: "domain",
          type: "[number, number]",
          default: "0 to the largest figure",
          purpose: "The scale every row shares, so rows compare.",
        },
        {
          name: "valueFormatter",
          type: "(value: number) => string",
          default: "useFormat().count",
          purpose: "Writes the value and the target.",
        },
      ],
      rules: [
        "Bands are neutral greys; never shade them red, amber and green. The bar stays foreground whether it beat the target or not; the status says which.",
        "Keep warning for a real problem, such as drift far enough to act on; a plain miss is —.",
        "Say how to read the bands in a line above the rows.",
        "On a card narrower than about 32rem the label and value stack above the track.",
      ],
      examples: [
        {
          name: "target-rows",
          caption: "Team spend against the budget, with ±5 and ±2 point bands and a review warning.",
        },
      ],
    },
    {
      id: "range-position",
      title: "Range position",
      lead: "RangePosition shows how far a value sits between a low and a high, such as today's response time in its 30-day range.",
      imports: ["RangePosition"],
      props: [
        { name: "low, high, value", type: "number", purpose: "The range's ends and where the value sits in it." },
        { name: "lowLabel, highLabel", type: "string", default: '"Low", "High"', purpose: "Names the ends." },
        {
          name: "caption",
          type: "ReactNode",
          default: '"of the way up the range"',
          purpose: "Follows the percentage in the full variant.",
        },
        {
          name: "valueFormatter",
          type: "(value: number) => string",
          default: "useFormat().money",
          purpose: "Writes the ends and the value.",
        },
        {
          name: "variant",
          type: '"full" | "compact"',
          default: '"full"',
          purpose: "compact fits a table cell: the ends' figures either side of the track.",
        },
      ],
      rules: [
        "A value outside the range pins the thumb to the nearer end.",
        "In a table, sort the column by the position, (value − low) / (high − low), not by the value.",
      ],
      examples: [
        {
          name: "range-position",
          caption: "One service in its 30-day range, beside the fastest, slowest and today's figure.",
        },
        {
          name: "range-position-table",
          caption: "The compact variant in a services table, sortable by how far up its range each one sits.",
        },
      ],
    },
    {
      id: "delta",
      title: "Delta",
      lead: "A signed figure in the text colour with its + or −, and a trend icon in --positive or --negative: the sign and the icon's shape carry the direction, so colour is never the only cue. In a table it is the figure alone, bad news in red.",
      imports: ["Delta"],
      props: [
        { name: "value", type: "number", purpose: "The signed change; for pct a fraction, 0.025 is 2.5%." },
        { name: "format", type: '"pct" | "money"', default: '"pct"', purpose: "How the figure is written." },
        {
          name: "rise",
          type: '"good" | "bad"',
          default: '"good"',
          purpose:
            "Whether a rise is good news. bad, for a cost, a debt or a fear gauge, shows a rise in red and a fall in green; the sign and arrow still follow the number.",
        },
      ],
      examples: [
        { name: "delta", caption: "Gains, a loss and no change, as a percentage and as money." },
        {
          name: "delta-rise-bad",
          caption:
            "Changes where a rise is bad news, India VIX and costs: the colours swap, the signs and arrows do not.",
        },
      ],
    },
    {
      id: "local-time",
      title: "LocalTime",
      lead: "A time in the configured zone with the zone written, and the viewer's own clock in a tooltip.",
      imports: ["LocalTime"],
      props: [
        { name: "value", type: "Date | number | string", purpose: "The moment to show." },
        {
          name: "withDate",
          type: "boolean",
          default: "false",
          purpose: "Puts the date, in the same zone and the provider's locale, before the time, for daily snapshots.",
        },
      ],
      examples: [{ name: "local-time", caption: "A time alone and with its date." }],
    },
    {
      id: "formatters",
      title: "Formatters",
      lead: "useFormat() returns count, number, money, moneyCompact, countCompact, fixed, multiple, pct, time and dateTime bound to the nearest SiyahiProvider, so a page never formats a number itself.",
      imports: ["useFormat", "SiyahiProvider", "signed"],
      props: [
        {
          name: "count",
          type: "(value: number) => string",
          purpose: "A whole number in the locale's grouping: 1,53,110.",
        },
        {
          name: "number",
          type: "(value: number) => string",
          purpose:
            "A number in the locale's grouping with only the decimals it has, up to three: 0.25. What a chart writes for a value with no formatter.",
        },
        {
          name: "money",
          type: "(value: number, fractionDigits?: number) => string",
          purpose: "An amount in the locale's currency.",
        },
        {
          name: "moneyCompact",
          type: "(value: number, scale?: number, fractionDigits?: number) => string",
          purpose:
            "A short amount, ₹2.4L. In an Indian-region locale amounts under one lakh print in full; in en-IN crore takes a space at every size, ₹900 Cr and ₹3,412 Cr, and a lakh crore reads ₹1.2L Cr. scale puts an axis's ticks in one unit; fractionDigits keeps more decimals for a headline, ₹1.245 Cr.",
        },
        {
          name: "countCompact",
          type: "(value: number, scale?: number) => string",
          purpose:
            "A short count in the units moneyCompact writes money in: 4L and 1.2 Cr in en-IN, 400K in en-US, under one lakh in full in an Indian-region locale. scale puts an axis's ticks in one unit: 4L, 2L, 0, −2L.",
        },
        {
          name: "fixed",
          type: "(value: number, fractionDigits?: number) => string",
          purpose: "A number in the locale's grouping with exactly fractionDigits decimals, two by default: 24,312.45.",
        },
        {
          name: "multiple",
          type: "(value: number, fractionDigits?: number) => string",
          purpose: "A ratio as a multiple, one decimal by default: 2.4×.",
        },
        {
          name: "pct",
          type: "(value: number, fractionDigits?: number) => string",
          purpose: "A fraction as a percentage.",
        },
        {
          name: "time",
          type: "(value, { withDate? }) => string",
          purpose: "A time with its zone; withDate writes the date first: 20 Oct 2026, 14:30 IST.",
        },
        {
          name: "dateTime",
          type: "(value, options?: Intl.DateTimeFormatOptions) => string",
          purpose:
            "A date, 20 Oct 2026, or the parts options name, in the locale's zone unless they name one; September is Sep.",
        },
        {
          name: "signed",
          type: "(value: number, write: (size: number) => string) => string",
          purpose:
            "A change in plain text with its + or −, its size written by a formatter: signed(-18400, money) is −₹18,400. Imported on its own, not from useFormat().",
        },
      ],
      rules: [
        "A nested SiyahiProvider changes the locale for its subtree.",
        "The formatters write a negative figure with the minus sign, −2.1%, never a hyphen, and add no plus; a signed figure goes through Delta, which adds the arrow, or signed in plain text.",
        "A negative that rounds to zero is written as zero, with no sign: pct(-0.0001) is 0.0%, and signed gives it neither + nor −.",
      ],
      examples: [
        {
          name: "formatters",
          caption: "Each formatter call in the default en-IN locale and under a nested en-US provider.",
        },
      ],
    },
  ],
};
