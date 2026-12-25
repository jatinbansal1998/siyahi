import { cn } from "cn";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  AreaSeries,
  BaselineSeries,
  CandlestickSeries,
  createSeriesMarkers,
  HistogramSeries,
  LineSeries,
  LineStyle,
  LineType,
  PriceScaleMode,
  type AutoscaleInfo,
  type BarPrice,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type MouseEventParams,
  type SeriesDefinition,
  type SeriesType,
  type Time,
} from "lightweight-charts";
import { useLocale } from "@siyahi/ui/components/siyahi/siyahi-provider";
import { ChartDividers, type ChartDivider } from "@siyahi/ui/lib/chart-dividers";
import { ChartLevelLabels, type ChartLevelLabel } from "@siyahi/ui/lib/chart-level-labels";
import { ChartNotes, type ChartNote } from "@siyahi/ui/lib/chart-notes";
import { ChartPeriods, type ChartPeriod } from "@siyahi/ui/lib/chart-periods";
import { ChartSessions } from "@siyahi/ui/lib/chart-sessions";
import { StackedBarsSeries, type StackedBarData } from "@siyahi/ui/lib/chart-stacked-bars";
import { ChartTrendLines } from "@siyahi/ui/lib/chart-trend-lines";
import { fittedChartHeight, type ChartColor } from "@siyahi/ui/lib/chart-series";
import {
  createThemedChart,
  timeLabels,
  timeSeconds,
  visibleRangeChange,
  type ThemeColor,
  type ThemedChart,
  type TimedValue,
} from "@siyahi/ui/lib/lightweight-chart";
import { textWidth } from "@siyahi/ui/lib/fit-text";
import { pct, signed } from "@siyahi/ui/lib/format";
import { defaultLocale, type SiyahiLocale } from "@siyahi/ui/lib/locale";
import { wordsWithRoom } from "@siyahi/ui/lib/marks-room";
import type { AxisScale } from "@siyahi/ui/lib/ticks";
import { useElementWidth } from "@siyahi/ui/lib/use-element-width";

/** A day as "2026-11-02", or a moment as seconds since 1970 (UTC). One kind per chart. */
export type TimeSeriesChartTime = string | number;

/** A null value is a gap in the line. */
export interface TimeSeriesChartPoint {
  time: TimeSeriesChartTime;
  value: number | null;
  /**
   * Written at the point of a line, with a dot in the line's colour: above it where it is higher than the points
   * either side, below it where lower. Such as a wave count's "1", "2", "3" at its turning points.
   */
  label?: string | undefined;
}

/** How a line is drawn: solid, or dashed or dotted for one that is provisional or only context. */
export type TimeSeriesChartStroke = "solid" | "dashed" | "dotted";

/** A dashed line across a pane at one value, which its axis tags. */
export interface TimeSeriesChartLevel {
  value: number;
  /**
   * Its name, such as "stop", written on the line at an end of the plot clear of the series. One that only repeats
   * the axis' tag ("50%" at 50%) is left out.
   */
  label?: string | undefined;
  /** The muted colour by default; a tone for a level that means something, such as "negative" for a stop. */
  tone?: "positive" | "negative" | "warning" | undefined;
  /** Dashed by default. */
  stroke?: TimeSeriesChartStroke | undefined;
  /** Which price axis this level sits on: "right" by default, or "left" for a dual-axis pane. */
  yAxis?: "left" | "right" | undefined;
}

/** A straight line through two points of a pane, such as a triangle's side; drawn hairline and dotted, muted. */
export interface TimeSeriesChartTrendLine {
  /** Each at a time the pane's first series has a point at. */
  from: { time: TimeSeriesChartTime; value: number };
  to: { time: TimeSeriesChartTime; value: number };
  /** Carries the line on past `to` to the plot's right edge, where the two sides of a triangle meet. */
  extend?: boolean | undefined;
}

/** A stretch of time shaded behind a pane's series, such as the last four weeks a page's takeaway is about. */
export interface TimeSeriesChartPeriod {
  /** Taken to the pane's first point at or after it. */
  from: TimeSeriesChartTime;
  /** Taken to the pane's last point at or before it; the last point by default. */
  to?: TimeSeriesChartTime | undefined;
  /** A few lowercase words at the shade's right end, at the plot's foot (above a box), such as "last 4 weeks". */
  label?: string | undefined;
  /**
   * With `high`, the shade covers only this price range, as a box with a hairline edge and its name above it: an
   * opening range from its first minute to its last, between its low and high. Both stay in view.
   */
  low?: number | undefined;
  high?: number | undefined;
}

/** One bar of a price: where it opened, its highest and lowest, and where it closed. */
export interface TimeSeriesChartCandle {
  time: TimeSeriesChartTime;
  open: number;
  high: number;
  low: number;
  close: number;
  /** An arrow and a word at the bar, such as "in" below the bar a long was bought at and "out" above the one it was sold at. */
  marker?: TimeSeriesChartMarker | undefined;
}

/** An arrow at a bar: above it pointing down, or below it pointing up, with a word by the arrow. */
export interface TimeSeriesChartMarker {
  label: string;
  position: "above" | "below";
  /** The text colour by default; a tone for a marker that means a gain or a loss. */
  tone?: "positive" | "negative" | undefined;
}

/** How a line runs between its points: straight, or in steps for a total that changes only now and then. */
export type TimeSeriesChartCurve = "linear" | "step";

/** A vertical rule across every pane at one date or time, such as where paper trading started or a contract rolled. */
export interface TimeSeriesChartDivider {
  /** Snapped to the first pane's first point at or after it; dates outside the data are omitted. */
  time: TimeSeriesChartTime;
  /** A few lowercase words written beside the rule in the first pane, such as "live paper start". */
  label?: string | undefined;
  /** The muted colour by default; "accent" draws in the link colour, or a meaning tone. */
  tone?: "accent" | "muted" | "positive" | "negative" | "warning" | undefined;
  /** Solid by default; dashed or dotted for a secondary divider. */
  stroke?: TimeSeriesChartStroke | undefined;
}

/** One segment of a `stacked-bars` series: its key in each row's `values`, legend label and colour. */
export interface TimeSeriesStackedSegment {
  key: string;
  label: string;
  color: ChartColor;
}

/** One timestamp's stacked bar values, keyed by segment `key`. */
export interface TimeSeriesStackedPoint {
  time: TimeSeriesChartTime;
  values: Readonly<Record<string, number | null | undefined>>;
}

/** Handle passed to `onChartReady` so a consumer can attach custom Lightweight Charts plugins, series or primitives. */
export interface TimeSeriesChartContext {
  chart: IChartApi;
  /** Each pane's Lightweight Charts series instances, matching `panes[p].series[s]`. */
  series: ISeriesApi<SeriesType>[][];
  /** Resolves a Siyahi CSS token (e.g. `"var(--chart-1)"` or `"--border"`) for the active light/dark scheme. */
  color: ThemeColor;
}

export type TimeSeriesChartSeries = {
  label: string;
  /** Which price axis plots this series: "right" by default, or "left" for a second measure on the same pane. */
  yAxis?: "left" | "right" | undefined;
} & (
  | {
      /** A line by default; "area" fades a fill under it; "histogram" draws a bar per point from zero, as for volume. */
      type?: "line" | "area" | "histogram" | undefined;
      color: ChartColor;
      /**
       * Colour for histogram bars below zero, for any two-direction series (such as `var(--negative)` beside
       * `var(--positive)`, or `var(--chart-2)` beside `var(--chart-1)` for neutral opposing flows).
       */
      negativeColor?: ChartColor | undefined;
      data: TimeSeriesChartPoint[];
      /** A line's or area's stroke; solid by default. */
      stroke?: TimeSeriesChartStroke | undefined;
      /** A line's or area's width: 2px by default, "thin" 1px for context, "bold" 3px for the line the chart is about. */
      weight?: "thin" | "bold" | undefined;
      /** A line's or area's path between points; straight by default. */
      curve?: TimeSeriesChartCurve | undefined;
    }
  | {
      /**
       * A line coloured differently above and below `base`: defaults to gain/loss (`var(--positive)` / `var(--negative)`),
       * or pass `color` and `negativeColor` for neutral opposing measures (such as `--chart-1` / `--chart-2`).
       */
      type: "baseline";
      /** Zero by default. */
      base?: number | undefined;
      /** Colour above `base`; defaults to `var(--positive)`. */
      color?: ChartColor | undefined;
      /** Colour below `base`; defaults to `var(--negative)`. */
      negativeColor?: ChartColor | undefined;
      data: TimeSeriesChartPoint[];
      /** Straight by default; "step" for a running total that changes only on some days, such as a trade-by-trade gain. */
      curve?: TimeSeriesChartCurve | undefined;
    }
  | {
      /** Open, high, low and close bars, a rise in the gain colour and a fall in the loss colour. */
      type: "candlestick";
      data: TimeSeriesChartCandle[];
    }
  | {
      /** Multiple series stacked into one bar per timestamp from zero, e.g. long and short open interest over time. */
      type: "stacked-bars";
      /** Bottom-to-top stack segments. */
      segments: readonly TimeSeriesStackedSegment[];
      data: readonly TimeSeriesStackedPoint[];
    }
);

export interface TimeSeriesChartPane {
  /** Pixels, legend included. Left out, the first pane follows the chart's width (45% of it, 240 to 420) and a later one takes 120. */
  height?: number | undefined;
  /**
   * The least a pane without a `height` may be, in pixels: a page's leading price chart takes 360, so on a phone it
   * is taller than the 240 its width gives it, and on a wider screen still follows its width.
   */
  minHeight?: number | undefined;
  /** At least one. The first pane's first series sets the dates the range buttons count from. */
  series: TimeSeriesChartSeries[];
  /** Dashed lines across the pane, such as zero or 50%. */
  levels?: TimeSeriesChartLevel[] | undefined;
  /** Straight lines through two points each, over the pane's series. */
  trendLines?: TimeSeriesChartTrendLine[] | undefined;
  /** Stretches of time shaded behind the pane's series, each named at its right end. */
  periods?: TimeSeriesChartPeriod[] | undefined;
  /** Writes the pane's legend values and value tags, and its axis ticks unless `tickFormat` is given. Defaults to two decimals. */
  format?: ((value: number) => string) | undefined;
  /** Writes the pane's axis ticks, where round values need less than a reading does: ₹2,600 on the axis, ₹2,418.65 in the legend. */
  tickFormat?: ((value: number) => string) | undefined;
  /** Writes left-axis legend values and value tags when any series in this pane sets `yAxis: "left"`. Defaults to `format`. */
  leftFormat?: ((value: number) => string) | undefined;
  /** Writes left-axis ticks when any series in this pane sets `yAxis: "left"`. Defaults to `leftFormat` (then `tickFormat`). */
  leftTickFormat?: ((value: number) => string) | undefined;
  /**
   * Shows each positive series' percentage change from the first visible bar to the last visible bar in this pane's
   * legend (e.g. prices, Base=100 indices, equity curves). Updates live on range switches, zooms and pans.
   */
  showRangeChange?: boolean | undefined;
}

/** How much of the series shows, counted back from its last point. */
export type TimeSeriesChartRange = "1M" | "6M" | "1Y" | "All";

/** A range by name, or from a time on, such as a little before where a pattern drawn on the chart starts. */
export type TimeSeriesChartView = TimeSeriesChartRange | { from: TimeSeriesChartTime };

export interface TimeSeriesChartProps {
  /**
   * Top to bottom. New data in the same panes and series updates the chart in place and keeps the reader's zoom;
   * a pane or series added, removed or changed in type redraws it.
   */
  panes: TimeSeriesChartPane[];
  /**
   * Notes over a pane's first series, such as results days, each at its date or the last point before it. A note's
   * text keeps clear of the lines and the plot's edges; notes that crowd stack, and one with no room keeps its arrow
   * and is written out under the chart with its date.
   */
  events?:
    | {
        time: TimeSeriesChartTime;
        label: string;
        /** The pane's index; the first by default. */ pane?: number | undefined;
      }[]
    | undefined;
  /** Vertical rules spanning every pane at specific dates or times, such as a live-paper start or contract roll. */
  dividers?: TimeSeriesChartDivider[] | undefined;
  /** Makes legend items in multi-series panes toggleable buttons that show or hide matching series across panes. */
  toggleSeries?: boolean | undefined;
  /**
   * Where the first pane's legend sits. "top", the default, is a strip of names above the plot. "side" is for a
   * crowded pane, six lines or more: a list beside the plot, one row a series in the page face, ordered by each
   * series' latest value so a grey line is found by its place. It takes the place of the pane's value tags, which
   * would pile up on the axis, and drops under the plot where the chart is narrower than 640px.
   */
  legend?: "top" | "side" | undefined;
  /**
   * Shows each positive series' percentage change from the first visible bar to the last visible bar in its pane's
   * legend. A pane's own `showRangeChange` overrides this.
   */
  showRangeChange?: boolean | undefined;
  /** Shows this much, up to the last point; everything by default. Left undefined later, the view stays where it is. */
  range?: TimeSeriesChartView | undefined;
  /** Empty bars after the last point, so a label or a line's end there clears the value tags; none by default. */
  spaceAfter?: number | undefined;
  /** The reader panned or zoomed by hand, so `range` no longer describes the view. */
  onZoom?: (() => void) | undefined;
  /** The first pane's value axis. Log needs every value in it above zero. */
  scale?: AxisScale | undefined;
  /** Shown in the chart's place, at its height, such as a `Skeleton` while the data loads and a `BlockState` when there is none or it failed to load. */
  placeholder?: ReactNode;
  /**
   * TradingView's logo at the plot's bottom left, a link to TradingView, which its licence asks the page for. Turn
   * it off on a second chart, or where the page links to TradingView itself, as the chart card's footer does.
   */
  credit?: boolean | undefined;
  /**
   * Escape hatch called once the Lightweight Charts instance is created (and again if pane structure changes), so a
   * consumer can attach custom series, plugins or primitives while keeping Siyahi's theming and layout. May return a
   * cleanup function.
   */
  onChartReady?: ((context: TimeSeriesChartContext) => (() => void) | void) | undefined;
  /** Names the chart for a screen reader, which reads the legends: each line's name and latest value. */
  "aria-label"?: string | undefined;
}

// The time axis is held at a fixed height and the library divides panes by 1px, so each lower pane's legend top is known.
const LEGEND_ROW = 16;
const LEGEND_GAP = 4;
/** Height of the first pane's horizontal legend strip plus its bottom gap (16px row + 8px mb-2), used to size placeholders. */
const TOP_LEGEND_STRIP = LEGEND_ROW + 8;
/** Small top inset inside the first pane's canvas for notes and divider labels now that its legend sits above the plot. */
const FIRST_PANE_TOP = 4;
const TIME_AXIS = 28;
const DIVIDER = 1;
const LATER_PANE = 120;
const GESTURE_MS = 500;
/** Below this plot width a candlestick's legend gives its close alone: open, high, low and close take a laptop's. */
const NARROW = 480;
/** A side legend's width, the room between it and the plot, and the chart width from which it sits beside the plot. */
const SIDE_LEGEND = 264;
const SIDE_LEGEND_GAP = 16;
const SIDE_LEGEND_FROM = 860;

const SERIES = {
  line: LineSeries,
  area: AreaSeries,
  histogram: HistogramSeries,
  baseline: BaselineSeries,
  candlestick: CandlestickSeries,
};
const RANGE_MONTHS = { "1M": 1, "6M": 6, "1Y": 12, All: undefined };
const STROKES = { solid: LineStyle.Solid, dashed: LineStyle.Dashed, dotted: LineStyle.SparseDotted };
const WEIGHTS = { thin: 1, bold: 3 } as const;
const DIVIDER_TONES = {
  muted: "--muted-foreground",
  accent: "--link",
  positive: "--positive",
  negative: "--negative",
  warning: "--warning",
} as const;
const EMPTY_HIDDEN: ReadonlySet<string> = new Set();

type Kind = keyof typeof SERIES | "stacked-bars" | "diverging-histogram";
type Events = TimeSeriesChartProps["events"];
type Dividers = TimeSeriesChartProps["dividers"];

// Pane 0's legend sits above the plot canvas in document flow, so it needs only a tiny top inset inside the canvas.
// Lower panes keep a compact horizontal wrapping legend inside their top margin; measure each item's label + sample
// value width so wrapped 2–4 line legends on tablets and phones never paint over curves or histogram bars.
function paneLegendReserve(
  p: number,
  series: TimeSeriesChartSeries[],
  width: number,
  leftInset = 4,
  rightInset = 64,
): number {
  if (p === 0) return FIRST_PANE_TOP;
  const available = Math.max(120, (width > 0 ? width : 640) - leftInset - rightInset);
  let rows = 1;
  let line = 0;
  for (const item of series) {
    const labels = item.type === "stacked-bars" ? item.segments.map((s) => s.label) : [item.label];
    for (const label of labels) {
      // Swatch (8) + gap (6) + label + gap (6) + value (~54) + rangeChange (~42) + row gap (16)
      const itemWidth = Math.ceil(textWidth(label)) + 86;
      if (line > 0 && line + itemWidth > available) {
        rows += 1;
        line = itemWidth;
      } else {
        line += itemWidth + 16;
      }
    }
  }
  return 2 * LEGEND_GAP + rows * (LEGEND_ROW + 2);
}

const paneHeights = (panes: TimeSeriesChartPane[], width: number) =>
  panes.map(
    ({ height, minHeight = 0 }, p) => height ?? Math.max(minHeight, p === 0 ? fittedChartHeight(width) : LATER_PANE),
  );

/** The library marks its seconds with a type of its own; a page's are plain numbers. */
const chartTime = (time: TimeSeriesChartTime) => time as Time;

const HIDDEN = "transparent";
/** A point's own colours, which the library gives the stretch that starts at it: none of it shows. */
const GAP = {
  color: HIDDEN,
  lineColor: HIDDEN,
  topColor: HIDDEN,
  bottomColor: HIDDEN,
  topLineColor: HIDDEN,
  bottomLineColor: HIDDEN,
  topFillColor1: HIDDEN,
  topFillColor2: HIDDEN,
  bottomFillColor1: HIDDEN,
  bottomFillColor2: HIDDEN,
};

/**
 * The library's points. A null value becomes its "whitespace", a time with no value; the library would still join
 * the points either side, so the last point before a gap hides the stretch across it.
 */
function points(series: TimeSeriesChartSeries) {
  if (series.type === "candlestick") {
    return series.data.map(({ time, open, high, low, close }) => ({ time: chartTime(time), open, high, low, close }));
  }
  if (series.type === "stacked-bars") {
    return series.data.map(({ time, values }): StackedBarData => ({
      time: chartTime(time),
      values: series.segments.map(({ key }) => {
        const v = values[key];
        return typeof v === "number" && Number.isFinite(v) ? v : null;
      }),
    }));
  }
  if (series.type === "histogram" && series.negativeColor) {
    return series.data.map(({ time, value }): StackedBarData => ({
      time: chartTime(time),
      values: value === null ? [null, null] : value < 0 ? [null, value] : [value, null],
    }));
  }
  return series.data.map(({ time: at, value }, i, data) => {
    const time = chartTime(at);
    if (value === null) return { time };
    return data[i + 1]?.value === null && series.type !== "histogram" ? { time, value, ...GAP } : { time, value };
  });
}

const twoDecimals = (value: number) => `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(2)}`;

const fade = (color: string) => `color-mix(in oklch, ${color} 45%, transparent)`;

function seriesColors(series: TimeSeriesChartSeries, color: ThemeColor) {
  const up = color("--positive");
  const down = color("--negative");
  switch (series.type) {
    case "candlestick":
      return { upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false };
    case "baseline": {
      const top = series.color ? color(series.color) : up;
      const bottom = series.negativeColor ? color(series.negativeColor) : down;
      return {
        topLineColor: top,
        topFillColor1: fade(top),
        topFillColor2: "transparent",
        bottomLineColor: bottom,
        bottomFillColor1: "transparent",
        bottomFillColor2: fade(bottom),
      };
    }
    case "stacked-bars":
      return { colors: series.segments.map((segment) => color(segment.color)) };
    case "histogram":
      if (series.negativeColor) {
        const pos = color(series.color);
        const neg = color(series.negativeColor);
        const last = series.data.findLast(({ value }) => value !== null)?.value ?? 0;
        return { color: last < 0 ? neg : pos, colors: [pos, neg] };
      }
      return { color: color(series.color) };
    case "area": {
      const line = color(series.color);
      return { lineColor: line, topColor: fade(line), bottomColor: "transparent" };
    }
    default:
      return { color: color(series.color) };
  }
}

/**
 * A series' marks as the library's markers. A candle's marker is an arrow above or below its bar. A line's labelled
 * point is a dot with the label above a point higher than its neighbours, below one lower; a point is compared with
 * the nearest points either side that have a value.
 */
function marks(series: TimeSeriesChartSeries, theme: ThemeColor) {
  if (series.type === "candlestick") {
    return series.data.flatMap(({ time, marker }) => {
      if (!marker) return [];
      const above = marker.position === "above";
      return [
        {
          time: chartTime(time),
          position: above ? ("aboveBar" as const) : ("belowBar" as const),
          shape: above ? ("arrowDown" as const) : ("arrowUp" as const),
          color: theme(marker.tone ? `--${marker.tone}` : "--foreground"),
          text: marker.label,
        },
      ];
    });
  }
  if (series.type === "baseline" || series.type === "stacked-bars") return [];
  const color = theme(series.color);
  const valued = series.data.filter((point) => point.value !== null);
  return valued.flatMap(({ time, value, label }, i) => {
    if (!label || value === null) return [];
    const near = [valued[i - 1]?.value, valued[i + 1]?.value].filter((other) => other !== null && other !== undefined);
    const high = near.every((other) => value >= other);
    return [
      {
        time: chartTime(time),
        price: value,
        position: high ? ("atPriceTop" as const) : ("atPriceBottom" as const),
        shape: "circle" as const,
        size: 0.5,
        color,
        text: label,
      },
    ];
  });
}

/** A pane's events as notes on its first series, each moved back to the last point at or before its time. */
function notes(panes: TimeSeriesChartPane[], events: Events, pane: number): ChartNote[] {
  const firstSeries = panes[pane]?.series[0];
  if (!firstSeries || firstSeries.type === "stacked-bars") return [];
  const data: (TimeSeriesChartPoint | TimeSeriesChartCandle)[] = firstSeries.data;
  return (events ?? [])
    .filter((event) => (event.pane ?? 0) === pane)
    .flatMap(({ time, label }) => {
      const at = timeSeconds(chartTime(time));
      const point = data.findLast((candidate) => timeSeconds(chartTime(candidate.time)) <= at);
      const price = point && ("high" in point ? point.high : point.value);
      if (!point || price === null || price === undefined) return [];
      return [{ time: chartTime(point.time), price, text: label }];
    })
    .toSorted((a, b) => timeSeconds(a.time) - timeSeconds(b.time));
}

/** A pane's periods, each from and to points of its first series; one with no point inside it is left out. */
function periods({ series, periods: stretches = [] }: TimeSeriesChartPane): ChartPeriod[] {
  const times = (series[0]?.data ?? []).map(({ time }) => chartTime(time));
  const last = times.at(-1);
  return stretches.flatMap(({ from, to, label = "", low, high }) => {
    const start = timeSeconds(chartTime(from));
    const end = to === undefined ? undefined : timeSeconds(chartTime(to));
    const first = times.find((time) => timeSeconds(time) >= start);
    const final = end === undefined ? last : times.findLast((time) => timeSeconds(time) <= end);
    if (first === undefined || final === undefined || timeSeconds(first) > timeSeconds(final)) return [];
    const range = low === undefined || high === undefined ? undefined : { low, high };
    return [{ from: first, to: final, label, range }];
  });
}

/** Cross-pane vertical dividers, each snapped to the first pane's first point at or after its time. */
function resolveDividers(panes: TimeSeriesChartPane[], dividers: Dividers, color: ThemeColor): ChartDivider[] {
  const times = (panes[0]?.series[0]?.data ?? []).map(({ time }) => chartTime(time));
  if (!times.length || !dividers?.length) return [];
  const first = timeSeconds(times[0]!);
  const last = timeSeconds(times.at(-1)!);
  return dividers.flatMap(({ time, label = "", tone = "muted", stroke = "solid" }) => {
    const at = timeSeconds(chartTime(time));
    if (at < first || at > last) return [];
    const snapped = times.find((candidate) => timeSeconds(candidate) >= at);
    if (snapped === undefined) return [];
    return [{ time: snapped, label, color: color(DIVIDER_TONES[tone]), stroke }];
  });
}

const dayFormatters = new Map<string, Intl.DateTimeFormat>();

/**
 * On intraday data, the first bar of each day after the first, by the date in the provider's time zone; none on
 * daily data, whose bars are days already.
 */
function dayStarts(panes: TimeSeriesChartPane[], locale: SiyahiLocale): Time[] {
  const times = (panes[0]?.series[0]?.data ?? []).map(({ time }) => time);
  if (typeof times[0] !== "number") return [];
  let date = dayFormatters.get(locale.timeZone);
  if (!date) {
    date = new Intl.DateTimeFormat("en-CA", { timeZone: locale.timeZone, dateStyle: "short" });
    dayFormatters.set(locale.timeZone, date);
  }
  const result: Time[] = [];
  let previousDay = date.format(timeSeconds(chartTime(times[0]!)) * 1000);
  for (let i = 1; i < times.length; i += 1) {
    const time = chartTime(times[i]!);
    const day = date.format(timeSeconds(time) * 1000);
    if (day !== previousDay) {
      result.push(time);
      previousDay = day;
    }
  }
  return result;
}

/** Whether a level's label says no more than the tag its axis draws: "50%" at 50%, or "100" at 100.0. */
const repeatsValue = (label: string, value: number, tag: string) =>
  label === tag || Number(label.replace("−", "-")) === value;

/**
 * The library's chart for one set of panes and series types, and what the component tells it: the data, the range
 * and the layout. It lives until the panes change shape, so the reader's zoom outlasts every change of data.
 */
class Drawing {
  private readonly themed: ThemedChart;
  /** The library's series, by pane then by place in the pane. */
  private readonly lines: ISeriesApi<SeriesType>[][];
  /** Each series' price scale side ("left" or "right"), parallel to `lines`. */
  private readonly sides: ("left" | "right")[][];
  /** Each series' kind, parallel to `lines`. */
  private readonly kinds: Kind[][];
  private readonly rules: [ISeriesApi<SeriesType>, IPriceLine][][];
  /** Each line's labelled points, by pane then by place in the pane. */
  private readonly marks: ISeriesMarkersPluginApi<Time>[][];
  /** What `marks` draws, every word written, and which of a candle's words the last drawing left out. */
  private marked: ReturnType<typeof marks>[][] = [];
  private hasCandleMarks = false;
  private unwritten = "";
  private readonly trendLines: ChartTrendLines[];
  private readonly periods: ChartPeriods[];
  private readonly dividers: ChartDividers[];
  private readonly sessions: ChartSessions[];
  /** On intraday data, each day's first bar after the first day, in the provider's time zone. */
  private dayStarts: Time[] = [];
  private readonly levelLabels: ChartLevelLabels[];
  private readonly notes: ChartNotes[];
  /** Each pane's notes that found no room on the plot. */
  private readonly crowded: ChartNote[][];
  private readonly stopListening: () => void;
  private panes: TimeSeriesChartPane[] = [];
  private events: Events;
  private dividerSpecs: Dividers;
  private locale: SiyahiLocale = defaultLocale;
  private showRangeChange = false;
  private hidden: ReadonlySet<string> = EMPTY_HIDDEN;
  private range: TimeSeriesChartView = "All";
  private spaceAfter = 0;
  /** The chart's last laid-out width, used to reserve room for lower panes' horizontal legends. */
  private width = 0;
  /** The plot is too narrow for a candlestick's four prices in its legend. */
  private narrow = false;
  /** When the reader last dragged, pinched or turned the wheel over the plot, to tell their zoom from the chart's own. */
  private touched = Number.NEGATIVE_INFINITY;
  /** The reader moved the view by hand: new data leaves it where they put it. */
  private held = false;
  /** The first point's time; data from another start is another series, and is framed afresh. */
  private start: number | undefined;
  /** Last uploaded `series.data` reference per `(pane, series)` so unchanged arrays skip redundant `setData()`. */
  private lastData: (readonly unknown[] | undefined)[][] = [];
  /** Whether each level rule currently renders its own right/left axis label pill. */
  private levelAxisTags: number[][][] = [];
  private scrubFrame = 0;
  private pendingCrosshair: Partial<MouseEventParams> | undefined;
  private rangeFrame = 0;
  private axisFrame = 0;
  private axisLeft = 0;
  private axisRight = 0;
  /** Removed for a new chart, which the effects that fill it reach on the next render. */
  private removed = false;

  constructor(
    element: HTMLElement,
    credit: boolean,
    structure: string,
    private readonly onValues: (values: string[][]) => void,
    private readonly onRangeChanges: (changes: (string | null)[][]) => void,
    onZoom: () => void,
    onCrowded: (notes: ChartNote[]) => void,
    private readonly onAxisWidths: (widths: { left: number; right: number }) => void,
  ) {
    this.themed = createThemedChart(element, credit, (color) => this.paint(color));
    const { chart } = this.themed;
    chart.applyOptions({ timeScale: { minimumHeight: TIME_AXIS } });
    const parsed = structure.split("|").map((kinds) =>
      kinds.split(",").map((entry) => {
        const [kind, side = "right"] = entry.split(":");
        return { kind: kind as Kind, side: side === "left" ? ("left" as const) : ("right" as const) };
      }),
    );
    this.sides = parsed.map((pane) => pane.map(({ side }) => side));
    this.kinds = parsed.map((pane) => pane.map(({ kind }) => kind));
    this.lines = parsed.map((pane, p) =>
      pane.map(({ kind, side }) => {
        const common = {
          priceScaleId: side,
          priceLineVisible: false,
          // Each axis' levels stay in view even if its first series is toggled off.
          autoscaleInfoProvider: (original: () => AutoscaleInfo | null) => this.withLevels(p, side, original()),
        };
        if (kind === "stacked-bars" || kind === "diverging-histogram") {
          return chart.addCustomSeries(
            new StackedBarsSeries(),
            { ...common, lastValueVisible: kind === "diverging-histogram" },
            p,
          ) as unknown as ISeriesApi<SeriesType>;
        }
        return chart.addSeries(SERIES[kind] as SeriesDefinition<SeriesType>, { ...common, lineWidth: 2 }, p);
      }),
    );
    this.rules = this.lines.map(() => []);
    this.marks = this.lines.map((lines) => lines.map((line) => createSeriesMarkers(line, [])));
    this.trendLines = this.lines.map((lines) => {
      const pane = new ChartTrendLines();
      lines[0]?.attachPrimitive(pane);
      return pane;
    });
    this.sessions = this.lines.map((lines) => {
      const pane = new ChartSessions();
      lines[0]?.attachPrimitive(pane);
      return pane;
    });
    this.periods = this.lines.map((lines) => {
      const pane = new ChartPeriods();
      lines[0]?.attachPrimitive(pane);
      return pane;
    });
    this.dividers = chart.panes().map((pane) => {
      const divider = new ChartDividers();
      pane.attachPrimitive(divider);
      return divider;
    });
    this.levelLabels = this.lines.map((lines) => {
      const pane = new ChartLevelLabels(lines);
      lines[0]?.attachPrimitive(pane);
      return pane;
    });
    this.crowded = this.lines.map(() => []);
    this.notes = this.lines.map((lines, p) => {
      const pane = new ChartNotes(lines, (crowded) => {
        this.crowded[p] = crowded;
        onCrowded(this.crowded.flat());
      });
      lines[0]?.attachPrimitive(pane);
      return pane;
    });
    chart.subscribeCrosshairMove((param) => {
      this.pendingCrosshair = param;
      if (!this.scrubFrame) {
        this.scrubFrame = requestAnimationFrame(() => {
          this.scrubFrame = 0;
          if (this.removed) return;
          const latest = this.pendingCrosshair;
          this.pendingCrosshair = undefined;
          onValues(this.read(latest));
          this.writeMarks(latest?.time);
        });
      }
    });
    chart.timeScale().subscribeSizeChange(() => {
      this.writeMarks();
      this.measureAxes();
    });
    // The view also changes when the chart frames a range, takes new data or resizes; only a change the reader's
    // own hand is behind makes it theirs.
    const touch = (event: Event) => {
      if (event.type !== "pointermove" || (event as PointerEvent).buttons) this.touched = event.timeStamp;
    };
    const gestures = ["pointerdown", "pointermove", "wheel", "dblclick"];
    gestures.forEach((gesture) => element.addEventListener(gesture, touch, { passive: true }));
    this.stopListening = () => gestures.forEach((gesture) => element.removeEventListener(gesture, touch));
    chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
      if (!this.rangeFrame) {
        this.rangeFrame = requestAnimationFrame(() => {
          this.rangeFrame = 0;
          if (this.removed) return;
          this.writeMarks();
          this.onRangeChanges(this.readRangeChanges());
        });
      }
      if (this.held || performance.now() - this.touched > GESTURE_MS) return;
      this.held = true;
      onZoom();
    });
  }

  private withLevels(p: number, side: "left" | "right", info: AutoscaleInfo | null): AutoscaleInfo | null {
    const pane = this.panes[p];
    const firstSide = this.sides[p]?.[0] ?? "right";
    const values = [
      ...(pane?.levels ?? []).filter((level) => (level.yAxis ?? "right") === side).map(({ value }) => value),
      ...(side === firstSide
        ? (pane?.periods ?? []).flatMap(({ low, high }) => (low === undefined || high === undefined ? [] : [low, high]))
        : []),
    ];
    if (!info?.priceRange || !values.length) return info;
    const { minValue, maxValue } = info.priceRange;
    return {
      ...info,
      priceRange: { minValue: Math.min(minValue, ...values), maxValue: Math.max(maxValue, ...values) },
    };
  }

  /** Exposes the underlying chart, series instances, and live theme colour resolver for `onChartReady`. */
  context(element: HTMLElement): TimeSeriesChartContext {
    const color: ThemeColor = (token) =>
      getComputedStyle(element)
        .getPropertyValue(token.replace(/^var\((.+)\)$/, "$1"))
        .trim();
    return { chart: this.themed.chart, series: this.lines, color };
  }

  remove() {
    this.removed = true;
    if (this.scrubFrame) cancelAnimationFrame(this.scrubFrame);
    if (this.rangeFrame) cancelAnimationFrame(this.rangeFrame);
    if (this.axisFrame) cancelAnimationFrame(this.axisFrame);
    this.stopListening();
    this.themed.remove();
  }

  private scheduleMeasureAxes() {
    if (this.removed || this.axisFrame) return;
    this.axisFrame = requestAnimationFrame(() => {
      this.axisFrame = 0;
      this.measureAxes();
    });
  }

  private legendInsets() {
    const anyLeft = this.sides.some((pane) => pane.includes("left"));
    const anyRight = this.sides.some((pane) => pane.includes("right"));
    return {
      left: anyLeft ? Math.max(56, this.axisLeft + 8) : 4,
      right: anyRight ? Math.max(64, this.axisRight + 8) : 4,
    };
  }

  private measureAxes() {
    if (this.removed) return;
    const chartPanes = this.themed.chart.panes();
    const right = Math.ceil(Math.max(0, ...chartPanes.map((pane) => pane.priceScale("right").width())));
    const left = Math.ceil(Math.max(0, ...chartPanes.map((pane) => pane.priceScale("left").width())));
    if (right === this.axisRight && left === this.axisLeft) return;
    this.axisRight = right;
    this.axisLeft = left;
    this.onAxisWidths({ left, right });
    if (this.panes.length > 1 && this.width > 0) {
      const heights = paneHeights(this.panes, this.width);
      const insets = this.legendInsets();
      chartPanes.forEach((pane, p) => {
        if (p === 0) return;
        const height = heights[p];
        const series = this.panes[p]?.series;
        if (!height || !series) return;
        const rightBars = series.some(
          ({ type, yAxis }) => yAxis !== "left" && (type === "histogram" || type === "stacked-bars"),
        );
        const leftBars = series.some(
          ({ type, yAxis }) => yAxis === "left" && (type === "histogram" || type === "stacked-bars"),
        );
        const top = Math.min(0.45, paneLegendReserve(p, series, this.width, insets.left, insets.right) / height);
        pane.priceScale("right").applyOptions({ scaleMargins: { top, bottom: rightBars ? 0 : 0.1 } });
        pane.priceScale("left").applyOptions({ scaleMargins: { top, bottom: leftBars ? 0 : 0.1 } });
      });
    }
  }

  /** A range the page or the reader picks takes the view back from the reader's own panning. */
  show(range: TimeSeriesChartView) {
    if (this.removed) return;
    this.range = range;
    this.held = false;
    this.frame();
    this.onRangeChanges(this.readRangeChanges());
  }

  fill(
    panes: TimeSeriesChartPane[],
    events: Events,
    dividers: Dividers,
    locale: SiyahiLocale,
    spaceAfter: number,
    showRangeChange: boolean,
  ) {
    if (this.removed) return;
    this.panes = panes;
    this.events = events;
    this.dividerSpecs = dividers;
    this.locale = locale;
    this.spaceAfter = spaceAfter;
    this.showRangeChange = showRangeChange;
    const timeScale = this.themed.chart.timeScale();
    // A held view is put back after new data: at the first point, where panning stops, the library would move it on
    // by the new points.
    const view = timeScale.getVisibleLogicalRange();
    panes.forEach(({ series, format: write = twoDecimals, tickFormat = write, leftFormat, leftTickFormat }, p) => {
      series.forEach((item, s) => {
        const side = item.yAxis ?? "right";
        const seriesWrite = side === "left" ? (leftFormat ?? write) : write;
        const seriesTickWrite = side === "left" ? (leftTickFormat ?? leftFormat ?? tickFormat) : tickFormat;
        const line = this.lines[p]?.[s];
        line?.applyOptions({
          visible: !this.hidden.has(item.label),
          priceFormat: {
            type: "custom",
            formatter: seriesWrite,
            tickmarksFormatter: (prices: BarPrice[]) => this.ticks(p, side, prices, seriesTickWrite),
          },
          ...(item.type === "baseline" && { baseValue: { type: "price", price: item.base ?? 0 } }),
          ...(item.type !== "candlestick" &&
            item.type !== "histogram" &&
            item.type !== "stacked-bars" && {
              lineType: item.curve === "step" ? LineType.WithSteps : LineType.Simple,
            }),
          ...((item.type === undefined || item.type === "line" || item.type === "area") && {
            lineStyle: STROKES[item.stroke ?? "solid"],
            lineWidth: item.weight ? WEIGHTS[item.weight] : 2,
          }),
        });
        const prevPaneData = (this.lastData[p] ??= []);
        if (prevPaneData[s] !== item.data) {
          prevPaneData[s] = item.data;
          line?.setData(points(item) as Parameters<ISeriesApi<SeriesType>["setData"]>[0]);
        }
      });
    });
    const start = panes[0]?.series[0]?.data[0]?.time;
    const labels = timeLabels(locale, typeof start === "number");
    this.dayStarts = dayStarts(panes, locale);
    this.themed.chart.applyOptions({
      localization: { locale: locale.numberLocale, timeFormatter: labels.crosshair },
      timeScale: {
        timeVisible: typeof start === "number",
        tickMarkFormatter: labels.tick,
        // The edge is held at the last point unless the page asks for room after it.
        rightOffset: spaceAfter,
        fixRightEdge: spaceAfter === 0,
      },
    });
    this.themed.paint();
    const startsAt = start === undefined ? undefined : timeSeconds(chartTime(start));
    if (startsAt !== this.start) this.held = false;
    this.start = startsAt;
    if (!this.held) this.frame();
    else if (view) timeScale.setVisibleLogicalRange(view);
    this.onValues(this.read());
    this.onRangeChanges(this.readRangeChanges());
    this.scheduleMeasureAxes();
  }

  layout(panes: TimeSeriesChartPane[], width: number, scale: AxisScale, valueTags = true) {
    if (this.removed) return;
    this.width = width;
    // A side legend gives every series of the first pane a row with its value, so the tags would only pile up on
    // the axis and hide its ticks. Stacked bars never take one.
    // In any pane of three series or more only the first keeps its tag, for the same reason: the legend has them all.
    this.lines.forEach((lines, p) =>
      lines.forEach((line, s) =>
        line.applyOptions({
          lastValueVisible:
            (p > 0 || valueTags) && (s === 0 || lines.length < 3) && this.kinds[p]?.[s] !== "stacked-bars",
        }),
      ),
    );
    if (this.narrow !== width < NARROW) {
      this.narrow = width < NARROW;
      this.onValues(this.read());
    }
    const heights = paneHeights(panes, width);
    // Lightweight Charts 5 expects chart-level left/right scale visibility whenever any pane uses that side, so
    // every pane instantiates its axis widget and aligns horizontally across panes without crashing.
    const anyLeft = panes.some(({ series }) => series.some(({ yAxis }) => yAxis === "left"));
    const anyRight = panes.some(({ series }) => series.some(({ yAxis }) => yAxis !== "left"));
    if (anyLeft || !anyRight) {
      this.themed.chart.applyOptions({
        leftPriceScale: { visible: anyLeft, borderVisible: false, entireTextOnly: true },
        rightPriceScale: { visible: anyRight, borderVisible: false, entireTextOnly: true },
      });
    }
    this.themed.chart.panes().forEach((pane, p) => {
      const height = heights[p];
      const series = panes[p]?.series;
      if (!height || !series) return;
      pane.setStretchFactor(height);
      // Volume and stacked bars stand on the pane's floor, as a bar's length is its value.
      const rightBars = series.some(
        ({ type, yAxis }) => yAxis !== "left" && (type === "histogram" || type === "stacked-bars"),
      );
      const leftBars = series.some(
        ({ type, yAxis }) => yAxis === "left" && (type === "histogram" || type === "stacked-bars"),
      );
      // Pane 0's legend sits above the canvas so its series keep a light 8% top margin instead of losing height to labels.
      const insets = this.legendInsets();
      const top =
        p === 0 ? 0.08 : Math.min(0.45, paneLegendReserve(p, series, width, insets.left, insets.right) / height);
      pane.priceScale("right").applyOptions({
        visible: anyRight,
        scaleMargins: { top, bottom: rightBars ? 0 : 0.1 },
        mode: p === 0 && scale === "log" ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal,
      });
      pane.priceScale("left").applyOptions({
        visible: anyLeft,
        borderVisible: false,
        entireTextOnly: true,
        scaleMargins: { top, bottom: leftBars ? 0 : 0.1 },
        mode: PriceScaleMode.Normal,
      });
    });
    if (!this.held && this.panes.length > 0 && width > 0) this.frame();
    this.scheduleMeasureAxes();
  }

  setHidden(hidden: ReadonlySet<string>) {
    if (this.removed) return;
    this.hidden = hidden;
    this.panes.forEach(({ series }, p) => {
      series.forEach((item, s) => {
        this.lines[p]?.[s]?.applyOptions({ visible: !hidden.has(item.label) });
      });
    });
    this.themed.paint();
  }

  private paint(color: ThemeColor) {
    const muted = color("--muted-foreground");
    const halo = color("--card");
    const dividers = resolveDividers(this.panes, this.dividerSpecs, color);
    this.panes.forEach((pane, p) => {
      const { series, levels = [], trendLines = [] } = pane;
      series.forEach((item, s) => {
        this.lines[p]?.[s]?.applyOptions(seriesColors(item, color));
      });
      this.marked[p] = series.map((item) => (this.hidden.has(item.label) ? [] : marks(item, color)));
      const insets = this.legendInsets();
      const reserve = paneLegendReserve(p, series, this.width, insets.left, insets.right);
      this.notes[p]?.set(notes(this.panes, this.events, p), muted, reserve);
      this.trendLines[p]?.set(
        trendLines.map(({ from, to, extend = false }) => ({
          from: { time: chartTime(from.time), value: from.value },
          to: { time: chartTime(to.time), value: to.value },
          extend,
        })),
        muted,
      );
      this.sessions[p]?.set(this.dayStarts, color("--border"));
      this.dividers[p]?.set(dividers, halo, reserve, p === 0);
      this.periods[p]?.set(
        periods(pane),
        { fill: color("--muted"), edge: color("--border"), text: muted, halo },
        reserve,
      );
      // Drawn afresh each time on the first visible series on each level's axis: the library measures a level's label
      // once, and hides price lines on a series whose visibility is false.
      this.rules[p]?.forEach(([owner, rule]) => owner.removePriceLine(rule));
      const hostFor = (side: "left" | "right") =>
        this.lines[p]?.find((line, s) => this.sides[p]?.[s] === side && line.options().visible !== false);
      const names: ChartLevelLabel[] = [];
      const shownLevelValues: number[][] = [[], []]; // 0 = right, 1 = left
      const seriesLastValues = (side: "left" | "right") =>
        (this.lines[p] ?? []).flatMap((line, s) => {
          if (this.sides[p]?.[s] !== side) return [];
          const opts = line.options();
          if (opts.visible === false || opts.lastValueVisible === false) return [];
          const last = line.lastValueData(false);
          if (last.noData) return [];
          return [
            {
              price: last.price,
              text: line.priceFormatter().format(last.price),
            },
          ];
        });
      this.rules[p] = levels.flatMap(({ value, label, tone, stroke = "dashed", yAxis = "right" }) => {
        const host = hostFor(yAxis);
        if (!host) return [];
        const ink = tone ? color(`--${tone}`) : muted;
        const formattedLevel = host.priceFormatter().format(value);
        if (label && !repeatsValue(label, value, formattedLevel))
          names.push({ series: host, value, text: label, color: ink });
        const repeatsSeriesTag = seriesLastValues(yAxis).some(
          (tag) => tag.text === formattedLevel || tag.price === value,
        );
        const axisLabelVisible = !repeatsSeriesTag;
        if (axisLabelVisible) shownLevelValues[yAxis === "left" ? 1 : 0]?.push(value);
        const pair: [ISeriesApi<SeriesType>, IPriceLine] = [
          host,
          host.createPriceLine({
            price: value,
            color: ink,
            lineStyle: STROKES[stroke],
            lineWidth: 1,
            axisLabelVisible,
          }),
        ];
        return [pair];
      });
      this.levelAxisTags[p] = shownLevelValues;
      this.levelLabels[p]?.set(names, halo, reserve);
    });
    this.writeMarks(undefined, true);
  }

  /**
   * Draws the marks. Where a candle's arrows stand closer than their words, as five years of trades do, they go
   * without: only the arrow at the crosshair says its word, and zooming in brings the rest back.
   */
  private writeMarks(at?: Time, repaint = false) {
    if (this.removed) return;
    if (repaint) {
      this.hasCandleMarks = this.marked.some((lines, p) =>
        lines.some((all, s) => this.kinds[p]?.[s] === "candlestick" && all.length > 0),
      );
    } else if (!this.hasCandleMarks) {
      return;
    }
    const timeScale = this.themed.chart.timeScale();
    const under = at === undefined ? undefined : timeSeconds(at);
    let key = "";
    const drawn = this.marked.map((lines, p) =>
      lines.map((all, s) => {
        if (this.kinds[p]?.[s] !== "candlestick" || all.length === 0) return all;
        const room = wordsWithRoom(
          all.map(({ time, text }) => ({
            x: timeScale.timeToCoordinate(time),
            width: textWidth(text, { face: "mono" }),
          })),
        );
        return all.map((mark, i) => {
          const keep = room[i] || (under !== undefined && timeSeconds(mark.time) === under);
          key += keep ? "1" : "0";
          return keep ? mark : { ...mark, text: "" };
        });
      }),
    );
    if (!repaint && key === this.unwritten) return;
    this.unwritten = key;
    drawn.forEach((lines, p) => lines.forEach((all, s) => this.marks[p]?.[s]?.setMarkers(all)));
  }

  /**
   * A pane's axis ticks, less any that a value tag on the same side covers: the library draws each series' latest
   * value and each level as an opaque tag over the ticks, which would leave half a number showing.
   */
  private ticks(p: number, side: "left" | "right", prices: BarPrice[], write: (value: number) => string): string[] {
    const lines = (this.lines[p] ?? []).filter((_, s) => this.sides[p]?.[s] === side);
    const active = lines.find((line) => line.options().visible !== false) ?? lines[0];
    const fontSize = this.themed.chart.options().layout.fontSize;
    // A tag is the font's height and the library's 2.5px above and below per 12px of font; add 2px breathing room so
    // adjacent ticks never graze a value pill's edge.
    const reach = (fontSize + (fontSize * 17) / 12) / 2 + 2;
    const levelTags = this.levelAxisTags[p]?.[side === "left" ? 1 : 0] ?? [];
    const tags = [
      ...lines.flatMap((line) => {
        const opts = line.options();
        if (opts.visible === false || opts.lastValueVisible === false) return [];
        const last = line.lastValueData(false);
        return last.noData ? [] : [last.price];
      }),
      ...levelTags,
    ].flatMap((price) => active?.priceToCoordinate(price) ?? []);
    return prices.map((price) => {
      const y = active?.priceToCoordinate(price) ?? null;
      return y !== null && tags.some((tag) => Math.abs(tag - y) < reach) ? "" : write(price);
    });
  }

  /**
   * Shows the range, or from the view's time, up to the last point and the space after it; everything when the
   * data is shorter than the range.
   */
  private frame() {
    const data = this.panes[0]?.series[0]?.data ?? [];
    const last = data.at(-1)?.time;
    if (last === undefined) return;
    const timeScale = this.themed.chart.timeScale();
    let from: number | undefined;
    if (typeof this.range === "object") from = timeSeconds(chartTime(this.range.from));
    else {
      const months = RANGE_MONTHS[this.range];
      if (months !== undefined) {
        const start = new Date(timeSeconds(chartTime(last)) * 1000);
        start.setUTCMonth(start.getUTCMonth() - months);
        from = start.getTime() / 1000;
      }
    }
    const first = from === undefined ? 0 : data.findIndex(({ time }) => timeSeconds(chartTime(time)) >= from);
    const startIdx = Math.max(first, 0);
    const visibleBars = Math.max(1, data.length - startIdx + this.spaceAfter);
    // Lightweight Charts defaults `minBarSpacing` to 0.5px, which silently clips long multi-year "All" series on
    // phones and tablets (e.g. 1,280 daily bars need ~0.22px/bar on a 390px phone). Lower it to fit the requested span.
    const availableWidth = Math.max(120, (this.width > 0 ? this.width : 320) - 72);
    timeScale.applyOptions({ minBarSpacing: Math.min(0.5, Math.max(0.05, availableWidth / visibleBars)) });
    timeScale.setVisibleLogicalRange({ from: startIdx, to: data.length - 1 + this.spaceAfter });
  }

  /** Each legend's visible-range % change, formatted with signed(), for panes with showRangeChange enabled. */
  private readRangeChanges(): (string | null)[][] {
    if (!this.panes.some((pane) => pane.showRangeChange ?? this.showRangeChange)) return [];
    const visible = this.themed.chart.timeScale().getVisibleRange();
    if (!visible) return [];
    const from = timeSeconds(visible.from);
    const to = timeSeconds(visible.to);
    const write = (size: number) => pct(size, this.locale);
    return this.panes.map((pane) => {
      if (!(pane.showRangeChange ?? this.showRangeChange)) return pane.series.map(() => null);
      return pane.series.map((series) => {
        if (series.type === "histogram" || series.type === "stacked-bars") return null;
        const change = visibleRangeChange(series.data as readonly TimedValue[], from, to);
        return change === null ? null : signed(change, write);
      });
    });
  }

  /** Each legend's values: every series at the crosshair's time, or its latest off the plot, where it has none. */
  private read({ time, seriesData }: Partial<MouseEventParams> = {}): string[][] {
    return this.panes.map(({ series }, p) =>
      series.flatMap((item, s) => {
        const line = this.lines[p]?.[s];
        if (item.type === "stacked-bars") {
          if (!line) return item.segments.map(() => "—");
          const write = (value: number) => line.priceFormatter().format(value);
          const point =
            time === undefined
              ? item.data.findLast(({ values }) => Object.values(values).some((v) => typeof v === "number"))
              : (seriesData?.get(line) as StackedBarData | undefined);
          if (!point) return item.segments.map(() => "—");
          const vals = point.values;
          return item.segments.map(({ key }, idx) => {
            const v = Array.isArray(vals)
              ? (vals[idx] as number | null | undefined)
              : (vals as Readonly<Record<string, number | null | undefined>>)[key];
            return typeof v === "number" && Number.isFinite(v) ? write(v) : "—";
          });
        }
        if (!line) return ["—"];
        const write = (value: number) => line.priceFormatter().format(value);
        const latest = () =>
          item.type === "candlestick" ? item.data.at(-1) : item.data.findLast(({ value }) => value !== null);
        const point = time === undefined ? latest() : seriesData?.get(line);
        if (!point) return ["—"];
        if ("close" in point) {
          if (this.narrow) return [`C ${write(point.close)}`];
          return [`O ${write(point.open)} H ${write(point.high)} L ${write(point.low)} C ${write(point.close)}`];
        }
        if ("values" in point && Array.isArray(point.values)) {
          const val = point.values.find((v): v is number => typeof v === "number" && Number.isFinite(v));
          return [val === undefined ? "—" : write(val)];
        }
        return ["value" in point && typeof point.value === "number" ? write(point.value) : "—"];
      }),
    );
  }
}

/** A series' square in the legend: its colour, or two colours side by side when it draws in both directions. */
const swatch = (series: TimeSeriesChartSeries) => {
  if (series.type === "candlestick") {
    return { backgroundImage: "linear-gradient(90deg, var(--positive) 50%, var(--negative) 50%)" };
  }
  if (series.type === "baseline") {
    const top = series.color ?? "var(--positive)";
    const bottom = series.negativeColor ?? "var(--negative)";
    return { backgroundImage: `linear-gradient(90deg, ${top} 50%, ${bottom} 50%)` };
  }
  if (series.type === "stacked-bars") {
    return { backgroundColor: series.segments[0]?.color ?? "var(--chart-1)" };
  }
  if (series.type === "histogram" && series.negativeColor) {
    return { backgroundImage: `linear-gradient(90deg, ${series.color} 50%, ${series.negativeColor} 50%)` };
  }
  return { backgroundColor: series.color };
};

/** A hidden series' square: hollow, edged in the series' colour so text contrast stays full without fading. */
const hollowSwatch = (series: TimeSeriesChartSeries) => ({
  border: `1px solid ${
    series.type === "candlestick" || series.type === "baseline" || series.type === "stacked-bars"
      ? "var(--muted-foreground)"
      : series.color
  }`,
});

/** A series' latest value, which orders a side legend: a candlestick's close, any other series' last reading. */
const latestOf = (series: TimeSeriesChartSeries): number | undefined => {
  if (series.type === "stacked-bars") return undefined;
  if (series.type === "candlestick") return series.data.at(-1)?.close;
  for (let i = series.data.length - 1; i >= 0; i -= 1) {
    const value = series.data[i]?.value;
    if (typeof value === "number") return value;
  }
  return undefined;
};

const sameGrid = <T,>(a: T[][], b: T[][]) =>
  a.length === b.length &&
  a.every((row, i) => row.length === b[i]?.length && row.every((cell, j) => cell === b[i]?.[j]));

/**
 * Lightweight external store for live crosshair values and visible-range % changes so scrubbing or zooming at 120 FPS
 * updates only the leaf text spans instead of re-rendering the entire `TimeSeriesChart` tree on every frame.
 */
class ReadoutStore {
  private values: string[][] = [];
  private changes: (string | null)[][] = [];
  private readonly listeners = new Set<() => void>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setValues(next: string[][]) {
    if (sameGrid(this.values, next)) return;
    this.values = next;
    for (const listener of this.listeners) listener();
  }

  setChanges(next: (string | null)[][]) {
    if (sameGrid(this.changes, next)) return;
    this.changes = next;
    for (const listener of this.listeners) listener();
  }

  getValue(pane: number, index: number): string | undefined {
    return this.values[pane]?.[index];
  }

  getChange(pane: number, index: number): string | null {
    return this.changes[pane]?.[index] ?? null;
  }

  hasAnyChange(pane: number): boolean {
    return this.changes[pane]?.some((change) => Boolean(change)) ?? false;
  }
}

function ReadoutValue({
  store,
  pane,
  index,
  visible,
  className,
}: {
  store: ReadoutStore;
  pane: number;
  index: number;
  visible: boolean;
  className?: string | undefined;
}) {
  const value = useSyncExternalStore(
    store.subscribe,
    () => (visible ? store.getValue(pane, index) : "—"),
    () => (visible ? store.getValue(pane, index) : "—"),
  );
  return <span className={className}>{value}</span>;
}

function ReadoutChange({
  store,
  pane,
  index,
  visible,
  className,
  alwaysSpan = false,
}: {
  store: ReadoutStore;
  pane: number;
  index: number;
  visible: boolean;
  className?: string | undefined;
  alwaysSpan?: boolean | undefined;
}) {
  const change = useSyncExternalStore(
    store.subscribe,
    () => (visible ? store.getChange(pane, index) : null),
    () => (visible ? store.getChange(pane, index) : null),
  );
  if (!change && !alwaysSpan) return null;
  return (
    <span data-slot="time-series-chart-range-change" className={className}>
      {change}
    </span>
  );
}

/**
 * Series over time in panes on one time axis, TradingView style: lines, areas, volume bars, a gain and loss
 * baseline or candlesticks. Dragging pans, a pinch or the wheel (after a click into the chart) zooms, and the
 * crosshair moves every pane together; each pane's legend gives every series' value at the crosshair's time, or
 * its latest.
 */
export function TimeSeriesChart({
  panes,
  events,
  dividers,
  toggleSeries = false,
  legend = "top",
  showRangeChange = false,
  range,
  spaceAfter = 0,
  onZoom,
  scale = "linear",
  placeholder,
  credit = true,
  onChartReady,
  "aria-label": label,
}: TimeSeriesChartProps) {
  const locale = useLocale();
  const [root, width] = useElementWidth<HTMLDivElement>();
  // State, not a ref: the plot is absent while a placeholder stands in for it, and the chart is made when it arrives.
  const [plot, setPlot] = useState<HTMLDivElement | null>(null);
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [readoutStore] = useState(() => new ReadoutStore());
  const [crowded, setCrowded] = useState<ChartNote[]>([]);
  const [axisWidths, setAxisWidths] = useState<{ left: number; right: number }>({ left: 0, right: 0 });
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const hiddenLabels = toggleSeries ? hidden : EMPTY_HIDDEN;
  const toggle = (name: string) =>
    setHidden((previous) => {
      const next = new Set(previous);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  const zoomed = useRef(onZoom);
  const readyRef = useRef(onChartReady);
  const structure = panes
    .map(({ series }) =>
      series
        .map((item) => {
          const kind = item.type === "histogram" && item.negativeColor ? "diverging-histogram" : (item.type ?? "line");
          return `${kind}:${item.yAxis ?? "right"}`;
        })
        .join(),
    )
    .join("|");

  useEffect(() => {
    zoomed.current = onZoom;
  }, [onZoom]);

  useEffect(() => {
    readyRef.current = onChartReady;
  }, [onChartReady]);

  useEffect(() => {
    if (!plot || !structure) return;
    const made = new Drawing(
      plot,
      credit,
      structure,
      (next) => readoutStore.setValues(next),
      (next) => readoutStore.setChanges(next),
      () => zoomed.current?.(),
      setCrowded,
      setAxisWidths,
    );
    setDrawing(made);
    const cleanup = readyRef.current?.(made.context(plot));
    return () => {
      cleanup?.();
      made.remove();
    };
  }, [plot, credit, structure, readoutStore]);

  // A view from a time is a new object on every render; it frames the chart again only when its time changes.
  const named = typeof range === "object" ? undefined : range;
  const from = typeof range === "object" ? range.from : undefined;
  useEffect(() => {
    const view = named ?? (from === undefined ? undefined : { from });
    if (view) drawing?.show(view);
  }, [drawing, named, from]);

  useEffect(
    () => drawing?.fill(panes, events, dividers, locale, spaceAfter, showRangeChange),
    [drawing, panes, events, dividers, locale, spaceAfter, showRangeChange],
  );

  useEffect(() => drawing?.setHidden(hiddenLabels), [drawing, hiddenLabels]);

  const side = legend === "side";
  // Beside the plot the list takes its width from the chart's; the panes are then sized by the plot's own width.
  const beside = side && width >= SIDE_LEGEND_FROM;
  const plotWidth = beside ? width - SIDE_LEGEND - SIDE_LEGEND_GAP : width;
  useEffect(() => drawing?.layout(panes, plotWidth, scale, !side), [drawing, panes, plotWidth, scale, side]);

  const heights = paneHeights(panes, plotWidth);
  const tops = heights.map((_, p) => heights.slice(0, p).reduce((top, height) => top + height + DIVIDER, 0));
  const height = heights.reduce((sum, paneHeight) => sum + paneHeight + DIVIDER, -DIVIDER) + TIME_AXIS;
  const intraday = typeof panes[0]?.series[0]?.data[0]?.time === "number";
  const dates = useMemo(() => timeLabels(locale, intraday), [locale, intraday]);
  const sideHasChanges = useSyncExternalStore(
    readoutStore.subscribe,
    () => (side ? readoutStore.hasAnyChange(0) : false),
    () => false,
  );
  const legendItems = (pane: TimeSeriesChartPane, p: number) => {
    const interactive = toggleSeries && pane.series.length > 1;
    let valueIndex = 0;
    return pane.series.flatMap((series, s) => {
      if (series.type === "stacked-bars") {
        const visible = !hiddenLabels.has(series.label);
        return series.segments.map((segment) => {
          const idx = valueIndex;
          valueIndex += 1;
          return (
            <li key={`${series.label}:${segment.key}`} className="flex h-4 items-center gap-1.5 whitespace-nowrap">
              <span className="size-2 shrink-0" style={{ backgroundColor: segment.color }} />
              <span className="text-muted-foreground">{segment.label}</span>
              <ReadoutValue
                store={readoutStore}
                pane={p}
                index={idx}
                visible={visible}
                className="font-medium text-foreground tabular-nums"
              />
            </li>
          );
        });
      }
      const idx = valueIndex;
      valueIndex += 1;
      const visible = !hiddenLabels.has(series.label);
      const dot = visible ? swatch(series) : hollowSwatch(series);
      const struck = interactive && !visible;
      const body = (
        <>
          <span className="size-2 shrink-0" style={dot} />
          <span className={struck ? "text-muted-foreground line-through" : "text-muted-foreground"}>
            {series.label}
          </span>
          <ReadoutValue
            store={readoutStore}
            pane={p}
            index={idx}
            visible={visible}
            className={struck ? "text-muted-foreground tabular-nums" : "font-medium text-foreground tabular-nums"}
          />
          <ReadoutChange
            store={readoutStore}
            pane={p}
            index={s}
            visible={visible}
            className="text-muted-foreground tabular-nums"
          />
        </>
      );
      return [
        <li key={series.label} className="flex h-4 items-center gap-1.5 whitespace-nowrap">
          {interactive ? (
            <button
              type="button"
              aria-pressed={visible}
              onClick={() => toggle(series.label)}
              className="pointer-events-auto flex h-4 cursor-pointer items-center gap-1.5 text-left whitespace-nowrap"
            >
              {body}
            </button>
          ) : (
            body
          )}
        </li>,
      ];
    });
  };
  // Pre-sort the first pane's side-legend order once per panes change instead of scanning latestOf + sorting on every crosshair move.
  const firstPane = panes[0];
  const sideOrder = useMemo(() => {
    if (!side || !firstPane) return [];
    type SideOrderEntry = {
      key: string;
      toggles: string | undefined;
      series: TimeSeriesChartSeries;
      seriesIndex: number;
      valueIndex: number;
      name: string;
      segmentColor: string | undefined;
      latest: number | undefined;
      quiet: boolean;
    };
    let valueIndex = 0;
    const entries: SideOrderEntry[] = firstPane.series.flatMap((series, s): SideOrderEntry[] => {
      if (series.type === "stacked-bars") {
        return series.segments.map((segment) => {
          const idx = valueIndex;
          valueIndex += 1;
          return {
            key: `${series.label}:${segment.key}`,
            toggles: undefined,
            series,
            seriesIndex: s,
            valueIndex: idx,
            name: segment.label,
            segmentColor: segment.color,
            latest: undefined,
            quiet: false,
          };
        });
      }
      const idx = valueIndex;
      valueIndex += 1;
      return [
        {
          key: series.label,
          toggles: series.label,
          series,
          seriesIndex: s,
          valueIndex: idx,
          name: series.label,
          segmentColor: undefined,
          latest: latestOf(series),
          quiet: "color" in series && series.color === "var(--muted-foreground)",
        },
      ];
    });
    return [
      ...entries.filter(({ latest }) => latest !== undefined).toSorted((a, b) => (b.latest ?? 0) - (a.latest ?? 0)),
      ...entries.filter(({ latest }) => latest === undefined),
    ];
  }, [side, firstPane]);

  const sideLegend = (pane: TimeSeriesChartPane) => {
    const interactive = toggleSeries && pane.series.length > 1;
    return (
      <ul
        data-slot="time-series-chart-legend"
        data-placement="side"
        className="shrink-0 border-t font-sans"
        style={beside ? { width: SIDE_LEGEND } : undefined}
      >
        {sideOrder.map((entry) => {
          const visible = !hiddenLabels.has(entry.series.label);
          const dot =
            entry.segmentColor !== undefined
              ? { backgroundColor: entry.segmentColor }
              : visible
                ? swatch(entry.series)
                : hollowSwatch(entry.series);
          const name = (
            <>
              <span className="size-2 shrink-0" style={dot} />
              <span
                className={cn(
                  "min-w-0",
                  (entry.quiet || !visible) && "text-muted-foreground",
                  !visible && "line-through",
                )}
              >
                {entry.name}
              </span>
            </>
          );
          return (
            <li
              key={entry.key}
              className="grid items-center gap-x-2 border-b py-1"
              // The name takes what the figures leave; a change's column is one width, so the values before it end
              // in line down the list.
              style={{
                gridTemplateColumns: sideHasChanges
                  ? "minmax(0, 1fr) auto calc(var(--spacing) * 15)"
                  : "minmax(0, 1fr) auto",
              }}
            >
              {interactive && entry.toggles !== undefined ? (
                <button
                  type="button"
                  aria-pressed={visible}
                  onClick={() => toggle(entry.toggles ?? "")}
                  className="flex min-w-0 cursor-pointer items-center gap-2 text-left"
                >
                  {name}
                </button>
              ) : (
                <span className="flex min-w-0 items-center gap-2">{name}</span>
              )}
              <ReadoutValue
                store={readoutStore}
                pane={0}
                index={entry.valueIndex}
                visible={visible}
                className={cn("text-right tabular-nums", !visible && "text-muted-foreground")}
              />
              {sideHasChanges && (
                <ReadoutChange
                  store={readoutStore}
                  pane={0}
                  index={entry.seriesIndex}
                  visible={visible && entry.segmentColor === undefined}
                  alwaysSpan
                  className="text-right text-muted-foreground tabular-nums"
                />
              )}
            </li>
          );
        })}
      </ul>
    );
  };
  return (
    <>
      <div
        ref={root}
        data-slot="time-series-chart"
        role={label ? "figure" : undefined}
        aria-label={label}
        className="w-full font-mono text-xs"
      >
        {placeholder ? (
          <div
            data-slot="chart-placeholder"
            className="flex items-center justify-center"
            style={{ height: height + (panes[0] && !side ? TOP_LEGEND_STRIP : 0) }}
          >
            {placeholder}
          </div>
        ) : (
          // One wrapper in every layout, so the plot's element, and the chart drawn in it, outlive a resize that
          // moves a side legend under the plot.
          <div
            className={cn(side && "flex", side && (beside ? "items-start" : "flex-col"))}
            style={{ gap: side ? SIDE_LEGEND_GAP : undefined }}
          >
            {panes[0] && !side && (
              <ul
                data-slot="time-series-chart-legend"
                className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1 font-sans"
              >
                {legendItems(panes[0], 0)}
              </ul>
            )}
            <div className={cn("relative", beside ? "min-w-0 flex-1" : "w-full")} style={{ height }}>
              <div ref={setPlot} className="absolute inset-0" />
              {panes.slice(1).map((pane, offset) => {
                const p = offset + 1;
                const anyLeft = panes.some(({ series }) => series.some(({ yAxis }) => yAxis === "left"));
                const anyRight = panes.some(({ series }) => series.some(({ yAxis }) => yAxis !== "left"));
                const leftInset = anyLeft ? Math.max(56, axisWidths.left + 8) : 4;
                const rightInset = anyRight ? Math.max(64, axisWidths.right + 8) : 4;
                return (
                  <ul
                    // Panes are told apart by place: two may hold series of the same names.
                    key={p}
                    data-slot="time-series-chart-legend"
                    className="pointer-events-none absolute z-10 flex flex-wrap items-center gap-x-4 gap-y-0.5 font-sans"
                    style={{ top: (tops[p] ?? 0) + LEGEND_GAP, left: leftInset, right: rightInset }}
                  >
                    {legendItems(pane, p)}
                  </ul>
                );
              })}
            </div>
            {panes[0] && side && sideLegend(panes[0])}
          </div>
        )}
      </div>
      {!placeholder && crowded.length > 0 && (
        <ul
          data-slot="time-series-chart-notes"
          className="mt-2 flex flex-wrap gap-x-4 font-mono text-xs text-muted-foreground"
        >
          {crowded.map(({ time, text }) => (
            <li key={`${String(time)} ${text}`} className="flex items-center gap-1.5">
              <span className="size-2 shrink-0 bg-current" style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)" }} />
              <span>{dates.crosshair(time)}</span>
              <span className="text-foreground">{text}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
