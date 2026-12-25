import type { ReactNode } from "react";
import type { AxisScale } from "@siyahi/ui/lib/ticks";

/**
 * The colours a series may take: the five chart slots, muted for an "Other" past five, and the two meaning
 * colours for a gain and a loss.
 */
export type ChartColor =
  | "var(--chart-1)"
  | "var(--chart-2)"
  | "var(--chart-3)"
  | "var(--chart-4)"
  | "var(--chart-5)"
  | "var(--muted-foreground)"
  | "var(--positive)"
  | "var(--negative)";

/** The fields of a row that hold numbers: the ones a series can plot. */
export type NumericKey<T> = { [K in keyof T]-?: T[K] extends number | null | undefined ? K : never }[keyof T] & string;

/** One series: the field it plots, its name in the legend and tooltip, and its colour. */
export interface ChartSeriesItem<T> {
  key: NumericKey<T>;
  label: string;
  color: ChartColor;
  /**
   * Colour for bars below zero, for any two-direction series: `var(--negative)` beside `var(--positive)` for gain/loss,
   * or neutral slots such as `var(--chart-2)` beside `var(--chart-1)` for opposing flows (inflows vs outflows, imports vs exports).
   */
  negativeColor?: ChartColor | undefined;
  /**
   * Legend and tooltip label for bars below zero when `negativeColor` is set, such as "Net cash selling" beside
   * "Net cash buying" or "Outflows" beside "Inflows". Left out, the legend shows one chip for the series.
   */
  negativeLabel?: string | undefined;
  /**
   * The series' one figure, written beside its name in the legend, such as its total "₹6.2L". The page writes it, as
   * only it knows whether a sum, an average or the latest value is the one to read, and says which in the description.
   */
  figure?: string | undefined;
  /**
   * Which value axis plots this series: "left" by default, or "right" for a second measure with its own unit or scale.
   * Ignored on horizontal bars and stacked areas.
   */
  yAxis?: "left" | "right" | undefined;
}

/**
 * The series in draw, stack and legend order; give the slots in order from
 * --chart-1. A list, not an object keyed by field, because an object puts
 * number-like keys such as "2024" first whatever order the page wrote them in.
 */
export type ChartSeries<T> = readonly ChartSeriesItem<T>[];

/**
 * A labelled line across the plot: a level on the value axis (y), such as a limit, or a point on the x axis, such
 * as an event. A level is dashed, an event solid.
 */
export type ChartReferenceLine = (
  | {
      y: number;
      x?: never | undefined;
      /** Which value axis this level sits on; "left" by default. */
      yAxis?: "left" | "right" | undefined;
      edge?: never | undefined;
    }
  | {
      x: number | string;
      y?: never | undefined;
      yAxis?: never | undefined;
      /**
       * Where the rule stands on a category: through its middle, for an event in that month, or at its "start", for a
       * boundary such as a new financial year, which no bar should be struck through by.
       */
      edge?: "start" | "middle" | undefined;
    }
) & {
  label?: string | undefined;
  /** "strong" draws it in the text colour, for the line that matters most; "muted" by default. */
  emphasis?: "muted" | "strong" | undefined;
  /**
   * Where the label sits against the line; a limit's ({ y }) defaults to insideTopLeft. Left out on an event ({ x }),
   * the chart places its note: beside its rule, above the marks and clear of the other events' notes, or, with no
   * room on the plot, written out under it with its date. Give it only to pin a note where the page needs it.
   */
  labelPosition?: "insideTopLeft" | "insideTopRight" | "insideBottomLeft" | "insideBottomRight" | undefined;
};

/**
 * The yardstick a bar chart's other bars are read against: a figure of the page's own with the name it goes by,
 * such as a target or an average. A dashed rule in the text colour carries it across every bar.
 */
export interface ChartBenchmark {
  value: number;
  /** Written at the rule, such as "Target" or "S&P 500". */
  label: string;
}

/** A shaded stretch along the x axis behind the marks, such as a rally or an outage window. */
export interface ChartPeriod<X = number | string> {
  /** Start x value (inclusive). */
  from: X;
  /** End x value (inclusive); defaults to the last row's x value. */
  to?: X | undefined;
  /** A few lowercase words drawn at the shaded stretch's top-right edge, such as "short-covering rally". */
  label?: string | undefined;
}

/** A compact callout pointing to one data point without drawing a full vertical rule. */
export interface ChartAnnotation<X = number | string> {
  /** The row's x value. */
  x: X;
  /** Value on `yAxis` to anchor the callout dot at. Left out, anchors above the row's highest mark on `yAxis`. */
  y?: number | undefined;
  /** Which value axis `y` sits on; "left" by default. */
  yAxis?: "left" | "right" | undefined;
  /** Short callout text, such as "3.2L shorts" or "Nifty 25,932". */
  label: string;
  /** Accent colour for the anchor dot and leader; defaults to muted ink. */
  color?: ChartColor | undefined;
}

/** What BarChartCard, AreaChartCard and LineChartCard all take. */
export interface SeriesChartProps<T extends object, K extends keyof T> {
  title: ReactNode;
  description?: ReactNode;
  /** A range or mode toggle in the card's toolbar (or a short badge beside the title). */
  action?: ReactNode;
  /** One row per point on the axis, in axis order. */
  data: T[];
  /** The field the x axis reads: a month, an hour of day, a price bucket. One row per value; a repeated value is hidden behind the first. */
  xKey: K;
  series: ChartSeries<NoInfer<T>>;
  /** Categories to label, or tick positions with xDomain. Every named tick is drawn; other rows keep their marks and tooltips. */
  xTicks?: readonly T[K][] | undefined;
  /** The x axis ticks, and the tooltip's heading unless xTooltipFormatter is set. Defaults to the value as text. */
  xFormatter?: ((value: T[K]) => string) | undefined;
  /** The tooltip's heading, when it should say more than a tick: "19:34:13 IST" against "19:34". A note written out under the chart takes it for its date. */
  xTooltipFormatter?: ((value: T[K]) => string) | undefined;
  /** A series' value in the tooltip, and the y axis unless yTickFormatter is set. Defaults to the locale's numbers. */
  valueFormatter?: ((value: number) => string) | undefined;
  /**
   * The y axis, when its ticks should be shorter than the tooltip's figures: moneyCompact against money. It gets the
   * axis' largest tick as `scale`, so moneyCompact writes every tick in one unit.
   */
  yTickFormatter?: ((value: number, scale: number) => string) | undefined;
  /**
   * A fixed range for the value axis, such as [0, 100] for a percentage. By default the axis ends on the round
   * ticks that just cover the data (a 46,800 peak ends at 50,000), a stack's totals for a stack, and a bar chart's
   * always reaches zero.
   */
  yDomain?: [number, number] | undefined;
  /** Where the value axis puts its ticks, such as [0, 25, 50, 75, 100]. */
  yTicks?: readonly number[] | undefined;
  /**
   * Height of the plot and legend, in pixels. Left out, it follows the chart's width (fittedChartHeight). Sideways
   * bars grow when wrapped tick details need more room.
   */
  height?: number | undefined;
  /** A second line under each x tick, so a row's figure reads without a hover: "FY24" then "+₹1.2L". */
  xTickDetail?: ((row: T) => string) | undefined;
  /** A title under the x axis, such as "Hour of day (IST)". Not drawn on sideways bars. */
  xLabel?: string | undefined;
  /** A title beside the value axis, read bottom to top, such as "Orders". Not drawn on sideways bars. */
  yLabel?: string | undefined;
  /**
   * Limits and events to mark on the plot. A zero line draws by itself when a value goes below zero. An event's note
   * keeps clear of the marks and the other notes, so keep it to a few words.
   */
  referenceLines?: readonly ChartReferenceLine[] | undefined;
  /** Shaded x-axis stretches behind the marks, such as a rally or a policy window. */
  periods?: readonly ChartPeriod<NoInfer<T[K]>>[] | undefined;
  /** Compact callouts pointing to individual data points without drawing full vertical rules. */
  annotations?: readonly ChartAnnotation<NoInfer<T[K]>>[] | undefined;
  /**
   * Where the legend sits: "bottom" by default (under the plot), or "top" for a compact horizontal strip above the
   * plot matching TimeSeriesChart. Setting "top" on a line chart uses the strip instead of right-gutter end labels.
   */
  legendPosition?: "top" | "bottom" | undefined;
  /** Shown in the plot's place, at its height, such as a `Skeleton` while the data loads and a `BlockState` when there is none or it failed to load. */
  placeholder?: ReactNode;
  /** Lines under the chart, such as a caption or a takeaway, in the card's footer. */
  footer?: ReactNode;
  /**
   * Marks the data as old, with since when, such as "3 Nov": the chart greys out and a small "Stale · 3 Nov" note
   * sits under the title. The page decides; nothing is inferred from dates.
   */
  stale?: ReactNode;
  /**
   * Links this chart's hover to every chart on the page given the same id: hovering October in one marks October in
   * the others, each with its band or line and its tooltip. Charts match by x value, not position, so one starting in
   * April links with one starting in June. Linked charts also share their plot's left and right edges, the widest
   * value axis and gutter any of them needs, so stacked one under another a date sits at the same x in each. Give it
   * only to charts over the same months or categories.
   */
  syncId?: string | undefined;
}

/** What a chart of lines takes, LineChartCard and AreaChartCard: a forecast stretch and today. */
export interface LineMarksProps<T extends object, K extends keyof T> {
  /**
   * The x value from which the data is a forecast, such as the last month-end: each line goes dashed from it, a faint
   * hatched band labelled FORECAST covers the stretch, and the end dots are hollow.
   */
  forecastFrom?: NoInfer<T[K]> | undefined;
  /** The x value of today: a 1px rule in the link colour with a small TODAY label. */
  today?: NoInfer<T[K]> | undefined;
}

/** A numeric x axis, for samples in time or any measure where a mark can sit between two rows. */
export interface NumericXProps {
  /** The x axis runs over this range of the xKey field, which must hold numbers; without it the axis is one slot per row. */
  xDomain?: [number, number] | undefined;
}

/** A value axis that may run on a log scale: lines and areas, which need not start at zero as bars must. */
export interface ValueScaleProps {
  /**
   * "log" spreads values across powers of ten, for values that run from tiny to large; the first selection when
   * yScaleToggle is set. Log draws only when every value, and yDomain, is above zero; otherwise the axis is linear.
   * On log the axis ticks at 1, 2 and 5 inside yDomain, if given, and yTicks is not used.
   */
  yScale?: AxisScale | undefined;
  /** A Log scale switch for the value axis at the end of the header's row, after the action. */
  yScaleToggle?: boolean | undefined;
}

/** Settings for the right value axis drawn when any series (or bar-chart line) sets `yAxis: "right"`. */
export interface ChartRightAxis {
  /** A title beside the right value axis, read top to bottom, such as "Nifty 50". */
  label?: string | undefined;
  /** Writes right-axis values in the tooltip, and right ticks unless `tickFormatter` is set. Defaults to locale numbers. */
  valueFormatter?: ((value: number) => string) | undefined;
  /**
   * Shorter right-axis ticks than the tooltip's figures, such as `countCompact` against `fixed`. It gets the right
   * axis' largest tick as `scale`, so compact formatters write every tick in one unit.
   */
  tickFormatter?: ((value: number, scale: number) => string) | undefined;
  /** Fixed range for the right value axis; by default round ticks just cover the right-axis series. */
  domain?: [number, number] | undefined;
  /** Explicit tick positions on the right value axis. */
  ticks?: readonly number[] | undefined;
}

/** A secondary value axis on the right side of the plot, for a second measure with its own unit or scale. */
export interface RightAxisProps {
  /** Configures the right value axis drawn when any series (or bar-chart line) sets `yAxis: "right"`. */
  rightAxis?: ChartRightAxis | undefined;
}

/**
 * How a line or an area's edge joins its points: "linear" draws straight segments, as measured samples should
 * be drawn; "monotone", the default, smooths between them without overshooting a point.
 */
export type ChartCurve = "monotone" | "linear";

/**
 * A chart's height when the page fixes none: 45% of its width, from 240px on a phone to 420px, so a chart on a wide
 * screen stays a chart rather than a banner, and one on a phone still has room for its marks.
 */
export function fittedChartHeight(width: number): number {
  return Math.round(Math.min(420, Math.max(240, width * 0.45)));
}
