// A page compiled as The Book is, with exactOptionalPropertyTypes, against the built package's declarations: a
// prop the page sets only sometimes is written `prop: cond ? value : undefined`, which `prop?: T` alone rejects.
// `pnpm --filter @siyahi/ui typecheck` compiles it after the build; the lint rule
// siyahi/optional-accepts-undefined keeps every other optional prop in the package the same.
import type * as ui from "@siyahi/ui";

declare const loss: boolean;
declare const label: string | undefined;
declare const pick: ((label: string) => void) | undefined;

export const strip = {
  label: "Penalties",
  value: "₹1,200",
  tone: loss ? "negative" : undefined,
  change: loss ? -0.04 : undefined,
  changeFormat: loss ? "pct" : undefined,
  note: label,
  trend: loss ? [3, 2, 1] : undefined,
  stale: loss ? "3 Nov" : undefined,
  disabled: loss ? true : undefined,
} satisfies ui.MetricStripItem;

export const strips = { items: [strip], selected: label, onSelect: pick } satisfies ui.MetricStripProps;

export const body = {
  getRowTone: loss ? () => "negative" : undefined,
  getRowMemoKey: undefined,
} satisfies ui.DataTableBodyProps<{ id: string }>;

export const callout = { tone: loss ? "warning" : undefined } satisfies ui.CalloutProps;

export const chart = {
  title: "Sales",
  height: 240,
  data: [{ day: "Mon", value: 1 }],
  xKey: "day",
  series: [
    {
      key: "value",
      label: "Value",
      color: "var(--chart-1)",
      negativeColor: loss ? "var(--negative)" : undefined,
      negativeLabel: label,
      yAxis: loss ? "right" : undefined,
    },
  ],
  rightAxis: loss
    ? {
        label,
        valueFormatter: loss ? String : undefined,
        tickFormatter: loss ? (v) => String(v) : undefined,
        domain: loss ? [0, 100] : undefined,
        ticks: loss ? [0, 50, 100] : undefined,
      }
    : undefined,
  referenceLines: loss ? [{ y: 50, yAxis: loss ? "right" : undefined, label }] : undefined,
  stale: label,
  today: loss ? "Mon" : undefined,
  yScaleToggle: loss ? true : undefined,
} satisfies ui.LineChartCardProps<{ day: string; value: number }, "day">;

export const dualAxisBarChart = {
  title: "Positioning",
  data: [{ day: "Mon", long: 10, short: 20, close: 25000 }],
  xKey: "day",
  series: [
    { key: "long", label: "Long", color: "var(--positive)" },
    { key: "short", label: "Short", color: "var(--negative)" },
  ],
  lines: [{ key: "close", label: "Close", color: "var(--chart-1)", yAxis: loss ? "right" : undefined }],
  stacked: loss ? "percent" : undefined,
  curve: loss ? "linear" : undefined,
  legendPosition: loss ? "top" : undefined,
  periods: loss ? [{ from: "Mon", to: loss ? "Mon" : undefined, label }] : undefined,
  annotations: loss
    ? [
        {
          x: "Mon",
          y: loss ? 25000 : undefined,
          yAxis: loss ? "right" : undefined,
          label: "peak",
          color: loss ? "var(--chart-1)" : undefined,
        },
      ]
    : undefined,
  rightAxis: chart.rightAxis,
} satisfies ui.BarChartCardProps<{ day: string; long: number; short: number; close: number }, "day">;

// Settings and options a component inherits from elsewhere take undefined too.
export const provider = {
  locale: { currency: loss ? "USD" : undefined },
  children: null,
} satisfies ui.SiyahiProviderProps;

export const sidebar = {
  navMain: [],
  collapsible: loss ? "none" : undefined,
  side: loss ? "right" : undefined,
} satisfies ui.AppSidebarProps;

export const groupedSidebar = {
  navGroups: loss ? [{ label: "Market view", items: [] }] : undefined,
  navLabel: label,
} satisfies ui.AppSidebarProps;

export const changeGrid = {
  label: "Correlation",
  columns: ["A"],
  headerRows: loss
    ? [{ label: "Benchmark", values: [0.05], total: loss ? 0.1 : undefined, status: { label: "Index" } }]
    : undefined,
  rows: [
    {
      label: "A",
      values: [null],
      total: loss ? 0.1 : undefined,
      status: loss ? { label: "Leading", tone: loss ? "positive" : undefined } : undefined,
    },
  ],
  valueFormatter: loss ? String : undefined,
  range: loss ? 1 : undefined,
  statusLabel: label,
  sortable: loss ? true : undefined,
} satisfies ui.ChangeGridProps;

export const scatterCard = {
  title: "Rotation",
  xLabel: "Ratio",
  yLabel: "Momentum",
  points: [
    {
      name: "Health Care",
      x: 102,
      y: 101,
      trail: loss ? [{ x: 100, y: 100, label }] : undefined,
    },
  ],
  quadrants: loss
    ? {
        x: 100,
        y: 100,
        labels: { topRight: label },
        tones: { topRight: loss ? "positive" : undefined, bottomLeft: loss ? "negative" : undefined },
      }
    : undefined,
  onSelectTrailPoint: loss ? () => {} : undefined,
} satisfies ui.ScatterChartCardProps<ui.ScatterPoint>;

declare const pinning: Parameters<typeof ui.DataTableRoot<{ id: string }>>[0]["onColumnPinningChange"];
export const root = {
  data: [{ id: "a" }],
  columns: [],
  children: null,
  onColumnPinningChange: loss ? pinning : undefined,
} satisfies Parameters<typeof ui.DataTableRoot<{ id: string }>>[0];

export const dualAxisAreaChart = {
  title: "Allocation",
  data: [{ day: "Mon", equity: 60, debt: 40, index: 25000 }],
  xKey: "day",
  series: [
    { key: "equity", label: "Equity", color: "var(--chart-1)" },
    { key: "index", label: "Index", color: "var(--chart-2)", yAxis: loss ? "right" : undefined },
  ],
  stacked: loss ? "percent" : undefined,
  legendPosition: loss ? "top" : undefined,
  rightAxis: chart.rightAxis,
} satisfies ui.AreaChartCardProps<{ day: string; equity: number; debt: number; index: number }, "day">;

export const timeSeries = {
  panes: [
    {
      height: loss ? 120 : undefined,
      series: [
        {
          type: "histogram",
          label: "Net contracts",
          color: "var(--chart-1)",
          negativeColor: loss ? "var(--chart-2)" : undefined,
          yAxis: loss ? "left" : undefined,
          data: [{ time: "2026-11-02", value: -1 }],
        },
        {
          type: "stacked-bars",
          label: "Open interest",
          yAxis: loss ? "left" : undefined,
          segments: [{ key: "long", label: "Long", color: "var(--positive)" }],
          data: [{ time: "2026-11-02", values: { long: 100 } }],
        },
        { type: loss ? "area" : undefined, label: "Close", color: "var(--chart-1)", data: [] },
        {
          type: "baseline",
          label: "Gain",
          base: loss ? 100 : undefined,
          color: loss ? "var(--chart-1)" : undefined,
          negativeColor: loss ? "var(--chart-2)" : undefined,
          data: [{ time: "2026-11-02", value: null }],
        },
      ],
      levels: [{ value: 0, label, yAxis: loss ? "left" : undefined }],
      format: loss ? String : undefined,
      leftFormat: loss ? String : undefined,
      leftTickFormat: loss ? String : undefined,
      showRangeChange: loss ? true : undefined,
    },
  ],
  events: loss ? [{ time: "2026-11-02", label: "Nov 2026", pane: loss ? 1 : undefined }] : undefined,
  dividers: loss
    ? [{ time: "2026-11-02", label, tone: loss ? "accent" : undefined, stroke: loss ? "dashed" : undefined }]
    : undefined,
  toggleSeries: loss ? true : undefined,
  showRangeChange: loss ? true : undefined,
  range: loss ? "1M" : undefined,
  onZoom: loss ? () => {} : undefined,
  onChartReady: loss ? () => () => {} : undefined,
  scale: loss ? "log" : undefined,
  credit: loss ? false : undefined,
  "aria-label": label,
} satisfies ui.TimeSeriesChartProps;

export const timeSeriesCard = {
  title: "Close",
  panes: timeSeries.panes,
  dividers: timeSeries.dividers,
  toggleSeries: loss ? true : undefined,
  showRangeChange: loss ? true : undefined,
  range: loss ? "1Y" : undefined,
  rangeToggle: loss ? true : undefined,
  yScale: loss ? "log" : undefined,
  yScaleToggle: loss ? true : undefined,
  stale: loss ? "3 Nov" : undefined,
} satisfies ui.TimeSeriesChartCardProps;

export const floatingBar = {
  "aria-label": "Timeframe",
  "aria-controls": label,
  label,
  className: label,
  children: null,
} satisfies ui.FloatingBarProps;
