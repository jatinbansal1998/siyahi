import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type SVGProps,
} from "react";
import { fit, textWidth, valueAxisWidth, wrap } from "@siyahi/ui/lib/fit-text";
import { keepAmounts } from "@siyahi/ui/lib/keep-amounts";
import { barFill } from "@siyahi/ui/lib/bar-fill";
import { cn } from "@siyahi/ui/lib/utils";
import {
  AreaChart,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type TooltipValueType,
  useActiveTooltipCoordinate,
  type LineProps,
  useChartWidth,
  usePlotArea,
  useXAxisScale,
  useXAxisTicks,
  useYAxisScale,
  useYAxisTicks,
} from "recharts";
import { LOG_BLOCKED, useAxisScale } from "@siyahi/ui/components/siyahi/scale-toggle";
import { StaleNote } from "@siyahi/ui/components/siyahi/stale-note";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@siyahi/ui/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@siyahi/ui/components/ui/chart";
import {
  fittedChartHeight,
  type ChartColor,
  type ChartCurve,
  type ChartBenchmark,
  type ChartReferenceLine,
  type ChartSeries,
  type ChartSeriesItem,
  type LineMarksProps,
  type NumericXProps,
  type RightAxisProps,
  type SeriesChartProps,
  type ValueScaleProps,
} from "@siyahi/ui/lib/chart-series";
import {
  EndLabels,
  EventNotes,
  PointAnnotations,
  QUIET,
  ShadedPeriodLabels,
  ShadedPeriods,
  TimeMarks,
  endLabelRoom,
  endLabelsFit,
  linesEndAtEdge,
} from "@siyahi/ui/lib/chart-marks";
import { useFormat } from "@siyahi/ui/lib/format";
import { fitsLog, linearAxis, logAxis } from "@siyahi/ui/lib/ticks";
import { useMeasuredElementWidth } from "@siyahi/ui/lib/use-element-width";
import { useRenderWhenFontsLoad } from "@siyahi/ui/lib/use-render-when-fonts-load";

const AXIS_TITLE = "fill-muted-foreground text-xs";
/** Recharts' CartesianGrid runs its default tick generator (calling DOM getBoundingClientRect per tick) even when a grid direction is disabled; return [] to skip it. */
const NO_GRID_LINES = (): number[] => [];

/** Maps precomputed axis ticks to pixel coordinates without Recharts' DOM `measureTextWithDOM` reflow loop. */
function gridCoordinates(
  ticks: readonly number[],
  scale: { map(input: unknown): number | undefined } | undefined,
  minValue: number,
  maxValue: number,
  syncWithTicks: boolean,
): number[] {
  if (!scale) return [];
  const values: number[] = [];
  let hasMin = false;
  let hasMax = false;
  for (const tick of ticks) {
    const coord = scale.map(tick);
    if (typeof coord !== "number" || !Number.isFinite(coord)) continue;
    if (coord === minValue) hasMin = true;
    if (coord === maxValue) hasMax = true;
    values.push(coord);
  }
  if (!syncWithTicks) {
    if (!hasMin) values.push(minValue);
    if (!hasMax) values.push(maxValue);
  }
  return values;
}
// Recharts 3.8 draws tick labels in a layer of their own, which the core chart's
// muted-tick rule no longer reaches, so they would keep Recharts' #666 in both schemes. Ticks take the page face:
// Recharts drops ticks that would collide by measuring each label in the body's font, so a tick drawn in another
// face (the mono, wider) ran into its neighbour.
// It takes no width, or Recharts wraps it to one, by a measure it took before the page's font loaded and keeps:
// "₹60,000 Cr" broke before its Cr on an axis with room for it.
const TICK = { className: "fill-muted-foreground", width: undefined };
const NO_LINES: readonly ChartReferenceLine[] = [];
const RIGHT_AXIS = "right";

/** A series' figure beside its name in a legend. */
function LegendFigure({ children }: { children: string }) {
  return (
    <span data-slot="legend-figure" className="font-medium text-foreground tabular-nums">
      {children}
    </span>
  );
}

/**
 * Horizontal legend strip rendered above the plot when `legendPosition="top"`, matching TimeSeriesChart's top legend
 * rhythm while keeping square chips for bars/areas, strokes for lines, negativeLabel splits, and quiet raise buttons.
 */
function TopLegend<T>({
  series,
  lines,
  raisable,
  raised,
  onRaise,
}: {
  series: ChartSeries<T>;
  lines?: ChartSeries<T> | undefined;
  raisable: boolean;
  raised: ChartSeriesItem<T>["key"] | undefined;
  onRaise: (key: ChartSeriesItem<T>["key"] | undefined) => void;
}) {
  const overlay = lines ?? [];
  const lineKeys = new Set(overlay.map(({ key }) => key));
  const items = [...series, ...overlay];
  return (
    <ul data-slot="chart-legend-top" className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      {items.flatMap(({ key, label, color, negativeColor, negativeLabel, figure }) => {
        const isLine = lineKeys.has(key);
        const swatch = isLine ? (
          <LineSwatch color={color} />
        ) : (
          <span className="size-2 shrink-0" style={{ backgroundColor: color }} />
        );
        const entry =
          raisable && color === QUIET ? (
            <li key={key}>
              <button
                type="button"
                aria-pressed={raised === key}
                onClick={() => onRaise(raised === key ? undefined : key)}
                className="flex items-center gap-1.5 text-muted-foreground aria-pressed:text-foreground"
              >
                <span className="size-2 shrink-0 bg-current" />
                {label}
                {figure && <LegendFigure>{figure}</LegendFigure>}
              </button>
            </li>
          ) : (
            <li key={key} className={cn("flex items-center gap-1.5", color === QUIET && "text-muted-foreground")}>
              {swatch}
              <span>{label}</span>
              {figure && <LegendFigure>{figure}</LegendFigure>}
            </li>
          );
        const list = [entry];
        if (negativeColor && negativeLabel) {
          list.push(
            <li key={`${key}__negative`} className="flex items-center gap-1.5">
              <span className="size-2 shrink-0" style={{ backgroundColor: negativeColor }} />
              <span>{negativeLabel}</span>
            </li>,
          );
        }
        return list;
      })}
    </ul>
  );
}

/**
 * Normalizes a chart's stacked series to 0–1 shares per row for `stacked="percent"`, leaving right-axis series and
 * line overlays untouched and returning a WeakMap back to each row's raw values for the tooltip.
 */
export function normalizePercentStack<T extends object>(
  data: readonly T[],
  series: ChartSeries<T>,
): { data: T[]; rawOf: WeakMap<T, T>; hasNegative: boolean } {
  const keys = series.map(({ key }) => key);
  const rawOf = new WeakMap<T, T>();
  let hasNegative = false;
  const normalized = data.map((row) => {
    let total = 0;
    for (const key of keys) {
      const value = row[key as keyof T];
      if (typeof value === "number" && Number.isFinite(value)) {
        if (value < 0) hasNegative = true;
        total += Math.abs(value);
      }
    }
    const copy = { ...row };
    for (const key of keys) {
      const value = row[key as keyof T];
      if (typeof value === "number" && Number.isFinite(value)) {
        (copy as Record<string, unknown>)[key] = total > 0 ? value / total : 0;
      }
    }
    rawOf.set(copy, row);
    return copy;
  });
  return { data: normalized, rawOf, hasNegative };
}

/**
 * The default legend under the plot: wraps on narrow cards, and splits a signed series that names its negative half
 * (`negativeColor` + `negativeLabel`) into two chips so both directions read in the legend without splitting the data.
 * A series with a `figure` takes the config entry that writes it beside the name, which the tooltip does not read.
 */
function SeriesLegend<T>({
  series,
  lines,
  payload,
  ...props
}: ComponentProps<typeof ChartLegendContent> & { series: ChartSeries<T>; lines?: ChartSeries<T> | undefined }) {
  const figured = new Set<string>([...series, ...(lines ?? [])].flatMap(({ key, figure }) => (figure ? [key] : [])));
  const negativeByKey = new Map<string, { color: ChartColor; negativeColor: ChartColor; negativeLabel: string }>(
    series.flatMap((item) =>
      item.negativeColor && item.negativeLabel
        ? [
            [
              item.key,
              { color: item.color, negativeColor: item.negativeColor, negativeLabel: item.negativeLabel },
            ] as const,
          ]
        : [],
    ),
  );
  const expanded =
    (negativeByKey.size === 0 && figured.size === 0) || !payload
      ? payload
      : payload.flatMap((entry) => {
          const key = String(entry.dataKey ?? "");
          const named = figured.has(key) ? { ...entry, dataKey: `${key}__figure` } : entry;
          const extra = negativeByKey.get(key);
          if (!extra) return [named];
          return [
            { ...named, color: extra.color },
            {
              ...entry,
              value: extra.negativeLabel,
              dataKey: `${String(entry.dataKey)}__negative`,
              color: extra.negativeColor,
            },
          ];
        });
  return <ChartLegendContent className="flex-wrap gap-y-1" {...props} payload={expanded} />;
}

export { barFill };

/** A line's key in the legend and tooltip: a short stroke of its colour, where a bar's is a square. */
function LineSwatch({ color }: { color: string | undefined }) {
  return <span data-slot="line-swatch" className="h-0.5 w-3 shrink-0" style={{ backgroundColor: color }} />;
}

// The legend renders a config icon as a component, so each colour keeps one: a new one each render would remount.
const LINE_ICONS = new Map<ChartColor, ComponentType>();
function lineIcon(color: ChartColor): ComponentType {
  let icon = LINE_ICONS.get(color);
  if (!icon) {
    icon = () => <LineSwatch color={color} />;
    LINE_ICONS.set(color, icon);
  }
  return icon;
}

interface QuietLegendProps<T> {
  series: ChartSeries<T>;
  /** The marks are lines a raised copy can trace; a stack's bands are not, so its grey names stay plain. */
  raisable: boolean;
  raised: ChartSeriesItem<T>["key"] | undefined;
  onRaise: (key: ChartSeriesItem<T>["key"] | undefined) => void;
}

/**
 * The legend when some series are quiet: every series by name. The grey ones share a colour, so a legend square
 * cannot say which line is which; on lines each grey name is a button that raises its line in the text colour, over
 * the rest. A stack's grey bands sit in the legend's order, bottom to top.
 */
export function QuietLegend<T>({ series, raisable, raised, onRaise }: QuietLegendProps<T>) {
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-3"
      // Recharts reads focus and keys anywhere in the chart as the keyboard moving along the plot, and opens the
      // tooltip over the lines; a legend name taking focus or Enter is not that.
      onFocus={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      {series.flatMap(({ key, label, color, negativeColor, negativeLabel, figure }) => {
        const items =
          raisable && color === QUIET
            ? [
                <button
                  key={key}
                  type="button"
                  aria-pressed={raised === key}
                  onClick={() => onRaise(raised === key ? undefined : key)}
                  className="flex items-center gap-1.5 text-muted-foreground aria-pressed:text-foreground"
                >
                  <div className="size-2 shrink-0 bg-current" />
                  {label}
                  {figure && <LegendFigure>{figure}</LegendFigure>}
                </button>,
              ]
            : [
                <div key={key} className={cn("flex items-center gap-1.5", color === QUIET && "text-muted-foreground")}>
                  <div className="size-2 shrink-0" style={{ backgroundColor: color }} />
                  {label}
                  {figure && <LegendFigure>{figure}</LegendFigure>}
                </div>,
              ];
        if (negativeColor && negativeLabel) {
          items.push(
            <div key={`${key}__negative`} className="flex items-center gap-1.5">
              <div className="size-2 shrink-0" style={{ backgroundColor: negativeColor }} />
              {negativeLabel}
            </div>,
          );
        }
        return items;
      })}
    </div>
  );
}

/**
 * A reference line over a card-coloured band, so it stays traceable where it crosses a bar or an area: the text
 * colour on --chart-1 is only 2:1, but each against the card is well over 3:1.
 */
export function haloLine({ x1, y1, x2, y2, stroke, strokeDasharray }: SVGProps<SVGLineElement>) {
  return (
    <g>
      <line data-slot="reference-line-halo" x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--card)" strokeWidth={4} />
      <line
        className="recharts-reference-line-line"
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={stroke}
        strokeDasharray={strokeDasharray}
        strokeWidth={1}
      />
    </g>
  );
}

type StackOffset = "none" | "sign";

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/**
 * The values a value axis must reach: each one drawn, or a stack's running totals, where its segments end. A "sign"
 * stack runs a row's losses down from zero and its gains up, so the row reaches its two sums.
 */
export function axisValues<T>(data: readonly T[], series: ChartSeries<T>, stackOffset?: StackOffset): number[] {
  return data.flatMap((row) => {
    const values = series
      .map(({ key }): unknown => row[key as keyof T])
      .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
    if (stackOffset === "none") {
      let total = 0;
      return [0, ...values.map((value) => (total += value))];
    }
    if (stackOffset === "sign") {
      return [sum(values.filter((value) => value < 0)), sum(values.filter((value) => value > 0))];
    }
    return values;
  });
}

/** The value levels a page marks with reference lines. */
const levelsOf = (lines: readonly ChartReferenceLine[]) => lines.flatMap(({ y }) => (y === undefined ? [] : [y]));

/**
 * A log value axis over the values and the page's levels above zero: a level at or under zero has no place on it, and
 * must not turn Log off.
 */
export function logValueAxis(
  values: readonly number[],
  referenceLines: readonly ChartReferenceLine[],
  range?: readonly [number, number],
) {
  return logAxis([...values, ...levelsOf(referenceLines).filter((level) => level > 0)], range);
}

/**
 * A linear value axis that just covers what is drawn: the values (a stack's totals), any lines over bars, the page's
 * levels and ticks, and zero under bars, so no bar hangs from its smallest loss and no level falls off the plot.
 */
export function linearValueAxis<T>(
  data: readonly T[],
  series: ChartSeries<T>,
  {
    stackOffset,
    referenceLines = NO_LINES,
    yTicks = [],
    bars = false,
    lines = [],
  }: {
    stackOffset?: StackOffset | undefined;
    referenceLines?: readonly ChartReferenceLine[] | undefined;
    yTicks?: readonly number[] | undefined;
    bars?: boolean | undefined;
    /** Lines over the bars: each value drawn, never added to a stack. */
    lines?: ChartSeries<T> | undefined;
  },
) {
  return linearAxis([
    ...axisValues(data, series, stackOffset),
    ...axisValues(data, lines),
    ...levelsOf(referenceLines),
    ...yTicks,
    ...(bars ? [0] : []),
  ]);
}

export interface ChartFrameProps<T extends object, K extends keyof T>
  extends SeriesChartProps<T, K>, NumericXProps, ValueScaleProps, LineMarksProps<T, K>, RightAxisProps {
  chart: typeof AreaChart | typeof BarChart | typeof LineChart;
  /** One Bar, Area or Line per series, then one Line per line. */
  children: ReactNode;
  /**
   * Bars run sideways: the categories go down the left, where long names fit, as in shadcn's
   * chart-bar-horizontal. The value axis runs along the bottom when yTickFormatter is given, and is hidden
   * otherwise. x and y keep their meaning: x is the category, y the value.
   */
  horizontal?: boolean | undefined;
  /**
   * The series stack: "none" adds each onto the running total, as a stacked area does; "sign" stacks negative values
   * below zero and positive ones above.
   */
  stackOffset?: StackOffset | undefined;
  onClick?: ComponentProps<typeof BarChart>["onClick"] | undefined;
  /** A tooltip row per hovered mark; by default each series' colour, label and formatted value (seriesRow). */
  tooltipRow?: ComponentProps<typeof ChartTooltipContent>["formatter"] | undefined;
  /** The legend under the plot; by default one chip per series. */
  legend?: ReactElement | undefined;
  /** The title or the value axis names the one series, so a legend chip would repeat it. */
  hideLegend?: boolean | undefined;
  /** Why this chart cannot go on a log scale whatever its values, such as stacked areas adding up from zero. */
  logBlocked?: string | undefined;
  /** The marks are lines (a line chart, unstacked areas): name each series at its line's end, where there is room. */
  endLabels?: boolean | undefined;
  /** Hatch a forecast stretch, behind lines that sit on card halos; a stack's fills cover it already. */
  forecastHatch?: boolean | undefined;
  /** The lines' curve, which a grey line raised from the legend is drawn with too. */
  curve?: ChartCurve | undefined;
  /** Lines drawn over bars: on the value axis unstacked, and in the tooltip and legend with a line's key. */
  lines?: ChartSeries<T> | undefined;
  /** The lines have drawn in (useDrawIn): their end dots no longer fade in each time Recharts redraws them. */
  drawn?: boolean | undefined;
  /**
   * What sideways bars write beside each bar (barEndValue): the plot keeps room for the widest figure at its right,
   * and drops the gridlines unless the page asks for the value axis with yTickFormatter.
   */
  barEndValues?: ((value: number) => string) | undefined;
  /** The yardstick the bars are read against: a dashed rule in the text colour at its value, named at the rule. */
  benchmark?: ChartBenchmark | undefined;
}

/** The pixels a sideways bar's figure keeps clear of its bar's end. */
const END_VALUE_GAP = 6;
/** A sideways row with one bar, the height of a table's row; a group of bars takes 20px each and 8px between rows. */
const BAR_ROW = 28;

/**
 * A sideways bar's figure, written right of its bar in the text colour: at the end of a bar above zero, and just past
 * zero for one below, where its row is empty, so a phone's plot keeps one figure's room rather than two. On a box of
 * the card's colour, so a benchmark's rule never strikes through it.
 */
export function barEndValue(format: (value: number) => string) {
  return function BarEndValue({
    x,
    y,
    width,
    height,
    value,
  }: {
    x?: number | string | undefined;
    y?: number | string | undefined;
    width?: number | string | undefined;
    height?: number | string | undefined;
    value?: unknown;
  }) {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    const from = Number(x);
    const text = format(value);
    // A bar's right edge: its end above zero, the zero line below it.
    const at = Math.max(from, from + Number(width)) + END_VALUE_GAP;
    const middle = Number(y) + Number(height) / 2;
    return (
      <g data-slot="bar-end-value">
        <rect x={at - 2} y={middle - 8} width={Math.ceil(textWidth(text)) + 4} height={16} className="fill-card" />
        <text x={at} y={middle} dominantBaseline="central" className="fill-foreground text-xs tabular-nums">
          {text}
        </text>
      </g>
    );
  };
}

interface DrawIn {
  drawn: boolean;
  /** For every Line and Area the card draws. */
  motion: Pick<LineProps, "animationDuration" | "isAnimationActive" | "onAnimationStart" | "onAnimationEnd">;
}

const DRAW_IN_MS = 350;

/**
 * The pen-stroke draw-in, on a card's first draw only. Recharts plays it again on every redraw, such as a resize or
 * new data, growing the line from its old length while its end dot jumps to the new end, so the line stopped short
 * of its dot for a second (#109).
 */
export function useDrawIn(): DrawIn {
  const [drawn, setDrawn] = useState(false);
  const start = useRef<number | undefined>(undefined);
  // Recharts restarts a running draw when these callbacks change, so each keeps one identity.
  // Resetting start on each start ensures a layout-interrupted restart gets its own full elapsed window instead of
  // inheriting an earlier mount timestamp and marking the draw finished before the line animates.
  const onAnimationStart = useCallback(() => {
    start.current = performance.now();
  }, []);
  // Recharts also ends a draw that a redraw interrupts, as when the chart first lays itself out and restarts it from
  // where it got to: those end within a tenth of a second. Requiring 70% of DRAW_IN_MS tells a real completion apart
  // from an early layout abort even on a busy page.
  const onAnimationEnd = useCallback(() => {
    if (start.current !== undefined && performance.now() - start.current >= DRAW_IN_MS * 0.7) setDrawn(true);
  }, []);
  return {
    drawn,
    motion: {
      animationDuration: DRAW_IN_MS,
      isAnimationActive: drawn ? false : "auto",
      onAnimationStart,
      onAnimationEnd,
    },
  };
}

/**
 * The colour a series' Bar takes, which its legend chip shows: the negative colour when every value drawn is below
 * zero, since each bar's own Cell follows its sign but the chip follows the Bar.
 */
export function seriesFill<T>(item: ChartSeriesItem<T>, data: readonly T[]): ChartColor {
  const values = data
    .map((row) => row[item.key as keyof T])
    .filter((value) => Number.isFinite(value))
    .map(Number);
  return item.negativeColor && values.length > 0 && values.every((value) => value < 0)
    ? item.negativeColor
    : item.color;
}

/**
 * A Line or Area's dots: one solid dot on the latest point, ringed in the card's colour so it stands clear of the
 * grid, and none elsewhere. The eye lands on now, where a reader starts.
 */
type EndDotRenderer = (props: {
  cx?: number | undefined;
  cy?: number | undefined;
  index?: number | undefined;
}) => ReactElement;
const END_DOT_CACHE_MAX = 256;
const END_DOT_CACHE = new Map<string, EndDotRenderer>();

export function endDot(color: ChartColor, count: number, hollow = false): EndDotRenderer {
  const key = `${color}|${count}|${hollow ? 1 : 0}`;
  let render = END_DOT_CACHE.get(key);
  if (!render) {
    render = ({ cx, cy, index }) =>
      index === count - 1 && cx !== undefined && cy !== undefined ? (
        hollow ? (
          // A forecast's end is not a reading: the dot is hollow.
          <circle key="end" cx={cx} cy={cy} r={3.5} fill="var(--card)" stroke={color} strokeWidth={1.5} />
        ) : (
          <circle key="end" cx={cx} cy={cy} r={4} fill={color} stroke="var(--card)" strokeWidth={2} />
        )
      ) : (
        <g key={index} />
      );
    if (END_DOT_CACHE.size >= END_DOT_CACHE_MAX) {
      const oldest = END_DOT_CACHE.keys().next().value;
      if (oldest !== undefined) END_DOT_CACHE.delete(oldest);
    }
    END_DOT_CACHE.set(key, render);
  }
  return render;
}

/**
 * A tooltip row: the series' colour and label, then its value as the page formats it, or — when the row has none. A
 * line over bars is keyed by a stroke rather than a square. A right-axis series takes `rightFormatValue`, and a
 * negative bar with `negativeLabel` shows that name beside its negative colour.
 */
export function seriesRow<T>(
  series: ChartSeries<T>,
  formatValue: (value: number) => string,
  lines: ChartSeries<T> = [],
  rightFormatValue: (value: number) => string = formatValue,
) {
  return (value: unknown, _name: unknown, item: { dataKey?: unknown }) => {
    const line = lines.find(({ key }) => key === item.dataKey);
    const entry = line ?? series.find(({ key }) => key === item.dataKey);
    const negative = Boolean(entry?.negativeColor) && value != null && Number(value) < 0;
    const color = negative ? entry?.negativeColor : entry?.color;
    const label = negative && entry?.negativeLabel ? entry.negativeLabel : entry?.label;
    const format = entry?.yAxis === "right" ? rightFormatValue : formatValue;
    return (
      <>
        {line ? (
          <LineSwatch color={color} />
        ) : (
          <span className="size-2.5 shrink-0 rounded-xs" style={{ backgroundColor: color }} />
        )}
        <span className="text-muted-foreground">{label}</span>
        <span className="ml-auto font-mono font-medium text-foreground tabular-nums">
          {value == null ? "—" : format(Number(value))}
        </span>
      </>
    );
  };
}

/** Tooltip row for `stacked="percent"` charts: prints each stacked series' share with its raw figure in brackets. */
export function percentSeriesRow<T extends object>(
  percent: ReturnType<typeof normalizePercentStack<T>> | undefined,
  series: ChartSeries<T>,
  stackedSeries: ChartSeries<T>,
  formatPct: (value: number) => string,
  formatRaw: ((value: number) => string) | undefined,
  defaultFormat: (value: number) => string,
  lines: ChartSeries<T> = [],
  rightFormat: (value: number) => string = defaultFormat,
) {
  if (!percent) return undefined;
  const stackedKeys = new Set<string>(stackedSeries.map(({ key }) => key));
  const fallback = seriesRow(series, formatRaw ?? defaultFormat, lines, rightFormat);
  return (value: unknown, name: unknown, item: { dataKey?: unknown; payload?: unknown }) => {
    const key = String(item.dataKey ?? "");
    if (!stackedKeys.has(key)) return fallback(value, name, item);
    const entry = series.find((s) => s.key === key);
    const rawRow = item.payload ? percent.rawOf.get(item.payload as T) : undefined;
    const raw = rawRow ? rawRow[key as keyof T] : undefined;
    const share = value == null ? "—" : formatPct(Number(value));
    const detail = formatRaw && typeof raw === "number" && Number.isFinite(raw) ? ` (${formatRaw(raw)})` : "";
    const negative = Boolean(entry?.negativeColor) && value != null && Number(value) < 0;
    const color = negative ? entry?.negativeColor : entry?.color;
    const label = negative && entry?.negativeLabel ? entry.negativeLabel : entry?.label;
    return (
      <>
        <span className="size-2.5 shrink-0 rounded-xs" style={{ backgroundColor: color }} />
        <span className="text-muted-foreground">{label}</span>
        <span className="ml-auto font-mono font-medium text-foreground tabular-nums">
          {share}
          {detail}
        </span>
      </>
    );
  };
}

interface TickProps {
  x?: number | string | undefined;
  y?: number | string | undefined;
  payload?: { value?: unknown } | undefined;
}

/**
 * A value tick's text formatted against the axis' largest tick, so every label shares one unit: ₹1.6L down to ₹0.4L,
 * never ₹80,000 halfway up. `ownUnit` writes each in its own, as on a log axis, whose ticks run across powers of ten:
 * ₹20,000, ₹1L, ₹5 Cr.
 */
const valueTickText =
  (formatter: (value: number, scale: number) => string, ownUnit = false) =>
  (value: number, ticks: readonly number[]): string =>
    formatter(value, ownUnit ? Math.abs(value) : Math.max(Math.abs(value), ...ticks.map((tick) => Math.abs(tick))));

interface SvgTickProps {
  x?: number | string | undefined;
  y?: number | string | undefined;
  dx?: number | string | undefined;
  dy?: number | string | undefined;
  textAnchor?: "start" | "middle" | "end" | "inherit" | undefined;
  verticalAnchor?: "start" | "middle" | "end" | undefined;
  fill?: string | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  payload?: { value?: unknown } | undefined;
}

interface ValueTickProps extends SvgTickProps {
  /** The axis that carries the values: y, or x when the bars run sideways. */
  axis: "x" | "y";
  /** Which y axis to read ticks from; default axis when omitted. */
  yAxisId?: string | number | undefined;
  text: (value: number, ticks: readonly number[]) => string;
}

/**
 * Plain SVG axis tick replacing Recharts' default `<Text>` (which measures via a body-level
 * `recharts_measurement_span` and forces synchronous full-document reflows on every tick).
 */
function PlainTick({
  x,
  y,
  dx,
  dy,
  textAnchor,
  verticalAnchor,
  fill = "var(--muted-foreground)",
  className,
  style,
  payload,
  tickFormatter,
  index,
}: SvgTickProps & {
  tickFormatter?: ((value: never, index: number) => string) | undefined;
  index?: number | undefined;
}) {
  const raw = payload?.value;
  if (raw === undefined || raw === null) return null;
  const label = tickFormatter ? tickFormatter(raw as never, index ?? 0) : String(raw);
  const baselineDy = verticalAnchor === "start" ? "0.71em" : verticalAnchor === "middle" ? "0.355em" : undefined;
  return (
    <text
      x={x}
      y={y}
      dx={dx}
      dy={dy}
      textAnchor={textAnchor}
      fill={fill}
      className={cn("recharts-text recharts-cartesian-axis-tick-value", className)}
      style={style}
    >
      <tspan x={x} dy={baselineDy}>
        {label}
      </tspan>
    </text>
  );
}

/** Stable module-level tick element replacing Recharts' default `<Text>` without churning element identity on re-render. */
export const PLAIN_TICK = <PlainTick {...TICK} />;

/**
 * A value-axis tick written by `text` with the axis' ticks: Recharts' tickFormatter sees one value at a time; the
 * axis' ticks come from its hooks. Drawn as plain SVG `<text>` via PlainTick.
 */
function ValueTick({ payload, axis, yAxisId, text, ...rest }: ValueTickProps) {
  const xTicks = useXAxisTicks();
  const yTicks = useYAxisTicks(yAxisId);
  const ticks = ((axis === "x" ? xTicks : yTicks) ?? []).map(({ value }) => Number(value));
  // Recharts clones `tickFormatter` onto custom tick elements; clear it so PlainTick does not re-format `text`'s string.
  return <PlainTick {...rest} tickFormatter={undefined} payload={{ value: text(Number(payload?.value), ticks) }} />;
}

/**
 * Room to keep right of the plot for a bottom axis' last tick label, which centres on the domain's right end: half
 * the label, and at least 24px.
 */
function endRoom<V>(text: (value: V) => string, ticks: readonly V[]): number {
  const last = ticks.at(-1);
  return Math.max(24, Math.ceil((last === undefined ? 0 : textWidth(text(last))) / 2) + 4);
}

const widest = (texts: readonly string[]) => Math.max(0, ...texts.map((text) => textWidth(text)));

/** Up to this many columns, a chart fits its card whatever its width, wrapping their names: nobody scrolls for one bar. */
const FEW_COLUMNS = 6;

/** Every `step`th value back from the last: a step a reader can count by, always with the latest named. */
export const everyNth = <V,>(values: readonly V[], step: number): V[] =>
  values.filter((_, index) => (values.length - 1 - index) % step === 0);

/** The height of one line of a tick's text. */
const TICK_LINE = 14;
/**
 * How far a sideways bar's name ends above, and its detail starts below, the line that parts them. A name's last
 * line sits on its baseline and a detail's first line hangs from its top, so their boxes reach about 3px into this
 * room each: 4px a side leaves them just apart.
 */
const DETAIL_GAP = 4;

/** Breaks `text` into at most two lines fitting `room` px using canvas-cached metrics (zero DOM reflows). */
function fitTwoLines(text: string, room: number): string[] {
  if (room <= 0) return [text];
  const lines = wrap(text, room);
  if (lines.length === 1) {
    const only = lines[0] ?? text;
    return [textWidth(only) > room ? fit(only, room) : only];
  }
  const first = lines[0] ?? text;
  const rest = lines.slice(1).join(" ");
  return [textWidth(first) > room ? fit(first, room) : first, fit(rest, room)];
}

/**
 * How many lines a sideways bar's name or detail takes in the category axis' `room`: one, or two where it wraps. A
 * third is cut by `fitTwoLines`, so a row's height is known before it draws.
 */
function sidewaysLines(text: string, room: number): number {
  return room > 0 && textWidth(text) > room ? 2 : 1;
}

/** Category axis width for horizontal bar charts: measured to the widest label, clamped to `[56, min(240, 45%)]`. */
function horizontalAxisWidth<T extends object, K extends keyof T>(
  data: readonly T[],
  xKey: K,
  xFormatter: (value: T[K]) => string,
  detailOf: ((row: T) => string) | undefined,
  chartWidth: number,
): number {
  const cap = Math.min(240, Math.floor((chartWidth || 320) * 0.45));
  let maxText = 0;
  for (const row of data) {
    maxText = Math.max(maxText, textWidth(xFormatter(row[xKey])));
    if (detailOf) maxText = Math.max(maxText, textWidth(detailOf(row)));
  }
  const needed = Math.ceil(maxText) + 18;
  return Math.max(Math.min(56, cap), Math.min(cap, needed));
}

/**
 * An x tick with a second line or explicit position: Recharts'
 * own ticks would rather drop a label than let it run into the next. With a detail, the second line comes from the
 * tick's row; under a column the lines hang below the axis, and beside a horizontal bar the name and the detail
 * together centre on it. Uses plain SVG `<text>` + canvas-cached `fitTwoLines` instead of Recharts `<Text>` so
 * mounting horizontal bar charts performs zero DOM `getBoundingClientRect` reflows.
 */
function fittedTick<T extends object, K extends keyof T>(
  data: readonly T[],
  xKey: K,
  xFormatter: (value: T[K]) => string,
  detailOf: ((row: T) => string) | undefined,
  beside: boolean,
  labelWidth?: number,
  /** The most lines a name takes: under a column, one unless the page's columns are few enough to wrap (nameLines). */
  lines = 1,
) {
  const rows = new Map<T[K], T>();
  for (const row of data) if (!rows.has(row[xKey])) rows.set(row[xKey], row);
  return ({ x, y, payload }: TickProps) => {
    const value = payload?.value as T[K];
    const row = rows.get(value);
    const name = xFormatter(value);
    const detail = row && detailOf ? detailOf(row) : null;
    if (beside) {
      const room = labelWidth ?? 0;
      const nameParts = fitTwoLines(name, room);
      const detailParts = detail !== null ? fitTwoLines(detail, room) : [];
      // Where the name ends and the detail starts: the bar's middle when each takes as many lines as the other.
      const split = Number(y) + (detail === null ? 0 : ((nameParts.length - detailParts.length) * TICK_LINE) / 2);
      const nameStartY =
        detail !== null
          ? split - DETAIL_GAP - (nameParts.length - 1) * TICK_LINE - 2
          : split - ((nameParts.length - 1) * TICK_LINE) / 2;
      const detailStartY = split + DETAIL_GAP + 10;
      return (
        <g className="fill-muted-foreground">
          <text
            x={x}
            y={nameStartY}
            textAnchor="end"
            dominantBaseline={detail === null ? "central" : undefined}
            style={{ fontSize: "var(--text-xs)" }}
            aria-label={name}
            className="recharts-cartesian-axis-tick-value fill-muted-foreground"
          >
            {nameParts.map((line, index) => (
              <tspan key={`${index === 0 ? "top" : "bot"}-${line}`} x={x} dy={index === 0 ? 0 : TICK_LINE}>
                {line}
              </tspan>
            ))}
          </text>
          {detail !== null && (
            <text
              x={x}
              y={detailStartY}
              textAnchor="end"
              style={{ fontSize: "var(--text-xs)", fontVariantNumeric: "tabular-nums" }}
              aria-label={detail}
              className="fill-muted-foreground tabular-nums"
            >
              {detailParts.map((line, index) => (
                <tspan key={`${index === 0 ? "top" : "bot"}-${line}`} x={x} dy={index === 0 ? 0 : TICK_LINE}>
                  {line}
                </tspan>
              ))}
            </text>
          )}
        </g>
      );
    }
    return (
      // Recharts measures text with this class to size an axis set to width="auto".
      <text x={x} y={y} textAnchor="middle" className="recharts-cartesian-axis-tick-value fill-muted-foreground">
        {(lines > 1 && labelWidth ? wrap(name, labelWidth) : [name]).map((line, index) => (
          <tspan key={line} x={x} dy={index === 0 ? 12 : TICK_LINE}>
            {line}
          </tspan>
        ))}
        {detail !== null && (
          <tspan x={x} dy={15} className="tabular-nums">
            {detail}
          </tspan>
        )}
      </text>
    );
  };
}

function HorizontalAxis<T extends object, K extends keyof T>({
  data,
  xKey,
  xFormatter,
  xTickDetail,
  xTicks,
}: Pick<SeriesChartProps<T, K>, "data" | "xKey" | "xTickDetail" | "xTicks"> & {
  xFormatter: (value: T[K]) => string;
}) {
  const chartWidth = useChartWidth() ?? 320;
  const width = useMemo(
    () => horizontalAxisWidth(data, xKey, xFormatter, xTickDetail, chartWidth),
    [data, xKey, xFormatter, xTickDetail, chartWidth],
  );
  const tick = useMemo(
    () => fittedTick(data, xKey, xFormatter, xTickDetail, true, width - 16),
    [data, xKey, xFormatter, xTickDetail, width],
  );
  return (
    <YAxis
      dataKey={xKey as string}
      type="category"
      width={width}
      tickLine={false}
      axisLine={false}
      tickMargin={8}
      tickFormatter={xFormatter}
      interval={0}
      ticks={xTicks as (number | string)[] | undefined}
      tick={tick}
    />
  );
}

interface PlacedTooltipProps<T> extends Pick<
  ComponentProps<typeof ChartTooltipContent>,
  "labelFormatter" | "formatter"
> {
  data: readonly T[];
  xKey: keyof T;
  horizontal: boolean;
  /** The values a row's marks span along the primary value axis: its values, a stack's ends, and zero under bars. */
  extent: (row: T) => number[];
  /** The values a row's marks span along the right value axis, when one is drawn. */
  rightExtent?: ((row: T) => number[]) | undefined;
}

const TOOLTIP_GAP = 8;
const TOOLTIP_CURSOR = { fillOpacity: 0.4 } as const;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/**
 * Where a tooltip `size` px long sits along the value axis, in the plot's `start` to `end` px, clear of marks spanning
 * `from` to `to` px: on the side it tries `first` if it fits there, else the other, else at the roomier edge.
 */
function clearOf(from: number, to: number, size: number, start: number, end: number, first: "before" | "after") {
  const before = from - TOOLTIP_GAP - size;
  const after = to + TOOLTIP_GAP;
  const fits = { before: before >= start, after: after + size <= end };
  for (const side of first === "before" ? (["before", "after"] as const) : (["after", "before"] as const)) {
    if (fits[side]) return side === "before" ? before : after;
  }
  return from - start > end - to ? start : end - size;
}

/**
 * The tooltip, centred on the hovered category and clear of the marks it spans: above columns and lines, or below them
 * where there is no room above; right of sideways bars, or left of them. Beside the cursor, where Recharts puts it,
 * it covered the next category's marks, the ones a reader compares the hovered one with. With room on neither side
 * it keeps to the plot's roomier edge, over the marks it then must cover.
 */
function PlacedTooltip<T>({
  data,
  xKey,
  horizontal,
  extent,
  rightExtent,
  labelFormatter,
  formatter,
}: PlacedTooltipProps<T>) {
  const plot = usePlotArea();
  const at = useActiveTooltipCoordinate();
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  const rightYScale = useYAxisScale(RIGHT_AXIS);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    if (!box) return;
    const measure = () => {
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [box]);
  const [category, value] = horizontal ? [yScale, xScale] : [xScale, yScale];
  let x: number | undefined;
  let y: number | undefined;
  if (plot && at && category && value) {
    const step = (horizontal ? plot.height : plot.width) / data.length;
    /** The pixels, along the value axis, of the marks of every category whose band meets `from` to `to` across. */
    const marks = (from: number, to: number) =>
      data.flatMap((row) => {
        const middle = category(row[xKey], { position: "middle" });
        if (middle === undefined || middle + step / 2 <= from || middle - step / 2 >= to) return [];
        const primary = extent(row)
          .flatMap((end) => value(end) ?? [])
          .filter(Number.isFinite);
        const secondary =
          !horizontal && rightYScale && rightExtent
            ? rightExtent(row)
                .flatMap((end) => rightYScale(end) ?? [])
                .filter(Number.isFinite)
            : [];
        return [...primary, ...secondary];
      });
    if (horizontal) {
      y = clamp(at.y - size.height / 2, plot.y, plot.y + plot.height - size.height);
      const ends = marks(y, y + size.height);
      x =
        ends.length > 0
          ? clearOf(Math.min(...ends), Math.max(...ends), size.width, plot.x, plot.x + plot.width, "after")
          : clamp(at.x + TOOLTIP_GAP, plot.x, plot.x + plot.width - size.width);
    } else {
      x = clamp(at.x - size.width / 2, plot.x, plot.x + plot.width - size.width);
      const ends = marks(x, x + size.width);
      y =
        ends.length > 0
          ? clearOf(Math.min(...ends), Math.max(...ends), size.height, plot.y, plot.y + plot.height, "before")
          : clamp(at.y - TOOLTIP_GAP - size.height, plot.y, plot.y + plot.height - size.height);
    }
  }
  // Recharts stores the tooltip's settings and redraws its readers when they change, this one included: a new
  // position or content on each draw would never settle.
  const position = useMemo(() => (x === undefined || y === undefined ? undefined : { x, y }), [x, y]);
  const content = useCallback(
    ({ active, payload, label }: TooltipContentProps<TooltipValueType, string | number>) => (
      <div ref={setBox}>
        <ChartTooltipContent
          active={active}
          payload={payload}
          label={label}
          labelFormatter={labelFormatter}
          formatter={formatter}
        />
      </div>
    ),
    [labelFormatter, formatter],
  );
  return (
    <ChartTooltip
      // The core chart paints the band behind a hovered category in --muted; at full strength the pale
      // chart slots fell under 3:1 against it, so it shows at 40%.
      cursor={TOOLTIP_CURSOR}
      position={position}
      content={content}
    />
  );
}

/** Room left and right of a plot, in pixels: the value axis' width, and the gutter after the plot. */
interface Edges {
  left: number;
  right: number;
}

/** Each chart's own room, by syncId, then by chart. */
const edgeGroups = new Map<string, Map<string, Edges>>();
const edgeListeners = new Set<() => void>();
const onEdges = (listener: () => void) => {
  edgeListeners.add(listener);
  return () => edgeListeners.delete(listener);
};

/** The widest room any chart of the group needs on each side, as "left,right", which stays one value while it holds. */
function widestEdges(group: string | undefined): string {
  const charts = group === undefined ? [] : [...(edgeGroups.get(group)?.values() ?? [])];
  return `${Math.max(0, ...charts.map(({ left }) => left))},${Math.max(0, ...charts.map(({ right }) => right))}`;
}

/**
 * Charts given one syncId cover the same axis and sit one under another (side by side ones stack on a phone), so
 * each takes the widest room any of them needs left and right of its plot: their plots then share both edges, and a
 * date sits at the same x in each, whatever their tick labels' lengths or names at the line ends.
 */
function useSharedEdges(group: string | undefined, own: Edges): Edges {
  const id = useId();
  useLayoutEffect(() => {
    if (group === undefined) return;
    const charts = edgeGroups.get(group) ?? new Map<string, Edges>();
    edgeGroups.set(group, charts);
    charts.set(id, { left: own.left, right: own.right });
    for (const listener of edgeListeners) listener();
    return () => {
      charts.delete(id);
      if (charts.size === 0) edgeGroups.delete(group);
      for (const listener of edgeListeners) listener();
    };
  }, [group, id, own.left, own.right]);
  const [left = 0, right = 0] = useSyncExternalStore(
    onEdges,
    () => widestEdges(group),
    () => "0,0",
  )
    .split(",")
    .map(Number);
  return { left: Math.max(own.left, left), right: Math.max(own.right, right) };
}

const axisWidthOf = (
  ticks: readonly number[],
  tickText: (value: number, ticks: readonly number[]) => string,
  titled: boolean,
): number =>
  valueAxisWidth(
    ticks.map((value) => tickText(value, ticks)),
    titled,
  );

interface AxisWidthProps {
  yAxisId?: string | number | undefined;
  tickText: (value: number, ticks: readonly number[]) => string;
  titled: boolean;
  onWidth: (width: number) => void;
}

/**
 * Reports the width a value axis needs when Recharts picks its ticks, from their text in the page face: what Recharts'
 * "auto" measures from the drawn labels. Read from the text, it does not move when the axis is given a width, as a
 * measure of the drawn axis does while Recharts redraws it.
 */
function AxisWidth({ yAxisId, tickText, titled, onWidth }: AxisWidthProps) {
  const ticks = (useYAxisTicks(yAxisId) ?? []).map(({ value }) => Number(value));
  const width = ticks.length === 0 ? undefined : axisWidthOf(ticks, tickText, titled);
  useLayoutEffect(() => {
    if (width !== undefined) onWidth(width);
  }, [width, onWidth]);
  return null;
}

/**
 * The card, axes, grid, tooltip and legend the three chart cards share. Both
 * axes keep Recharts' default ids: marks find their axes by id, and a page
 * that gave its category axis its own id (dash#88) got a plot split in two
 * and every tooltip headed with the series name instead of the category.
 */
export function ChartFrame<T extends object, K extends keyof T>({
  chart: Chart,
  children,
  horizontal = false,
  stackOffset,
  onClick,
  tooltipRow,
  legend,
  hideLegend = false,
  title,
  description,
  action,
  data,
  xKey,
  series,
  xFormatter = String,
  xTooltipFormatter = xFormatter,
  valueFormatter,
  yTickFormatter,
  yDomain,
  yTicks,
  height: fixedHeight,
  xTickDetail,
  xLabel,
  yLabel,
  rightAxis,
  referenceLines: pageLines = NO_LINES,
  periods,
  annotations,
  legendPosition = "bottom",
  placeholder,
  footer,
  xDomain,
  xTicks,
  yScale = "linear",
  yScaleToggle = false,
  logBlocked,
  endLabels = false,
  forecastHatch = true,
  curve = "monotone",
  forecastFrom,
  today,
  stale,
  lines,
  drawn = false,
  syncId,
  barEndValues,
  benchmark,
}: ChartFrameProps<T, K>) {
  const { number } = useFormat();
  const clipId = useId();
  const [contentRef, contentWidth, contentMeasured] = useMeasuredElementWidth<HTMLDivElement>();
  const benchmarkLine = useMemo<ChartReferenceLine | undefined>(
    () => (benchmark ? { y: benchmark.value, label: benchmark.label, emphasis: "strong" } : undefined),
    [benchmark],
  );
  const referenceLines = benchmarkLine ? [...pageLines, benchmarkLine] : pageLines;
  // Sideways bars sit at a table's row pitch, so nine figures take nine rows rather than a screen: the chart is as
  // tall as its rows, and a row as tall as the lines of text beside it, a second line under each name (xTickDetail)
  // included. A detail once took 72px a row whatever it said, so a page had to drop its facts to get short rows.
  const compactRows = horizontal && Chart === BarChart;
  const barsPerRow = stackOffset === undefined ? series.length : 1;
  // The category axis fits its widest label up to 45% of the chart (240px max), matching HorizontalAxis.
  const nameRoom = compactRows ? horizontalAxisWidth(data, xKey, xFormatter, xTickDetail, contentWidth) - 16 : 0;
  let textLines = 1;
  if (compactRows) {
    for (const row of data) {
      const detailLines = xTickDetail ? sidewaysLines(xTickDetail(row), nameRoom) : 0;
      textLines = Math.max(textLines, sidewaysLines(xFormatter(row[xKey]), nameRoom) + detailLines);
    }
  }
  // One line fits the 28px a lone bar takes; each line more adds its 14px, with 8px between one row's text and the
  // next's, and the room that parts a name from its detail.
  const rowPitch = Math.max(
    barsPerRow > 1 ? barsPerRow * 20 + 8 : BAR_ROW,
    textLines > 1 ? textLines * TICK_LINE + 8 + (xTickDetail ? DETAIL_GAP : 0) : 0,
  );
  // One series with its figure at each bar's end is named by the card's title: a legend chip would repeat it.
  const legendRepeatsTitle =
    hideLegend ||
    (barEndValues && series.length === 1 && !series[0]?.negativeLabel && !series[0]?.figure && !lines?.length);
  // A sideways benchmark is named above its rule, clear of the first row's bar.
  const topMargin = horizontal && benchmark ? 20 : compactRows ? 4 : 12;
  const height =
    fixedHeight ??
    (compactRows
      ? data.length * rowPitch + topMargin + (yTickFormatter ? 30 : 0) + (legendRepeatsTitle ? 0 : 32)
      : fittedChartHeight(contentWidth));
  const [raisedKey, setRaisedKey] = useState<ChartSeriesItem<T>["key"]>();
  const isRight = (item: { yAxis?: "left" | "right" | undefined }) => !horizontal && item.yAxis === "right";
  const leftSeries = series.filter((item) => !isRight(item));
  const rightSeries = series.filter(isRight);
  const leftLines = (lines ?? []).filter((item) => !isRight(item));
  const rightLines = (lines ?? []).filter(isRight);
  const hasLeftAxis = horizontal || leftSeries.length > 0 || leftLines.length > 0;
  const hasRightAxis = rightSeries.length > 0 || rightLines.length > 0;
  const leftRefLines = referenceLines.filter((line) => !isRight(line));
  const rightRefLines = referenceLines.filter(isRight);
  const showTopLegend = legendPosition === "top" && !legend;
  const marks = [...series, ...(lines ?? [])];
  // Names stand at the line ends unless something claims that room or needs the legend: a right axis occupies the right
  // gutter, legendPosition="top" opts into the strip, and a series' figure is written in the legend.
  const namesAtEnds = endLabels && !hasRightAxis && !showTopLegend && !marks.some(({ figure }) => figure);
  const names = namesAtEnds ? series.map(({ label }) => label) : [];
  const labelRoom = namesAtEnds ? endLabelRoom(names) : 0;
  const xCategoryLabels = useMemo(
    () => (xDomain && !xTicks ? [] : data.map((row) => xFormatter(row[xKey]))),
    [data, xKey, xFormatter, xDomain, xTicks],
  );
  // The names are measured as drawn, and again when a font load changes their room: the fallback's widths are not
  // Geist's.
  useRenderWhenFontsLoad(() =>
    [
      namesAtEnds ? endLabelRoom(names) : 0,
      // The categories, where their widths decide how the axis names them or how wide the chart is.
      ...xCategoryLabels.map((label) => Math.round(textWidth(label))),
    ].join(),
  );
  // The plot's height under the card's top margin and the x axis: the names must fit it 14px apart.
  const plotHeight = height - 12 - (xTickDetail ? 40 : 30) - (xLabel ? 18 : 0);
  const ends =
    namesAtEnds && linesEndAtEdge(data, xKey, series, xDomain) && endLabelsFit(names, contentWidth, plotHeight);
  const quiet = series.some(({ color }) => color === QUIET);
  // Only lines can be raised: a copy of a stacked band's series would trace its own values, not the band's edge.
  const raised = endLabels && !ends ? series.find(({ key, color }) => key === raisedKey && color === QUIET) : undefined;
  const formatValue = valueFormatter ?? number;
  const rightFormatValue = rightAxis?.valueFormatter ?? number;
  // The room the widest figure beside a bar needs past the plot's right end, where the longest bar may reach.
  let endValueRoom = 0;
  if (barEndValues) {
    for (const row of data) {
      for (const { key } of series) {
        const value = row[key as keyof T];
        if (typeof value !== "number" || !Number.isFinite(value)) continue;
        endValueRoom = Math.max(endValueRoom, Math.ceil(textWidth(barEndValues(value))) + END_VALUE_GAP + 2);
      }
    }
  }
  const leftMarks = horizontal ? marks : [...leftSeries, ...leftLines];
  const config: ChartConfig = useMemo(() => {
    // ChartFrame styles every mark, legend chip, and tooltip row with explicit tokens rather than ChartStyle's
    // `--color-<key>` CSS variables; omitting `color` here prevents shadcn's <ChartStyle> from injecting a <style>
    // tag inside <body> per chart (which invalidates Blink's document stylesheet cache during mount).
    const entries: ChartConfig = Object.fromEntries([
      ...series.flatMap(({ key, label, negativeColor, negativeLabel }) => [
        [key, { label }],
        ...(negativeColor && negativeLabel ? [[`${key}__negative`, { label: negativeLabel }]] : []),
      ]),
      ...(lines ?? []).map(({ key, label, color }) => [key, { label, icon: lineIcon(color) }]),
    ]);
    for (const { key, label, figure } of [...series, ...(lines ?? [])]) {
      if (!figure) continue;
      entries[`${key}__figure`] = {
        ...entries[key],
        label: (
          <>
            {label}
            <LegendFigure>{figure}</LegendFigure>
          </>
        ),
      };
    }
    return entries;
  }, [series, lines]);
  const crossesZero = data.some((row) => leftMarks.some(({ key }) => Number(row[key as keyof T]) < 0));
  // A page's fixed range must fit the log axis too, so its ends count as values.
  const values = [...data.flatMap((row) => leftMarks.map(({ key }) => row[key as keyof T])), ...(yDomain ?? [])].filter(
    (value): value is number => typeof value === "number" && Number.isFinite(value),
  );
  const valueAxis = useAxisScale({
    initial: yScale,
    toggle: yScaleToggle,
    label: yLabel ? `${yLabel} scale` : "Value axis scale",
    logBlocked: logBlocked ?? (fitsLog(values) ? undefined : LOG_BLOCKED),
  });
  const log = valueAxis.scale === "log" ? logValueAxis(values, leftRefLines, yDomain) : undefined;
  // Unless the page fixes the range, a linear value axis ends on the round ticks that just cover what is drawn: the
  // values, the page's levels and ticks, and zero under bars. A 46,800 peak ends at 50,000, where Recharts' own nice
  // ticks kept a count of five and ran on to 80,000. A page's own ticks are the ones drawn.
  const linear =
    log || yDomain !== undefined
      ? undefined
      : linearValueAxis(data, horizontal ? series : leftSeries, {
          stackOffset,
          referenceLines: horizontal ? referenceLines : leftRefLines,
          yTicks,
          bars: Chart === BarChart && (horizontal || leftSeries.length > 0),
          lines: horizontal ? lines : leftLines,
        });
  const rightLinear =
    !hasRightAxis || rightAxis?.domain !== undefined
      ? undefined
      : linearValueAxis(data, rightSeries, {
          stackOffset: rightSeries.length > 0 ? stackOffset : undefined,
          referenceLines: rightRefLines,
          yTicks: rightAxis?.ticks,
          bars: Chart === BarChart && rightSeries.length > 0,
          lines: rightLines,
        });
  // What the plot leaves beside it for the value axes, before they are drawn.
  const axisRoom = hasRightAxis ? 96 : 64;
  // Every named tick is drawn, so a chart too narrow for them scrolls sideways. A few columns never do: their names
  // wrap instead, as a phone's reader has nothing to say that a bar lies past the edge.
  let minWidth: number | undefined;
  let nameLines = 1;
  const slot = contentWidth > 0 ? (contentWidth - axisRoom) / Math.max(1, data.length) : 0;
  if (!horizontal && (xTicks || xTickDetail)) {
    const labels = (xTicks ?? data.map((row) => row[xKey])).map((value) => xFormatter(value));
    const details = xTickDetail ? data.map((row) => xTickDetail(row)) : [];
    const needed = Math.ceil((Math.max(widest(labels), widest(details)) + 12) * labels.length + axisRoom);
    if (needed > contentWidth && !xTicks && data.length <= FEW_COLUMNS && widest(details) <= slot) {
      const wrapped = labels.map((label) => wrap(label, slot - 4));
      const most = Math.max(...wrapped.map((each) => each.length));
      if (most <= 3 && widest(wrapped.flat()) <= slot) nameLines = most;
    }
    if (nameLines === 1) minWidth = needed;
  }
  // A page that names no ticks gets every one that fits, or else every second, third or so, at one even step back
  // from the latest: Recharts drops whichever would collide, which left Nov, Jan, Feb, Apr, Jun, Jul.
  const tickStep =
    horizontal || xTicks || xTickDetail || xDomain || slot <= 0
      ? 0
      : Math.max(1, Math.ceil((widest(xCategoryLabels) + 12) / slot));
  // One array until the data or the step changes: Recharts takes a new one for new ticks and lays the chart out again.
  const evenTicks = useMemo(
    () =>
      tickStep > 0
        ? everyNth(
            data.map((row) => row[xKey]),
            tickStep,
          )
        : undefined,
    [data, xKey, tickStep],
  );
  const drawnTicks = xTicks ?? evenTicks;
  // An axis title under a second line of ticks takes 6px more, or its letters touch that line's.
  const xAxisHeight = (xTickDetail ? 40 : 30) + (nameLines - 1) * TICK_LINE + (xLabel ? (xTickDetail ? 24 : 18) : 0);
  const plotStyle: CSSProperties = {
    height,
    minWidth,
    // A series' actual and forecast copies clip to either side of forecastFrom (lib/chart-marks, siyahi.css).
    ...(forecastFrom !== undefined
      ? { "--chart-actual": `url(#${clipId}-actual)`, "--chart-forecast": `url(#${clipId}-forecast)` }
      : {}),
  };
  // Sideways, the value axis runs along the bottom. Recharts drops a tick whose text would run into the next, measuring
  // what its tickFormatter writes, so it is given each tick's written label; a page's fixed range without ticks leaves
  // them to Recharts, and a label is then measured in its own unit.
  const sideTicks = (yTicks as number[] | undefined) ?? linear?.ticks ?? [];
  const sideTickText = horizontal && yTickFormatter ? valueTickText(yTickFormatter) : undefined;
  const sideTickLabel = sideTickText && ((value: number) => sideTickText(value, sideTicks));
  const endRight =
    !horizontal && xTicks
      ? endRoom(xFormatter, xTicks)
      : sideTickLabel
        ? endRoom(sideTickLabel, sideTicks)
        : evenTicks
          ? // The last label centres under its column, or under the plot's edge where a line ends on it.
            Math.max(8, endRoom(xFormatter, evenTicks) - (Chart === BarChart ? slot / 2 : 0))
          : 8;
  const [axisWidth, setAxisWidth] = useState(0);
  const [rightAxisWidth, setRightAxisWidth] = useState(0);
  const yTickText = yTickFormatter
    ? valueTickText(yTickFormatter, log !== undefined)
    : (value: number) => formatValue(value);
  const rightTickText = rightAxis?.tickFormatter
    ? valueTickText(rightAxis.tickFormatter, false)
    : (value: number) => rightFormatValue(value);
  const synced = syncId !== undefined && !horizontal;
  // A value axis is as wide as its labels, from the first draw where its ticks are known; one whose ticks Recharts
  // picks reports them (AxisWidth).
  const leftTicks = log?.ticks ?? (yTicks as readonly number[] | undefined) ?? linear?.ticks;
  const rightTicks = (rightAxis?.ticks as readonly number[] | undefined) ?? rightLinear?.ticks;
  const leftWidth = leftTicks ? axisWidthOf(leftTicks, yTickText, yLabel !== undefined) : axisWidth;
  const rightWidth = rightTicks
    ? axisWidthOf(rightTicks, rightTickText, rightAxis?.label !== undefined)
    : rightAxisWidth;
  const rightRoom = hasRightAxis ? rightWidth : 0;
  // When a right YAxis is drawn, Recharts places it to the right of the plot; include its width in the shared right
  // edge so a synced single-axis chart below aligns its plot edge with the dual-axis chart above.
  const ownRight = hasRightAxis ? rightRoom + 8 : ends ? Math.max(labelRoom, endRight) : endRight;
  const edges = useSharedEdges(synced ? syncId : undefined, {
    left: hasLeftAxis ? leftWidth : 0,
    right: ownRight,
  });
  // The values a row's marks span along each value axis: its values, a stack's ends, and zero under bars.
  const extent = (row: T) => [
    ...axisValues([row], horizontal ? series : leftSeries, stackOffset),
    ...axisValues([row], horizontal ? (lines ?? []) : leftLines),
    ...(Chart === BarChart && (horizontal || leftSeries.length > 0) ? [0] : []),
  ];
  const rightExtent = hasRightAxis
    ? (row: T) => [
        ...axisValues([row], rightSeries, rightSeries.length > 0 ? stackOffset : undefined),
        ...axisValues([row], rightLines),
        ...(Chart === BarChart && rightSeries.length > 0 ? [0] : []),
      ]
    : undefined;
  const leftIsFilled = Chart === BarChart || (Chart === AreaChart && stackOffset !== undefined);
  const rightIsFilled = Chart === BarChart && rightSeries.length > 0;
  const leftLineSeries = leftIsFilled ? leftLines : [...leftSeries, ...leftLines];
  const rightLineSeries = rightIsFilled ? rightLines : [...rightSeries, ...rightLines];
  const rowLineValues = (items: ChartSeries<T>) => (row: T) =>
    items.map(({ key }) => {
      const value = row[key as keyof T];
      return typeof value === "number" ? value : Number.NaN;
    });
  const filledExtent =
    leftIsFilled && leftSeries.length > 0 ? (row: T) => [...axisValues([row], leftSeries, stackOffset), 0] : undefined;
  const rightFilledExtent = rightIsFilled ? (row: T) => [...axisValues([row], rightSeries, stackOffset), 0] : undefined;
  const lineValues = leftLineSeries.length > 0 ? rowLineValues(leftLineSeries) : undefined;
  const rightLineValues = hasRightAxis && rightLineSeries.length > 0 ? rowLineValues(rightLineSeries) : undefined;
  // An event's note is placed by the chart (EventNotes) unless the page fixes where it goes; sideways, Recharts
  // places it.
  const notePlacedByChart = (line: ChartReferenceLine) =>
    !horizontal && line.x !== undefined && line.label !== undefined && line.labelPosition === undefined;
  const xAxisTick = useMemo(
    () =>
      xTickDetail || xTicks ? fittedTick(data, xKey, xFormatter, xTickDetail, false, slot - 4, nameLines) : PLAIN_TICK,
    [data, xKey, xFormatter, xTickDetail, xTicks, slot, nameLines],
  );
  const tooltipLabelFormatter = useCallback(
    (_: unknown, payload: readonly { payload?: unknown }[]) => {
      const row = payload[0]?.payload as T | undefined;
      return row ? xTooltipFormatter(row[xKey]) : null;
    },
    [xTooltipFormatter, xKey],
  );
  const tooltipFormatter = useMemo(
    () => tooltipRow ?? seriesRow(series, formatValue, lines, rightFormatValue),
    [tooltipRow, series, formatValue, lines, rightFormatValue],
  );
  const chartMarginRight = hasRightAxis ? Math.max(8, edges.right - rightRoom) : edges.right;
  const chartMargin = useMemo(
    () => ({ top: topMargin, left: 0, right: chartMarginRight }),
    [topMargin, chartMarginRight],
  );
  const verticalGridGenerator = !horizontal
    ? NO_GRID_LINES
    : sideTicks.length > 0
      ? ({
          xAxis,
          offset,
        }: {
          xAxis?: { scale?: { map(input: unknown): number | undefined } | undefined } | undefined;
          offset: { left: number; width: number };
        }) =>
          gridCoordinates(sideTicks, xAxis?.scale, offset.left, offset.left + offset.width, barEndValues !== undefined)
      : undefined;
  const horizontalGridGenerator = horizontal
    ? NO_GRID_LINES
    : leftTicks && leftTicks.length > 0
      ? ({
          yAxis,
          offset,
        }: {
          yAxis?: { scale?: { map(input: unknown): number | undefined } | undefined } | undefined;
          offset: { top: number; height: number };
        }) =>
          gridCoordinates(leftTicks, yAxis?.scale, offset.top, offset.top + offset.height, barEndValues !== undefined)
      : undefined;
  const initialDimension = useMemo(() => ({ width: Math.max(contentWidth, 320), height }), [contentWidth, height]);
  const [crowdedKey, setCrowdedKey] = useState("");
  const [crowdedAnnotationKey, setCrowdedAnnotationKey] = useState("");
  const crowded = crowdedKey ? crowdedKey.split(",").flatMap((index) => referenceLines[Number(index)] ?? []) : [];
  const crowdedAnnotations = crowdedAnnotationKey
    ? crowdedAnnotationKey.split(",").flatMap((index) => annotations?.[Number(index)] ?? [])
    : [];
  return (
    <Card data-stale={stale ? "" : undefined}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{keepAmounts(description)}</CardDescription>}
        {stale && <StaleNote since={stale} />}
        {(action || valueAxis.control) && (
          <CardAction className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {action}
            {valueAxis.control}
          </CardAction>
        )}
      </CardHeader>
      <CardContent
        ref={contentRef}
        className="@container/chart overflow-x-auto"
        role={minWidth ? "region" : undefined}
        aria-label={minWidth ? "Chart, scroll horizontally for all labelled values" : undefined}
        tabIndex={minWidth ? 0 : undefined}
      >
        {placeholder ? (
          <div data-slot="chart-placeholder" className="flex items-center justify-center" style={plotStyle}>
            {placeholder}
          </div>
        ) : (
          <>
            {showTopLegend && (
              <TopLegend
                series={series}
                lines={lines}
                raisable={endLabels}
                raised={raised?.key}
                onRaise={setRaisedKey}
              />
            )}
            {!contentMeasured ? (
              <div data-slot="chart-measuring" className="w-full" style={plotStyle} />
            ) : (
              <ChartContainer
                config={config}
                initialDimension={initialDimension}
                className={cn("aspect-auto w-full", onClick && "cursor-pointer")}
                style={plotStyle}
                data-drawn={drawn ? "" : undefined}
              >
                <Chart
                  data={data}
                  layout={horizontal ? "vertical" : "horizontal"}
                  stackOffset={stackOffset}
                  onClick={onClick}
                  // By value, not Recharts' default index: linked charts may cover different stretches of the same axis.
                  syncId={syncId}
                  syncMethod="value"
                  // Selection reads the hovered category in this event; defer no pointer updates.
                  throttledEvents={onClick ? [] : undefined}
                  // Bottom-axis ticks need room at the right end; sideways labels already have the left axis.
                  // A sideways chart's value axis ends in a centred tick label, which needs half its width past the plot.
                  // Room above the plot for half the top tick label, so that label centres on its gridline.
                  // With names at the line ends, the plot stops short of the card's edge and the names sit in that gutter.
                  // Charts linked by a syncId take the widest room any of them needs on each side (useSharedEdges).
                  margin={chartMargin}
                >
                  {!horizontal && hasLeftAxis && !leftTicks && (
                    <AxisWidth tickText={yTickText} titled={yLabel !== undefined} onWidth={setAxisWidth} />
                  )}
                  {hasRightAxis && !rightTicks && (
                    <AxisWidth
                      yAxisId={RIGHT_AXIS}
                      tickText={rightTickText}
                      titled={rightAxis?.label !== undefined}
                      onWidth={setRightAxisWidth}
                    />
                  )}
                  {/* Gridlines read against an axis' numbers: bars with their figures at their ends need neither. */}
                  {(!barEndValues || yTickFormatter) && (
                    // Past its last tick the plot keeps room for the figures, where a gridline would mark no value.
                    <CartesianGrid
                      vertical={horizontal}
                      horizontal={!horizontal}
                      verticalCoordinatesGenerator={verticalGridGenerator}
                      horizontalCoordinatesGenerator={horizontalGridGenerator}
                      syncWithTicks={barEndValues !== undefined}
                    />
                  )}
                  {horizontal ? (
                    <>
                      {/* The value axis shows along the bottom once a page gives it a tick format to read by. */}
                      <XAxis
                        type="number"
                        niceTicks={linear ? undefined : "snap125"}
                        hide={!yTickFormatter}
                        padding={{ right: endValueRoom }}
                        domain={linear?.domain ?? yDomain}
                        ticks={(yTicks as number[] | undefined) ?? linear?.ticks}
                        tickLine={false}
                        axisLine={false}
                        tickMargin={8}
                        tickFormatter={sideTickLabel}
                        tick={sideTickText ? <ValueTick axis="x" text={sideTickText} {...TICK} /> : PLAIN_TICK}
                      />
                      <HorizontalAxis
                        data={data}
                        xKey={xKey}
                        xFormatter={xFormatter}
                        xTickDetail={xTickDetail}
                        xTicks={xTicks}
                      />
                    </>
                  ) : (
                    <>
                      <XAxis
                        dataKey={xKey as string}
                        type={xDomain ? "number" : "category"}
                        domain={xDomain}
                        ticks={drawnTicks as (number | string)[] | undefined}
                        height={xAxisHeight}
                        label={xLabel ? { value: xLabel, position: "insideBottom", className: AXIS_TITLE } : undefined}
                        tickLine={false}
                        axisLine={false}
                        tickMargin={8}
                        tickFormatter={(value: T[K]) => xFormatter(value)}
                        tick={xAxisTick}
                        // Recharts' default drops a tick it thinks would collide or overflow; these are the page's own,
                        // each with a second line, or chosen to fit.
                        interval={xTickDetail || drawnTicks ? 0 : undefined}
                      />
                      {/* Value ticks step by 1, 2, 2.5 or 5 × 10ⁿ: ₹0.5L, ₹1L, ₹1.5L, never ₹0.95L. */}
                      <YAxis
                        hide={!hasLeftAxis}
                        scale={valueAxis.scale}
                        niceTicks={log || linear ? undefined : "snap125"}
                        tickLine={false}
                        axisLine={false}
                        // As wide as its labels, or as the widest axis of a linked group (useSharedEdges).
                        // "auto" only until that is known: Recharts starts each redraw of an auto axis from 60px, so a
                        // plot swung between two widths, and a note that fitted one and not the other redrew the chart
                        // without end.
                        width={edges.left > 0 ? edges.left : "auto"}
                        domain={log?.domain ?? linear?.domain ?? yDomain}
                        ticks={log?.ticks ?? (yTicks as number[] | undefined) ?? linear?.ticks}
                        interval={leftTicks ? 0 : undefined}
                        label={
                          yLabel
                            ? {
                                value: yLabel,
                                angle: -90,
                                position: "insideLeft",
                                style: { textAnchor: "middle" },
                                className: AXIS_TITLE,
                              }
                            : undefined
                        }
                        // Recharts calls a tick formatter with (value, index); a page's formatter may
                        // read a second parameter of its own, such as pct's decimals, so it gets the value alone.
                        // A page's formatter gets the axis' scale only when it asks for one: valueFormatter may read a second
                        // parameter of its own, such as pct's decimals.
                        tick={yTickFormatter ? <ValueTick axis="y" text={yTickText} {...TICK} /> : PLAIN_TICK}
                        tickFormatter={yTickFormatter ? undefined : (value: number) => formatValue(value)}
                      />
                      {hasRightAxis && (
                        <YAxis
                          yAxisId={RIGHT_AXIS}
                          orientation="right"
                          niceTicks={rightLinear ? undefined : "snap125"}
                          tickLine={false}
                          axisLine={false}
                          width={rightWidth > 0 ? rightWidth : "auto"}
                          domain={rightLinear?.domain ?? rightAxis?.domain}
                          ticks={(rightAxis?.ticks as number[] | undefined) ?? rightLinear?.ticks}
                          interval={rightTicks ? 0 : undefined}
                          label={
                            rightAxis?.label
                              ? {
                                  value: rightAxis.label,
                                  angle: 90,
                                  position: "insideRight",
                                  style: { textAnchor: "middle" },
                                  className: AXIS_TITLE,
                                }
                              : undefined
                          }
                          tick={
                            rightAxis?.tickFormatter ? (
                              <ValueTick axis="y" yAxisId={RIGHT_AXIS} text={rightTickText} {...TICK} />
                            ) : (
                              PLAIN_TICK
                            )
                          }
                          tickFormatter={
                            rightAxis?.tickFormatter ? undefined : (value: number) => rightFormatValue(value)
                          }
                        />
                      )}
                    </>
                  )}
                  {(crossesZero || barEndValues) &&
                    (horizontal ? (
                      <ReferenceLine x={0} stroke="var(--border)" />
                    ) : (
                      <ReferenceLine y={0} stroke="var(--border)" />
                    ))}
                  {referenceLines.map((line) => {
                    const {
                      label,
                      emphasis = "muted",
                      labelPosition = "insideTopLeft",
                      yAxis,
                      edge = "middle",
                      ...at
                    } = line;
                    return (
                      <ReferenceLine
                        key={`${at.x ?? ""}:${at.y ?? ""}:${yAxis ?? ""}:${label ?? ""}`}
                        // Sideways, a value level runs down the plot and a category mark across it.
                        {...(horizontal ? { x: at.y, y: at.x } : at)}
                        yAxisId={!horizontal && yAxis === "right" ? RIGHT_AXIS : undefined}
                        position={edge}
                        stroke={emphasis === "strong" ? "var(--foreground)" : "var(--muted-foreground)"}
                        shape={haloLine}
                        strokeDasharray={at.y === undefined ? undefined : "4 4"}
                        label={
                          label === undefined || notePlacedByChart(line)
                            ? undefined
                            : {
                                value: label,
                                // A benchmark's name sits above its rule sideways, and at the right end over columns.
                                position:
                                  line !== benchmarkLine ? labelPosition : horizontal ? "top" : "insideTopRight",
                                // A halo in the card's colour keeps the label readable over a bar or an area it crosses.
                                className: cn(
                                  "stroke-card text-xs",
                                  line === benchmarkLine ? "fill-foreground" : "fill-muted-foreground",
                                ),
                                style: { paintOrder: "stroke", strokeWidth: 3, strokeLinejoin: "round" },
                              }
                        }
                      />
                    );
                  })}
                  <PlacedTooltip
                    data={data}
                    xKey={xKey}
                    horizontal={horizontal}
                    extent={extent}
                    rightExtent={rightExtent}
                    // The heading comes from the hovered row, not Recharts' label,
                    // which is the series name whenever the category is not a string.
                    labelFormatter={tooltipLabelFormatter}
                    formatter={tooltipFormatter}
                  />
                  {!horizontal && periods && periods.length > 0 && (
                    <ShadedPeriods data={data} xKey={xKey} periods={periods} />
                  )}
                  {(forecastFrom !== undefined || today !== undefined) && (
                    <TimeMarks
                      data={data}
                      xKey={xKey}
                      forecastFrom={forecastFrom}
                      today={today}
                      clipId={clipId}
                      hatch={forecastHatch}
                    />
                  )}
                  {children}
                  {!horizontal && periods && periods.length > 0 && (
                    <ShadedPeriodLabels data={data} xKey={xKey} periods={periods} />
                  )}
                  {!horizontal && annotations && annotations.length > 0 && (
                    <PointAnnotations
                      data={data}
                      xKey={xKey}
                      extent={extent}
                      rightExtent={rightExtent}
                      filledExtent={filledExtent}
                      rightFilledExtent={rightFilledExtent}
                      lineValues={lineValues}
                      rightLineValues={rightLineValues}
                      periods={periods}
                      annotations={annotations}
                      onCrowded={setCrowdedAnnotationKey}
                    />
                  )}
                  {referenceLines.some(notePlacedByChart) && (
                    <EventNotes
                      data={data}
                      xKey={xKey}
                      extent={extent}
                      rightExtent={rightExtent}
                      referenceLines={referenceLines}
                      onCrowded={setCrowdedKey}
                    />
                  )}
                  {raised &&
                    // The raised grey line, over every other, solid up to a forecast and dashed after it like the rest.
                    (forecastFrom === undefined ? ["solid"] : ["chart-actual", "chart-forecast"]).map((part) => (
                      <Line
                        key={`raised-${part}`}
                        dataKey={raised.key}
                        yAxisId={raised.yAxis === "right" ? RIGHT_AXIS : undefined}
                        type={curve}
                        stroke="var(--foreground)"
                        strokeWidth={2}
                        strokeDasharray={part === "chart-forecast" ? "5 4" : undefined}
                        className={part === "solid" ? "chart-raised" : `chart-raised ${part}`}
                        dot={false}
                        activeDot={false}
                        tooltipType="none"
                        legendType="none"
                        isAnimationActive={false}
                      />
                    ))}
                  {ends ? (
                    <EndLabels data={data} xKey={xKey} series={series} />
                  ) : showTopLegend || legendRepeatsTitle ? null : (
                    <ChartLegend
                      content={
                        quiet ? (
                          <QuietLegend
                            series={marks}
                            raisable={endLabels}
                            raised={raised?.key}
                            onRaise={setRaisedKey}
                          />
                        ) : (
                          (legend ?? <SeriesLegend series={series} lines={lines} />)
                        )
                      }
                      itemSorter={null}
                    />
                  )}
                </Chart>
              </ChartContainer>
            )}
          </>
        )}
        {!placeholder && (crowded.length > 0 || crowdedAnnotations.length > 0) && (
          // Notes and callouts with no room on the plot are written out here with their dates, so a reader
          // needs no hover for them, as on TimeSeriesChart.
          <ul data-slot="chart-notes" className="mt-2 flex flex-wrap gap-x-4 font-mono text-xs text-muted-foreground">
            {crowded.map(({ x, label, emphasis }) => (
              <li key={`ref-${String(x)}-${label}`} className="flex items-center gap-1.5">
                <span
                  className="h-3 w-px shrink-0"
                  style={{ backgroundColor: emphasis === "strong" ? "var(--foreground)" : "var(--muted-foreground)" }}
                />
                <span>{xTooltipFormatter(x as T[K])}</span>
                <span className="text-foreground">{label}</span>
              </li>
            ))}
            {crowdedAnnotations.map(({ x, label, color }) => (
              <li key={`ann-${String(x)}-${label}`} className="flex items-center gap-1.5">
                <span
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: color ?? "var(--foreground)" }}
                />
                <span>{xTooltipFormatter(x)}</span>
                <span className="text-foreground">{label}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {/* shadcn's chart blocks lay their footer out this way. */}
      {footer && <CardFooter className="flex-col items-start gap-2 text-sm">{footer}</CardFooter>}
    </Card>
  );
}
