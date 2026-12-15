import { useLayoutEffect } from "react";
import { DefaultZIndexes, ZIndexLayer, usePlotArea, useXAxisScale, useYAxisScale, type PlotArea } from "recharts";
import { textWidth } from "@siyahi/ui/lib/fit-text";
import type { ChartAnnotation, ChartPeriod, ChartReferenceLine, ChartSeries } from "@siyahi/ui/lib/chart-series";

/** The colour a series takes when it is one of many drawn quietly behind the few a page names in colour. */
export const QUIET = "var(--muted-foreground)";

/** Quiet series first, so the named ones draw over them; otherwise the page's order. */
export function drawOrder<T>(series: ChartSeries<T>): ChartSeries<T> {
  return [...series.filter(({ color }) => color === QUIET), ...series.filter(({ color }) => color !== QUIET)];
}

// A name starts 24px right of the plot, past its leader and colour square, in the page's 11px sans.
const NAME_START = 24;
// Without a canvas to measure on (a test's DOM), a wide guess per character.
const NAME_WIDTH_GUESS = 7.5;
// Names whose lines end close together are spread to this many pixels apart.
const NAME_GAP = 14;

let measure: CanvasRenderingContext2D | null | undefined;

/** A name's width as the browser draws it, measured on a canvas; a wide guess where there is none. */
function nameWidth(name: string): number {
  if (measure === undefined) {
    measure = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  }
  if (!measure) return name.length * NAME_WIDTH_GUESS;
  // The page's own stack, so a name is measured in the face it is drawn in: San Francisco on an Apple device.
  measure.font = `500 11px ${getComputedStyle(document.body).fontFamily}`;
  return measure.measureText(name).width;
}

/** Room the names need right of the plot: the widest name as drawn, after its leader and colour square. */
export function endLabelRoom(names: readonly string[]): number {
  return Math.ceil(NAME_START + Math.max(0, ...names.map(nameWidth)) + 8);
}

/**
 * Whether every line ends on the plot's right edge: each series has a value in the last row, there is more than one
 * row, and a numeric x axis runs no further than the data. A line that stops short would need a long leader across
 * the others to reach its name, so the chart keeps its legend then.
 */
export function linesEndAtEdge<T extends object, K extends keyof T>(
  data: readonly T[],
  xKey: K,
  series: ChartSeries<T>,
  xDomain?: readonly [number, number],
): boolean {
  const last = data.at(-1);
  if (!last || data.length < 2) return false;
  if (xDomain && Number(last[xKey]) < xDomain[1]) return false;
  return series.every(({ key }) => Number.isFinite(last[key as keyof T]));
}

// Below this width (a phone) the names would take too much of the plot, so a legend goes under it instead.
const END_LABELS_MIN_WIDTH = 400;

/**
 * Whether the names fit at the line ends: a card at least 400px wide, names taking at most 30% of it, and a plot
 * tall enough to hold them all 14px apart. Otherwise the chart keeps its legend below.
 */
export function endLabelsFit(names: readonly string[], width: number, plotHeight: number): boolean {
  return (
    width >= END_LABELS_MIN_WIDTH &&
    endLabelRoom(names) <= width * 0.3 &&
    (names.length - 1) * NAME_GAP + 12 <= plotHeight
  );
}

/** A series' line end, in pixels, and the name it carries there. */
export interface LineEnd {
  /** The series' key: names can repeat, keys cannot. */
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  /** A quiet (grey) series: its name is muted, with no colour square; its place says which line it is. */
  quiet: boolean;
}

/** A name placed in the gutter right of the plot. */
export interface PlacedEnd extends LineEnd {
  /** The level it sits at, after names that would collide are spread apart. */
  at: number;
  /** The plot's right edge, where every name starts, whichever point its line ends on. */
  gutter: number;
  /** A leader joins the name to its line's end: moved off the end's level, or the line ends short of the edge. */
  leader: boolean;
}

/**
 * Where each name goes: every line's name at its end's level, spread to 14px apart, top to bottom, pushed back up
 * from the plot's foot and never above its top. A point that maps to no number (a scale being replaced) is left out.
 */
export function placeEnds(lines: readonly LineEnd[], plot: PlotArea): PlacedEnd[] {
  const gutter = plot.x + plot.width;
  const ends: PlacedEnd[] = [];
  for (const end of lines) {
    if (Number.isFinite(end.x) && Number.isFinite(end.y)) ends.push({ ...end, at: end.y, gutter, leader: false });
  }
  ends.sort((a, b) => a.y - b.y);
  let previous = -Infinity;
  for (const end of ends) {
    end.at = Math.max(end.y, previous + NAME_GAP);
    previous = end.at;
  }
  let limit = plot.y + plot.height;
  for (const end of ends.toReversed()) {
    end.at = Math.min(end.at, limit);
    limit = end.at - NAME_GAP;
  }
  for (const end of ends) {
    // A short plot cannot hold every name 14px apart (the frame shows a legend then); none goes above it.
    end.at = Math.max(end.at, plot.y + 4);
    end.leader = Math.abs(end.at - end.y) > 3 || end.x < gutter - 1;
  }
  return ends;
}

interface EndLabelsProps<T extends object, K extends keyof T> {
  data: readonly T[];
  xKey: K;
  series: ChartSeries<T>;
}

/**
 * Each series' name in the gutter right of the plot, in the text colour beside a square of the line's colour, in
 * place of a legend the reader has to match colours against. A leader joins each name to its line's end where the
 * name was moved off the end's level or the line ends short of the plot's edge. A quiet (grey) series' name is
 * muted, with no square: its place beside its line's end says which line it is.
 */
export function EndLabels<T extends object, K extends keyof T>({ data, xKey, series }: EndLabelsProps<T, K>) {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  const plot = usePlotArea();
  if (!xScale || !yScale || !plot) return null;
  const lines: LineEnd[] = [];
  for (const { key, label, color } of series) {
    const row = data.findLast((candidate) => Number.isFinite(candidate[key as keyof T]));
    const x = row && xScale(row[xKey]);
    const y = row && yScale(row[key as keyof T]);
    if (x !== undefined && y !== undefined)
      lines.push({ id: String(key), name: label, color, x, y, quiet: color === QUIET });
  }
  return (
    <g data-slot="end-labels">
      {placeEnds(lines, plot).map(({ gutter, ...end }) => (
        <g key={end.id}>
          {end.leader && (
            <polyline
              points={`${end.x + 4},${end.y} ${Math.max(end.x + 4, gutter) + 6},${end.at}`}
              fill="none"
              stroke={end.color}
              strokeOpacity={0.55}
            />
          )}
          {!end.quiet && <rect x={gutter + 13} y={end.at - 3.5} width={7} height={7} fill={end.color} />}
          <text
            x={gutter + (end.quiet ? 13 : NAME_START)}
            y={end.at + 4}
            className={end.quiet ? "fill-muted-foreground text-2xs" : "fill-foreground text-2xs font-medium"}
          >
            {end.name}
          </text>
        </g>
      ))}
    </g>
  );
}

// Pixels. An event's note is a line of text-xs mono beside its rule, as TimeSeriesChart's notes are (lib/chart-notes).
const NOTE_HEIGHT = 12;
/** Between a note and its own rule, and the least between a note and any other rule. */
const NOTE_GAP = 4;
/** Between a note and the marks under it. */
const NOTE_CLEAR = 8;
/** Between two notes side by side, so two never read as one. */
const NOTE_SPACE = 8;
/** Between two notes stacked. */
const NOTE_ROW = 2;

/** An event's note to place: the rule's x in pixels and the note's text. */
export interface EventNote {
  /** The event's place in the page's referenceLines, which says which crowded notes to write out. */
  index: number;
  x: number;
  text: string;
}

/** A box on the plot, in pixels. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** A note placed beside its rule, with its text's box. */
export interface PlacedNote extends EventNote, Box {}

/**
 * Where each event's note goes: beside its rule, right of it or left of it, whichever sits lower, as low as it can
 * above every mark under its width (`ceiling` gives the highest, as the smallest y) and inside the plot. A note
 * never crosses another event's rule, which would make it read as that event's; one that meets a note placed before
 * it, or something else already drawn (`taken`: a limit's line and its label), climbs over it. The shortest go
 * first, so a long note crowds out no more than itself. A note left with no room is returned as crowded, for the
 * chart to write out under the plot.
 */
export function placeNotes(
  notes: readonly EventNote[],
  /** Every event rule's x, those with a fixed label too. */
  rules: readonly number[],
  taken: readonly Box[],
  plot: PlotArea,
  ceiling: (left: number, right: number) => number,
): { placed: PlacedNote[]; crowded: EventNote[] } {
  const placed: PlacedNote[] = [];
  const crowded: EventNote[] = [];
  const floor = plot.y + plot.height;
  for (const note of notes.toSorted((a, b) => a.text.length - b.text.length)) {
    const width = textWidth(note.text);
    const places = [note.x + NOTE_GAP, note.x - NOTE_GAP - width].flatMap((left) => {
      const right = left + width;
      if (left < plot.x || right > plot.x + plot.width) return [];
      if (rules.some((x) => x !== note.x && x > left - NOTE_GAP && x < right + NOTE_GAP)) return [];
      let bottom = Math.min(ceiling(left, right), floor) - NOTE_CLEAR;
      const meets = (other: Box) =>
        other.left < right + NOTE_SPACE &&
        left < other.right + NOTE_SPACE &&
        other.top < bottom + NOTE_ROW &&
        bottom - NOTE_HEIGHT < other.bottom + NOTE_ROW;
      const over = () => placed.find(meets) ?? taken.find(meets);
      for (let box = over(); box; box = over()) bottom = box.top - NOTE_ROW;
      return bottom - NOTE_HEIGHT < plot.y ? [] : [{ ...note, left, right, top: bottom - NOTE_HEIGHT, bottom }];
    });
    const lowest = places.reduce<PlacedNote | undefined>(
      (best, next) => (best && best.top >= next.top ? best : next),
      undefined,
    );
    if (lowest) placed.push(lowest);
    else crowded.push(note);
  }
  return { placed, crowded: crowded.toSorted((a, b) => a.x - b.x) };
}

// Recharts sets a reference line's label this far from the line and the plot's edge.
const LABEL_OFFSET = 5;

/** Where Recharts draws a limit's label: inside the plot, above or below the line, at its left or right end. */
function levelLabel(
  text: string,
  position: NonNullable<ChartReferenceLine["labelPosition"]>,
  level: number,
  plot: PlotArea,
): Box {
  const width = textWidth(text);
  const left = position.endsWith("Right") ? plot.x + plot.width - LABEL_OFFSET - width : plot.x + LABEL_OFFSET;
  const top = position.startsWith("insideBottom") ? level + LABEL_OFFSET : level - LABEL_OFFSET - NOTE_HEIGHT;
  return { left, right: left + width, top, bottom: top + NOTE_HEIGHT };
}

interface EventNotesProps<T extends object> {
  data: readonly T[];
  xKey: keyof T;
  /** The values a row's marks reach on the left value axis: a note keeps above all of them. */
  extent: (row: T) => number[];
  /** The values a row's marks reach on the right value axis, if one is drawn. */
  rightExtent?: ((row: T) => number[]) | undefined;
  referenceLines: readonly ChartReferenceLine[];
  /** The places in referenceLines of the notes left with no room, as "1,3", each time they change. */
  onCrowded: (indexes: string) => void;
}

/**
 * The notes of the page's events ({ x } lines without a fixed labelPosition), placed by placeNotes beside their
 * rules, over the marks, on a card-coloured halo.
 */
export function EventNotes<T extends object>({
  data,
  xKey,
  extent,
  rightExtent,
  referenceLines,
  onCrowded,
}: EventNotesProps<T>) {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  const rightYScale = useYAxisScale("right");
  const plot = usePlotArea();
  const at = (x: unknown) => xScale?.(x, { position: "middle" }) ?? Number.NaN;
  const notes: EventNote[] = [];
  const rules: number[] = [];
  const taken: Box[] = [];
  referenceLines.forEach(({ x, y, yAxis, label, labelPosition }, index) => {
    if (y !== undefined && plot) {
      const level = (yAxis === "right" ? rightYScale : yScale)?.(y);
      if (level === undefined || !Number.isFinite(level)) return;
      taken.push({ left: plot.x, right: plot.x + plot.width, top: level - 1, bottom: level + 1 });
      if (label !== undefined) taken.push(levelLabel(label, labelPosition ?? "insideTopLeft", level, plot));
    }
    if (x === undefined || !Number.isFinite(at(x))) return;
    rules.push(at(x));
    if (label !== undefined && labelPosition === undefined) notes.push({ index, x: at(x), text: label });
  });
  // Each row's highest mark across both value axes, left to right.
  const tops = data
    .map((row) => ({
      x: at(row[xKey]),
      y: Math.min(
        ...extent(row)
          .map((value) => yScale?.(value) ?? Number.NaN)
          .filter(Number.isFinite),
        ...(rightExtent && rightYScale
          ? rightExtent(row)
              .map((value) => rightYScale(value) ?? Number.NaN)
              .filter(Number.isFinite)
          : []),
      ),
    }))
    .filter(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))
    .toSorted((a, b) => a.x - b.x);
  // The highest mark from left to right, taking the row either side, which a line or a bar runs to.
  const ceiling = (left: number, right: number) => {
    const from = Math.max(
      0,
      tops.findLastIndex(({ x }) => x < left),
    );
    const to = tops.findIndex(({ x }) => x > right);
    return Math.min(...tops.slice(from, to === -1 ? undefined : to + 1).map(({ y }) => y));
  };
  const { placed, crowded } =
    plot && notes.length > 0 ? placeNotes(notes, rules, taken, plot, ceiling) : { placed: [], crowded: [] };
  const key = crowded.map(({ index }) => index).join();
  useLayoutEffect(() => onCrowded(key), [key, onCrowded]);
  return (
    <ZIndexLayer zIndex={DefaultZIndexes.label}>
      <g data-slot="event-notes">
        {placed.map(({ index, left, top, text }) => (
          <text
            key={index}
            x={left}
            y={top + NOTE_HEIGHT / 2}
            dominantBaseline="central"
            className="fill-muted-foreground stroke-card font-mono text-xs"
            style={HALO}
          >
            {text}
          </text>
        ))}
      </g>
    </ZIndexLayer>
  );
}

// A label over the hatched band sits on a card-coloured halo, so its stripes never run under the letters.
const MARK_LABEL = "stroke-card font-mono text-2xs uppercase";
const HALO = { paintOrder: "stroke", strokeWidth: 3, strokeLinejoin: "round" } as const;

interface TimeMarksProps<T extends object, K extends keyof T> {
  data: readonly T[];
  xKey: K;
  /** The x value from which the data is a forecast. */
  forecastFrom?: T[K] | undefined;
  /** The x value of today. */
  today?: T[K] | undefined;
  /** Prefix of the clip paths the series' actual and forecast copies use (`<id>-actual`, `<id>-forecast`). */
  clipId: string;
  /** Hatch the forecast stretch; a stack's fills already cover it, so a stacked chart only labels it. */
  hatch: boolean;
}

/**
 * A forecast stretch, from forecastFrom to the last point: a faint hatched band labelled FORECAST behind the lines,
 * and the clip paths that keep each line solid before it and dashed after. And a "today" rule: 1px in the link
 * colour with a small mono capital label.
 */
export function TimeMarks<T extends object, K extends keyof T>({
  data,
  xKey,
  forecastFrom,
  today,
  clipId,
  hatch,
}: TimeMarksProps<T, K>) {
  const xScale = useXAxisScale();
  const plot = usePlotArea();
  if (!xScale || !plot) return null;
  const top = plot.y;
  const bottom = plot.y + plot.height;
  const cut = forecastFrom === undefined ? undefined : xScale(forecastFrom);
  const last = data.at(-1);
  const end = (last && xScale(last[xKey])) ?? plot.x + plot.width;
  const now = today === undefined ? undefined : xScale(today);
  return (
    <g data-slot="time-marks">
      {cut !== undefined && (
        <>
          <defs>
            <clipPath id={`${clipId}-actual`}>
              <rect x={-1e4} y={-1e4} width={cut + 1e4} height={2e4} />
            </clipPath>
            <clipPath id={`${clipId}-forecast`}>
              <rect x={cut} y={-1e4} width={2e4} height={2e4} />
            </clipPath>
            <pattern
              id={`${clipId}-hatch`}
              width={7}
              height={7}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1={0} y1={0} x2={0} y2={7} stroke="var(--foreground)" strokeOpacity={0.16} />
            </pattern>
          </defs>
          {hatch && (
            <rect x={cut} y={top} width={Math.max(0, end - cut)} height={plot.height} fill={`url(#${clipId}-hatch)`} />
          )}
          <text
            x={end - 4}
            y={top + 12}
            textAnchor="end"
            className={`${MARK_LABEL} fill-muted-foreground`}
            style={HALO}
          >
            Forecast
          </text>
        </>
      )}
      {now !== undefined && (
        <>
          <line x1={now} x2={now} y1={top} y2={bottom} stroke="var(--link)" />
          <text x={now - 5} y={top + 12} textAnchor="end" className={`${MARK_LABEL} fill-link`} style={HALO}>
            Today
          </text>
        </>
      )}
    </g>
  );
}

interface ShadedPeriodsProps<T extends object, K extends keyof T> {
  data: readonly T[];
  xKey: K;
  periods: readonly ChartPeriod<T[K]>[];
}

function resolvePeriods<T extends object, K extends keyof T>(
  data: readonly T[],
  xKey: K,
  periods: readonly ChartPeriod<T[K]>[],
  xScale: NonNullable<ReturnType<typeof useXAxisScale>>,
  plot: PlotArea,
) {
  const lastKey = data.at(-1)?.[xKey];
  return periods.flatMap(({ from, to, label }) => {
    const endKey = to ?? lastKey;
    if (endKey === undefined) return [];
    const rawLeft = xScale(from, { position: "start" }) ?? xScale(from);
    const rawRight = xScale(endKey, { position: "end" }) ?? xScale(endKey);
    if (rawLeft === undefined || rawRight === undefined) return [];
    const left = Math.max(plot.x, Math.min(rawLeft, rawRight));
    const right = Math.min(plot.x + plot.width, Math.max(rawLeft, rawRight));
    const width = right - left;
    if (!(width > 0)) return [];
    const showLabel = label !== undefined && textWidth(label) + 10 <= width;
    const labelBox: Box | undefined = showLabel
      ? { left: right - 5 - textWidth(label), right: right - 5, top: plot.y + 4, bottom: plot.y + 4 + NOTE_HEIGHT }
      : undefined;
    return [
      { key: `${String(from)}-${String(endKey)}-${label ?? ""}`, left, right, width, label, showLabel, labelBox },
    ];
  });
}

/**
 * Shaded x-axis stretches behind a Recharts plot's marks (e.g. a rally or an incident window), matching
 * TimeSeriesChart's `periods`: a flat muted wash at 45%. Labels draw over the marks via `ShadedPeriodLabels`.
 */
export function ShadedPeriods<T extends object, K extends keyof T>({ data, xKey, periods }: ShadedPeriodsProps<T, K>) {
  const xScale = useXAxisScale();
  const plot = usePlotArea();
  if (!xScale || !plot || periods.length === 0) return null;
  return (
    <g data-slot="chart-periods">
      {resolvePeriods(data, xKey, periods, xScale, plot).map(({ key, left, width }) => (
        <rect key={key} x={left} y={plot.y} width={width} height={plot.height} fill="var(--muted)" fillOpacity={0.45} />
      ))}
    </g>
  );
}

/** Period labels painted above bars and lines on a card-coloured halo so tall bars never bury them. */
export function ShadedPeriodLabels<T extends object, K extends keyof T>({
  data,
  xKey,
  periods,
}: ShadedPeriodsProps<T, K>) {
  const xScale = useXAxisScale();
  const plot = usePlotArea();
  if (!xScale || !plot || periods.length === 0) return null;
  const items = resolvePeriods(data, xKey, periods, xScale, plot).filter((item) => item.showLabel && item.label);
  if (items.length === 0) return null;
  return (
    <ZIndexLayer zIndex={DefaultZIndexes.label}>
      <g data-slot="chart-period-labels">
        {items.map(({ key, right, label }) => (
          <text
            key={key}
            x={right - 5}
            y={plot.y + 10}
            textAnchor="end"
            dominantBaseline="central"
            className="fill-muted-foreground stroke-card font-mono text-xs"
            style={HALO}
          >
            {label}
          </text>
        ))}
      </g>
    </ZIndexLayer>
  );
}

interface PointAnnotationsProps<T extends object, K extends keyof T> {
  data: readonly T[];
  xKey: K;
  extent: (row: T) => number[];
  rightExtent?: ((row: T) => number[]) | undefined;
  /** Filled left-axis mark values per row (bars or stacked areas) so callouts never sit over solid fills. */
  filledExtent?: ((row: T) => number[]) | undefined;
  /** Filled right-axis mark values per row, if any. */
  rightFilledExtent?: ((row: T) => number[]) | undefined;
  /** Left-axis line values per row (one entry per line series, NaN for gaps) so callouts never cross a stroke. */
  lineValues?: ((row: T) => number[]) | undefined;
  /** Right-axis line values per row (one entry per line series, NaN for gaps). */
  rightLineValues?: ((row: T) => number[]) | undefined;
  periods?: readonly ChartPeriod<T[K]>[] | undefined;
  annotations: readonly ChartAnnotation<T[K]>[];
  /** Indexes in `annotations` that could not fit cleanly on the plot, as "0,2". */
  onCrowded: (indexes: string) => void;
}

/** Whether a line segment crosses a padded box (for keeping callouts off lines without blocking open space below them). */
function segmentHitsBox(x0: number, y0: number, x1: number, y1: number, box: Box, padX = 2, padY = 3): boolean {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const left = box.left - padX;
  const right = box.right + padX;
  if (maxX < left || minX > right) return false;
  const dx = x1 - x0;
  let segMinY: number;
  let segMaxY: number;
  if (Math.abs(dx) < 1e-6) {
    segMinY = Math.min(y0, y1);
    segMaxY = Math.max(y0, y1);
  } else {
    const t0 = Math.max(0, Math.min(1, (left - x0) / dx));
    const t1 = Math.max(0, Math.min(1, (right - x0) / dx));
    const ya = y0 + (y1 - y0) * t0;
    const yb = y0 + (y1 - y0) * t1;
    segMinY = Math.min(ya, yb);
    segMaxY = Math.max(ya, yb);
  }
  return segMaxY >= box.top - padY && segMinY <= box.bottom + padY;
}

/**
 * Compact callouts anchored to individual data points with a dot and short leader, without drawing a full vertical
 * rule. Painted in Recharts' label z-layer so marks never cover them; callouts that would collide with another label
 * or sit across bars or lines move to the footnote list under the chart on narrow viewports.
 */
export function PointAnnotations<T extends object, K extends keyof T>({
  data,
  xKey,
  extent,
  rightExtent,
  filledExtent,
  rightFilledExtent,
  lineValues,
  rightLineValues,
  periods,
  annotations,
  onCrowded,
}: PointAnnotationsProps<T, K>) {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  const rightYScale = useYAxisScale("right");
  const plot = usePlotArea();
  const placed: (Box & { index: number; ax: number; ay: number; label: string; color?: string | undefined })[] = [];
  const crowded: number[] = [];

  if (xScale && yScale && plot) {
    const byX = new Map<T[K], T>();
    for (const row of data) if (!byX.has(row[xKey])) byX.set(row[xKey], row);
    const taken: Box[] = periods
      ? resolvePeriods(data, xKey, periods, xScale, plot).flatMap((p) => (p.labelBox ? [p.labelBox] : []))
      : [];

    // Filled bands (bars / stacked areas) per row: a box cannot overlap [minY, maxY] inside a solid bar.
    const filledSpans: { x: number; minY: number; maxY: number }[] = [];
    // Line segments per series: a box only collides when a stroke actually passes through it, leaving open pockets
    // between bars and a higher overlay line usable.
    const segments: [number, number, number, number][] = [];
    const hasSplitMarks =
      filledExtent !== undefined ||
      rightFilledExtent !== undefined ||
      lineValues !== undefined ||
      rightLineValues !== undefined;

    const addFilled = (x: number, vals: number[], scale: NonNullable<ReturnType<typeof useYAxisScale>>) => {
      const ys = vals.map((v) => scale(v) ?? Number.NaN).filter(Number.isFinite);
      if (ys.length > 0) filledSpans.push({ x, minY: Math.min(...ys), maxY: Math.max(...ys) });
    };
    const prevLeft = new Map<number, [number, number]>();
    const prevRight = new Map<number, [number, number]>();
    const addLines = (
      x: number,
      vals: number[],
      scale: NonNullable<ReturnType<typeof useYAxisScale>>,
      prev: Map<number, [number, number]>,
    ) => {
      vals.forEach((v, i) => {
        const y = Number.isFinite(v) ? (scale(v) ?? Number.NaN) : Number.NaN;
        if (!Number.isFinite(y)) {
          prev.delete(i);
          return;
        }
        const last = prev.get(i);
        if (last) segments.push([last[0], last[1], x, y]);
        else segments.push([x, y, x, y]);
        prev.set(i, [x, y]);
      });
    };

    for (const row of data) {
      const x = xScale(row[xKey], { position: "middle" }) ?? Number.NaN;
      if (!Number.isFinite(x)) continue;
      if (hasSplitMarks) {
        if (filledExtent) addFilled(x, filledExtent(row), yScale);
        if (rightFilledExtent && rightYScale) addFilled(x, rightFilledExtent(row), rightYScale);
        if (lineValues) addLines(x, lineValues(row), yScale, prevLeft);
        if (rightLineValues && rightYScale) addLines(x, rightLineValues(row), rightYScale, prevRight);
      } else {
        addFilled(x, extent(row), yScale);
        if (rightExtent && rightYScale) addFilled(x, rightExtent(row), rightYScale);
      }
    }

    const hits = (a: Box, b: Box) =>
      a.left < b.right + NOTE_SPACE &&
      b.left < a.right + NOTE_SPACE &&
      a.top < b.bottom + NOTE_ROW &&
      b.top < a.bottom + NOTE_ROW;
    const clearOfMarks = (box: Box) =>
      !filledSpans.some(
        ({ x, minY, maxY }) => x >= box.left - 2 && x <= box.right + 2 && box.bottom > minY - 2 && box.top < maxY + 2,
      ) && !segments.some(([x0, y0, x1, y1]) => segmentHitsBox(x0, y0, x1, y1, box));

    annotations.forEach(({ x, y, yAxis, label, color }, index) => {
      const ax = xScale(x, { position: "middle" });
      if (ax === undefined || !Number.isFinite(ax)) return;
      const scale = yAxis === "right" ? rightYScale : yScale;
      if (!scale) return;
      let ay: number | undefined;
      if (y !== undefined) {
        ay = scale(y);
      } else {
        const row = byX.get(x);
        const vals = row ? (yAxis === "right" ? (rightExtent?.(row) ?? []) : extent(row)) : [];
        const ys = vals.map((v) => scale(v) ?? Number.NaN).filter(Number.isFinite);
        if (ys.length > 0) ay = Math.min(...ys);
      }
      if (ay === undefined || !Number.isFinite(ay)) return;
      const width = textWidth(label);
      if (width + 4 > plot.width) {
        crowded.push(index);
        return;
      }
      const left = Math.max(plot.x + 2, Math.min(ax - width / 2, plot.x + plot.width - width - 2));
      const right = left + width;
      const leader = 8;
      // Stay close to the anchor: prefer directly above, one step higher if a peak clips it, or directly below if a
      // line peak sits right at the top of the plot. Further away reads as detached, so drop to the footnote instead.
      const candidates = [ay - leader - NOTE_HEIGHT, ay - leader - NOTE_HEIGHT - (NOTE_HEIGHT + 3), ay + leader];
      let chosen: Box | undefined;
      for (const top of candidates) {
        const box: Box = { left, right, top, bottom: top + NOTE_HEIGHT };
        if (
          box.top >= plot.y + 1 &&
          box.bottom <= plot.y + plot.height - 1 &&
          !placed.some((p) => hits(p, box)) &&
          !taken.some((t) => hits(t, box)) &&
          clearOfMarks(box)
        ) {
          chosen = box;
          break;
        }
      }
      if (chosen) placed.push({ ...chosen, index, ax, ay, label, color });
      else crowded.push(index);
    });
  }

  const key = crowded.join();
  useLayoutEffect(() => onCrowded(key), [key, onCrowded]);

  if (placed.length === 0) return null;
  return (
    <ZIndexLayer zIndex={DefaultZIndexes.label}>
      <g data-slot="chart-annotations">
        {placed.map(({ index, ax, ay, left, right, top, bottom, label, color }) => {
          const targetX = Math.max(left + 4, Math.min(ax, right - 4));
          const targetY = top < ay ? bottom + 2 : top - 2;
          const ink = color ?? "var(--muted-foreground)";
          return (
            <g key={index}>
              <line x1={ax} y1={ay} x2={targetX} y2={targetY} stroke={ink} strokeOpacity={0.75} strokeWidth={1} />
              <circle
                cx={ax}
                cy={ay}
                r={3}
                fill={color ?? "var(--foreground)"}
                stroke="var(--card)"
                strokeWidth={1.5}
              />
              <text
                x={left}
                y={top + NOTE_HEIGHT / 2}
                dominantBaseline="central"
                className="fill-foreground stroke-card font-mono text-xs"
                style={HALO}
              >
                {label}
              </text>
            </g>
          );
        })}
      </g>
    </ZIndexLayer>
  );
}
