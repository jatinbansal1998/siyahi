import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  CartesianGrid,
  DefaultZIndexes,
  ReferenceLine,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZIndexLayer,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
} from "recharts";
import { textWidth, textXs, valueAxisWidth } from "@siyahi/ui/lib/fit-text";
import { useFormat } from "@siyahi/ui/lib/format";
import { keepAmounts } from "@siyahi/ui/lib/keep-amounts";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@siyahi/ui/components/ui/card";
import { ChartContainer } from "@siyahi/ui/components/ui/chart";
import { LOG_BLOCKED, useAxisScale } from "@siyahi/ui/components/siyahi/scale-toggle";
import {
  MAX_RADIUS,
  corners,
  dotSizes,
  placeLabels,
  quadrantOf,
  quadrantRects,
  quadrantSplit,
  trailSteps,
  type Box,
  type LabelType,
  type ScatterQuadrants,
  type ScatterTrailStep,
} from "@siyahi/ui/lib/scatter";
import type { Tone } from "@siyahi/ui/lib/tone";
import { fitsLog, ticksFor, type AxisScale } from "@siyahi/ui/lib/ticks";
import { fontLoads, useRenderWhenFontsLoad } from "@siyahi/ui/lib/use-render-when-fonts-load";
import { fittedChartHeight } from "@siyahi/ui/lib/chart-series";
import { PLAIN_TICK } from "@siyahi/ui/lib/chart-frame";
import { useElementWidth } from "@siyahi/ui/lib/use-element-width";

export interface ScatterPoint {
  name: string;
  /** Across. */
  x: number;
  /** Up. `null` when unknown: the point is not drawn, so say on the page how many are missing. */
  y: number | null;
  /** Unique key when names repeat, such as one product sold in two regions. Defaults to `name`. */
  key?: string | undefined;
  /**
   * A weight, such as a holding's value: the dot's area follows it. Give every point a size, or none. A size that is
   * not a positive number draws the smallest dot and leaves the others' sizes as they are.
   */
  size?: number | undefined;
  /**
   * Historical positions ordered oldest to newest, ending at `(x, y)`, to draw a connected trajectory with progressive
   * trail dots leading into the head dot (e.g. a Relative Rotation Graph or multi-quarter movement).
   */
  trail?: readonly ScatterTrailStep[] | undefined;
}

export type { ScatterQuadrants, ScatterTrailStep };

/** One tooltip row: a label and its figure, such as ["Sales", "₹9.8L"]. */
export type ScatterDetail = readonly [label: string, value: string];

/** A specific historical stop along a point's `trail`, returned by `onSelectTrailPoint`. */
export interface ScatterTrailSelection<T extends ScatterPoint = ScatterPoint> {
  point: T;
  step: ScatterTrailStep;
  /** Zero-based index along the point's resolved trail (0 = oldest). */
  index: number;
}

export interface ScatterChartCardProps<T extends ScatterPoint> {
  title: ReactNode;
  description?: ReactNode;
  /** A scope badge or a toggle in the card's toolbar, before any scale switches. */
  action?: ReactNode;
  /** Most important first: earlier points take the labels. */
  points: T[];
  /** Height of the plot, in pixels. Left out, it follows the plot's width (fittedChartHeight). */
  height?: number | undefined;
  /** What the x axis measures, under it, such as "Share of sales". */
  xLabel: string;
  /** What the y axis measures, beside it, such as "Growth on last year". */
  yLabel: string;
  /**
   * "log" spreads values across powers of ten, for sizes that run from tiny to large. With xScaleToggle it is the
   * first selection. Log draws only when every x is above zero; otherwise the axis is linear.
   */
  xScale?: AxisScale | undefined;
  /** A Log scale switch for the x axis at the end of the header's row. */
  xScaleToggle?: boolean | undefined;
  /** As xScale, for the y axis: log draws only when every y is above zero. */
  yScale?: AxisScale | undefined;
  /** A Log scale switch for the y axis at the end of the header's row. */
  yScaleToggle?: boolean | undefined;
  /** The x ticks and the tooltip's x figure. Defaults to useFormat().number. */
  xFormatter?: ((value: number) => string) | undefined;
  /** The y ticks and the tooltip's y figure. Defaults to useFormat().number. */
  yFormatter?: ((value: number) => string) | undefined;
  /**
   * How many points get their name beside the dot, at most. Left out, every point does where there is room, and the
   * few with none are written out under the plot, as a phone's reader has no hover to find them by.
   */
  labels?: number | undefined;
  /** The tooltip's rows under the point's name, and what a screen reader hears. Defaults to the two axes' figures. */
  details?: ((point: T) => readonly ScatterDetail[]) | undefined;
  /** The point that carries a ring, matched by key; pass back what onSelect gave. */
  selected?: T | null | undefined;
  /** Gets a tapped or keyed point, and null on a second tap, Escape or a tap on the plot. */
  onSelect?: ((point: T | null) => void) | undefined;
  /** Gets a tapped historical stop along a point's `trail` (`{ point, step, index }`), or null when cleared. */
  onSelectTrailPoint?: ((selection: ScatterTrailSelection<T> | null) => void) | undefined;
  /** Lines under the chart, such as a caption or how many points are not drawn. */
  footer?: ReactNode;
  /** Dashed lines at a value on each axis, splitting the plot into four, and the corners' names. */
  quadrants?: ScatterQuadrants | undefined;
  /** Names the size in the tooltip, such as "Value". Defaults to "Size". */
  sizeLabel?: string | undefined;
  /** The tooltip's size figure. Defaults to useFormat().number. */
  sizeFormatter?: ((value: number) => string) | undefined;
}

const RADIUS = 5;
const EDGE = 1.5;
// A sized dot is a tint inside its full-colour edge, so overlapping dots show through each other, and a card-coloured
// ring outside the edge keeps each dot's outline whole where it crosses another.
const SIZED_FILL = 0.45;
const RING = 3;
// The band above and below the data where the corner names sit: two lines of text-xs and the gaps around them.
const NAME_BAND = 6 + 32 + 4;
// The page face, in which Recharts measures a tick to drop the ones that would collide. With no width, a figure such as
const AXIS_TITLE = "fill-muted-foreground text-xs";
const keyOf = (point: ScatterPoint) => point.key ?? point.name;

const TONE_COLOR: Record<Tone, string> = {
  positive: "var(--positive)",
  negative: "var(--negative)",
  warning: "var(--warning)",
  accent: "var(--link)",
  neutral: "var(--muted-foreground)",
};

const TONE_WASH: Record<Tone, string> = {
  positive: "color-mix(in oklab, var(--positive) var(--wash), var(--card))",
  negative: "color-mix(in oklab, var(--negative) var(--wash), var(--card))",
  warning: "color-mix(in oklab, var(--warning) var(--wash), var(--card))",
  accent: "color-mix(in oklab, var(--link) var(--wash), var(--card))",
  neutral: "color-mix(in oklab, var(--muted) 40%, var(--card))",
};

function pointColor(point: ScatterPoint, split: ScatterQuadrants | undefined): string {
  if (!split?.tones || point.y === null) return "var(--chart-1)";
  const tone = split.tones[quadrantOf({ x: point.x, y: point.y }, split)];
  return tone ? TONE_COLOR[tone] : "var(--chart-1)";
}

interface HoveredTrail<T extends ScatterPoint = ScatterPoint> {
  point: T;
  step: ScatterTrailStep;
  index: number;
  cx: number;
  cy: number;
  plot: Box;
}

interface DotContextValue {
  selectedKey: string | null;
  activeKey: string | null;
  focusKey: string | null;
  describe: (point: ScatterPoint) => string;
  onSelect: ((point: ScatterPoint | null) => void) | undefined;
  onHoverEnter: ((key: string) => void) | undefined;
  onHoverLeave: ((key: string) => void) | undefined;
  onKeyDown: (event: KeyboardEvent, point: ScatterPoint) => void;
  radiusOf: (point: ScatterPoint) => number;
  colorOf: (point: ScatterPoint) => string;
  sized: boolean;
}

const EMPTY_CHART_CONFIG = {};
const DotContext = createContext<DotContextValue | null>(null);

/** Two measures per item as dots, such as size against growth, with the leading names beside their dots. */
export function ScatterChartCard<T extends ScatterPoint>({
  title,
  description,
  action,
  points,
  height: fixedHeight,
  xLabel,
  yLabel,
  xScale = "linear",
  xScaleToggle = false,
  yScale = "linear",
  yScaleToggle = false,
  xFormatter,
  yFormatter,
  labels = Number.POSITIVE_INFINITY,
  details,
  selected,
  onSelect,
  onSelectTrailPoint,
  footer,
  quadrants,
  sizeLabel = "Size",
  sizeFormatter,
}: ScatterChartCardProps<T>) {
  const { number } = useFormat();
  const [plotRef, plotWidth] = useElementWidth<HTMLDivElement>();
  const height = fixedHeight ?? fittedChartHeight(plotWidth);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [hovered, setHovered] = useState<{ sig: string; key: string } | null>(null);
  const [hoveredTrailState, setHoveredTrailState] = useState<(HoveredTrail<T> & { sig: string }) | null>(null);
  const [selectedTrailState, setSelectedTrailState] = useState<{ sig: string; key: string; index: number } | null>(
    null,
  );
  // The dot the keyboard is on. Recharts swaps the dots' elements when data or layout changes, which drops focus, so
  // it goes back to this dot after each render until focus leaves the chart.
  const keyed = useRef<string | null>(null);
  const onBlur = (event: FocusEvent) => {
    if (plotRef.current?.contains(event.relatedTarget)) return;
    // A dot swapped out by a re-render leaves the page; one the reader left behind stays on it.
    const left = event.target;
    requestAnimationFrame(() => {
      if (left.isConnected) keyed.current = null;
    });
  };
  const formatX = xFormatter ?? number;
  const formatY = yFormatter ?? number;
  const formatSize = sizeFormatter ?? number;
  const drawn = useMemo(
    () => points.filter((p) => p.y !== null && Number.isFinite(p.y) && Number.isFinite(p.x)),
    [points],
  );
  const byKey = useMemo(() => new Map(drawn.map((p) => [keyOf(p), p])), [drawn]);
  useEffect(() => {
    const key = keyed.current;
    if (key === null || !byKey.has(key) || plotWidth <= 0) return;
    const current = plotRef.current?.querySelector<SVGElement>(`[data-key="${CSS.escape(key)}"]`);
    if (current && document.activeElement === current) return;
    const frame = requestAnimationFrame(() => {
      const dot = plotRef.current?.querySelector<SVGElement>(`[data-key="${CSS.escape(key)}"]`);
      if (dot && document.activeElement !== dot) dot.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [byKey, plotRef, plotWidth]);
  // The names are placed by widths measured on a canvas (labelType), again when a font load changes them: the drawn
  // points' names when any are named, and the corners'. A digit stands for the axis' figures, which set its width.
  useRenderWhenFontsLoad(() => {
    const { measure } = labelType();
    return [...(labels > 0 ? drawn.map(({ name }) => name) : []), ...Object.values(quadrants?.labels ?? {}), "0"]
      .map((name) => (name ? measure(name) : 0))
      .join();
  });
  // Invalidate memoized label layers when a late webfont arrives or root font size changes, while skipping hover renders.
  const fontVersion = `${fontLoads()}:${textXs()}`;
  const [unnamedKeys, setUnnamedKeys] = useState("");
  const unnamed = unnamedKeys ? unnamedKeys.split("\n").flatMap((key) => byKey.get(key) ?? []) : [];
  const trails = useMemo(() => new Map(drawn.map((p) => [keyOf(p), trailSteps(p)])), [drawn]);
  const hasTrails = useMemo(() => [...trails.values()].some((steps) => steps.length >= 2), [trails]);
  const allTrailPoints = useMemo(() => [...trails.values()].flat(), [trails]);
  const dataSignature = useMemo(
    () =>
      drawn
        .map((point) => {
          const key = keyOf(point);
          const steps = trails.get(key) ?? [];
          const trailSig = steps.map((step) => `${step.x},${step.y},${step.label ?? ""}`).join(";");
          return `${key}:${point.x},${point.y}:${trailSig}`;
        })
        .join("|"),
    [drawn, trails],
  );
  // With a toggle on each axis, each pair of buttons shows its axis' name, so the two are told apart.
  const both = xScaleToggle && yScaleToggle;
  const across = useAxisScale({
    initial: xScale,
    toggle: xScaleToggle,
    label: `${xLabel} scale`,
    caption: both ? xLabel : undefined,
    logBlocked: fitsLog([...drawn.map((p) => p.x), ...allTrailPoints.map((p) => p.x)]) ? undefined : LOG_BLOCKED,
  });
  const up = useAxisScale({
    initial: yScale,
    toggle: yScaleToggle,
    label: `${yLabel} scale`,
    caption: both ? yLabel : undefined,
    logBlocked: fitsLog([...drawn.map((p) => p.y ?? 0), ...allTrailPoints.map((p) => p.y)]) ? undefined : LOG_BLOCKED,
  });
  // Arrow keys walk the dots left to right, as the eye reads the plot.
  const order = useMemo(() => drawn.toSorted((a, b) => a.x - b.x || (a.y ?? 0) - (b.y ?? 0)), [drawn]);
  const { radiusOf, sized } = useMemo(() => dotSizes(drawn, RADIUS), [drawn]);
  // The largest dots draw first, so a small one is never hidden under a big one.
  const painted = useMemo(
    () => (sized ? drawn.toSorted((a, b) => radiusOf(b) - radiusOf(a)) : drawn),
    [drawn, radiusOf, sized],
  );
  const split = quadrantSplit(quadrants, across.scale, up.scale);
  const splitX = split?.x;
  const splitY = split?.y;
  // The axes reach the split and every trail step even when every head sits on one side.
  const xRange = useMemo(() => {
    let min = splitX ?? Infinity;
    let max = splitX ?? -Infinity;
    for (const p of drawn) {
      if (p.x < min) min = p.x;
      if (p.x > max) max = p.x;
    }
    for (const p of allTrailPoints) {
      if (p.x < min) min = p.x;
      if (p.x > max) max = p.x;
    }
    return { min, max };
  }, [drawn, allTrailPoints, splitX]);
  const yRange = useMemo(() => {
    let min = splitY ?? Infinity;
    let max = splitY ?? -Infinity;
    let hasNeg = (splitY ?? 0) < 0;
    let hasPos = (splitY ?? 0) > 0;
    for (const p of drawn) {
      const y = p.y ?? 0;
      if (y < min) min = y;
      if (y > max) max = y;
      if (y < 0) hasNeg = true;
      else if (y > 0) hasPos = true;
    }
    for (const p of allTrailPoints) {
      if (p.y < min) min = p.y;
      if (p.y > max) max = p.y;
      if (p.y < 0) hasNeg = true;
      else if (p.y > 0) hasPos = true;
    }
    return { min, max, crossesZero: hasNeg && hasPos };
  }, [drawn, allTrailPoints, splitY]);
  // Room past the data for the largest dot, and above or below it for the corner names, so no dot reaches a name.
  const reach = sized ? MAX_RADIUS + RING : 0;
  const names = split?.labels;
  const topNamed = Boolean(names?.topLeft || names?.topRight);
  const bottomNamed = Boolean(names?.bottomLeft || names?.bottomRight);
  const xTicks = useMemo(() => ticksFor(across.scale, xRange.min, xRange.max), [across.scale, xRange.min, xRange.max]);
  const yTicks = useMemo(() => ticksFor(up.scale, yRange.min, yRange.max), [up.scale, yRange.min, yRange.max]);
  const xDomain = useMemo<
    readonly [number | "auto" | ((low: number) => number), number | "auto" | ((high: number) => number)]
  >(
    () =>
      xTicks.length > 0
        ? [xTicks[0] ?? "auto", xTicks.at(-1) ?? "auto"]
        : [(low: number) => Math.min(low, xRange.min), (high: number) => Math.max(high, xRange.max)],
    [xTicks, xRange.min, xRange.max],
  );
  const yDomain = useMemo<readonly [number | "auto", number | "auto"]>(
    () => [yTicks[0] ?? "auto", yTicks.at(-1) ?? "auto"],
    [yTicks],
  );
  const xPadding = useMemo(() => (reach > 0 ? { left: reach, right: reach } : undefined), [reach]);
  const yPadding = useMemo(() => {
    const band = (named: boolean) => (named ? NAME_BAND + Math.max(reach, RADIUS + EDGE) : reach);
    return { top: band(topNamed), bottom: band(bottomNamed) };
  }, [reach, topNamed, bottomNamed]);
  const lastX = xTicks.at(-1);
  // The last x label centres on the last tick; the half past it must fit beside the plot, inside the padding a sized
  // dot already keeps, as 50,000 did not in 16px.
  const endRoom = Math.max(16, lastX === undefined ? 0 : Math.ceil(textWidth(formatX(lastX)) / 2) + 4 - reach);
  const chartMargin = useMemo(() => ({ top: 12, right: endRoom, left: 0 }), [endRoom]);
  const xAxisLabel = useMemo(
    () => ({ value: xLabel, position: "insideBottom" as const, className: AXIS_TITLE }),
    [xLabel],
  );
  const yAxisLabel = useMemo(
    () => ({
      value: yLabel,
      angle: -90,
      position: "insideLeft" as const,
      style: { textAnchor: "middle" as const },
      className: AXIS_TITLE,
    }),
    [yLabel],
  );
  const formatXRef = useRef(formatX);
  const formatYRef = useRef(formatY);
  useLayoutEffect(() => {
    formatXRef.current = formatX;
    formatYRef.current = formatY;
  }, [formatX, formatY]);
  const xTickFormatter = useMemo(() => (value: number) => formatXRef.current(value), []);
  const yTickFormatter = useMemo(() => (value: number) => formatYRef.current(value), []);
  const crossesZero = yRange.crossesZero;
  const selectedControlled = selected !== undefined || onSelect !== undefined;
  const selectedKey = selected && byKey.has(keyOf(selected)) ? keyOf(selected) : null;
  const [prevSync, setPrevSync] = useState({ sig: dataSignature, selectedKey });
  const [notifyTrailClear, setNotifyTrailClear] = useState(0);
  if (prevSync.sig !== dataSignature) {
    setPrevSync({ sig: dataSignature, selectedKey });
    setHovered(null);
    setHoveredTrailState(null);
    if (selectedTrailState !== null) {
      setSelectedTrailState(null);
      setNotifyTrailClear((count) => count + 1);
    }
  } else if (prevSync.selectedKey !== selectedKey) {
    setPrevSync({ sig: dataSignature, selectedKey });
    if (selectedControlled && selectedTrailState !== null && selectedKey !== selectedTrailState.key) {
      setSelectedTrailState(null);
    }
  }
  const hoveredKey = hovered && hovered.sig === dataSignature && byKey.has(hovered.key) ? hovered.key : null;
  const hoveredTrail =
    hoveredTrailState &&
    hoveredTrailState.sig === dataSignature &&
    (trails.get(keyOf(hoveredTrailState.point))?.length ?? 0) - 1 > hoveredTrailState.index
      ? hoveredTrailState
      : null;
  const selectedTrail =
    selectedTrailState &&
    selectedTrailState.sig === dataSignature &&
    (!selectedControlled || selectedKey === selectedTrailState.key) &&
    (trails.get(selectedTrailState.key)?.length ?? 0) - 1 > selectedTrailState.index
      ? { key: selectedTrailState.key, index: selectedTrailState.index }
      : null;
  const activeKey = hoveredTrail
    ? keyOf(hoveredTrail.point)
    : (hoveredKey ?? selectedKey ?? selectedTrail?.key ?? null);
  const onSelectTrailPointRef = useRef(onSelectTrailPoint);
  useEffect(() => {
    onSelectTrailPointRef.current = onSelectTrailPoint;
  }, [onSelectTrailPoint]);
  useEffect(() => {
    if (notifyTrailClear > 0) onSelectTrailPointRef.current?.(null);
  }, [notifyTrailClear]);
  const clearHover = useCallback(() => {
    setHovered(null);
    setHoveredTrailState(null);
  }, []);
  const clearSelection = useCallback(() => {
    setSelectedTrailState(null);
    setHovered(null);
    setHoveredTrailState(null);
    onSelect?.(null);
    onSelectTrailPoint?.(null);
  }, [onSelect, onSelectTrailPoint]);
  const clearSelectionRef = useRef(clearSelection);
  useEffect(() => {
    clearSelectionRef.current = clearSelection;
  }, [clearSelection]);
  const hasActive = selectedKey !== null || selectedTrail !== null || hoveredKey !== null || hoveredTrail !== null;
  useEffect(() => {
    if (!hasActive) return;
    const onWindowKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (event.target instanceof Node && plotRef.current?.contains(event.target)) return;
      clearSelectionRef.current();
    };
    window.addEventListener("keydown", onWindowKeyDown);
    return () => window.removeEventListener("keydown", onWindowKeyDown);
  }, [hasActive, plotRef]);
  const onPlotMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (hoveredKey === null && hoveredTrail === null) return;
    if (
      event.target instanceof Element &&
      event.target.closest('[data-slot="scatter-point"], [data-slot="scatter-trail-stop"]')
    ) {
      return;
    }
    clearHover();
  };
  const selectHead = useCallback(
    (point: T | null) => {
      setSelectedTrailState(null);
      setHoveredTrailState(null);
      if (point === null) setHovered(null);
      onSelect?.(point);
      onSelectTrailPoint?.(null);
    },
    [onSelect, onSelectTrailPoint],
  );
  const selectedTrailKey = selectedTrail?.key ?? null;
  const selectedTrailIndex = selectedTrail?.index ?? -1;
  const selectTrailStep = useCallback(
    (selection: HoveredTrail<T>) => {
      const key = keyOf(selection.point);
      const same = selectedTrailKey === key && selectedTrailIndex === selection.index;
      if (same) {
        setSelectedTrailState(null);
        setHoveredTrailState(null);
        onSelectTrailPoint?.(null);
        return;
      }
      setSelectedTrailState({ sig: dataSignature, key, index: selection.index });
      // Fire onSelect before onSelectTrailPoint so consumers that reset trail selection in onSelect keep this step.
      onSelect?.(selection.point);
      onSelectTrailPoint?.({ point: selection.point, step: selection.step, index: selection.index });
    },
    [selectedTrailKey, selectedTrailIndex, dataSignature, onSelect, onSelectTrailPoint],
  );
  const onHoverStepEnter = useCallback(
    (target: HoveredTrail<T>) => {
      setHovered(null);
      setHoveredTrailState({ sig: dataSignature, ...target });
    },
    [dataSignature],
  );
  const onHoverStepLeave = useCallback((key: string, index: number) => {
    setHoveredTrailState((prev) => (prev && keyOf(prev.point) === key && prev.index === index ? null : prev));
  }, []);
  const activeTrailKey = hoveredTrail ? keyOf(hoveredTrail.point) : (selectedTrail?.key ?? null);
  const activeTrailIndex = hoveredTrail ? hoveredTrail.index : (selectedTrail?.index ?? -1);
  const activeTrail = useMemo(
    () => (activeTrailKey !== null ? { key: activeTrailKey, index: activeTrailIndex } : null),
    [activeTrailKey, activeTrailIndex],
  );
  const rows = useCallback(
    (p: T): readonly ScatterDetail[] => {
      if (details) return details(p);
      const steps = trails.get(keyOf(p)) ?? [];
      const firstLabel = steps[0]?.label;
      const lastLabel = steps.at(-1)?.label;
      return [
        [xLabel, formatX(p.x)],
        [yLabel, p.y === null ? "—" : formatY(p.y)],
        ...(p.size === undefined ? [] : [[sizeLabel, formatSize(p.size)] as const]),
        ...(firstLabel && lastLabel && firstLabel !== lastLabel
          ? ([["Period", `${firstLabel}–${lastLabel}`]] as const)
          : []),
      ];
    },
    [details, trails, xLabel, formatX, yLabel, formatY, sizeLabel, formatSize],
  );
  const pointTooltipElement = useMemo(() => <PointTooltip details={rows} />, [rows]);
  const tooltipContent = hoveredTrail ? EMPTY_TOOLTIP : pointTooltipElement;
  const first = order[0];
  const focusKey = order.some((p) => keyOf(p) === focusedKey)
    ? focusedKey
    : (selectedKey ?? (first ? keyOf(first) : null));
  const onKeyDown = useCallback(
    (event: KeyboardEvent, point: T) => {
      if (!onSelect) return;
      const key = keyOf(point);
      keyed.current = key;
      const at = order.findIndex((p) => keyOf(p) === key);
      const steps: Record<string, number> = {
        ArrowRight: at + 1,
        ArrowUp: at + 1,
        ArrowLeft: at - 1,
        ArrowDown: at - 1,
        Home: 0,
        End: order.length - 1,
      };
      const to = steps[event.key];
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectHead(key === selectedKey ? null : point);
      } else if (to !== undefined) {
        event.preventDefault();
        const next = order[Math.max(0, Math.min(order.length - 1, to))];
        if (!next) return;
        const nextKey = keyOf(next);
        keyed.current = nextKey;
        setFocusedKey(nextKey);
        // Move focus synchronously so keyboard navigation does not lag a frame behind the keypress.
        plotRef.current?.querySelector<SVGElement>(`[data-key="${CSS.escape(nextKey)}"]`)?.focus();
      }
    },
    [onSelect, order, plotRef, selectHead, selectedKey],
  );
  const dotContext = useMemo<DotContextValue>(
    () => ({
      selectedKey,
      activeKey: hasTrails ? activeKey : null,
      focusKey: onSelect ? focusKey : null,
      describe: (point) => {
        const p = byKey.get(keyOf(point));
        return p ? [p.name, ...rows(p).map(([label, value]) => `${label} ${value}`)].join(", ") : point.name;
      },
      onSelect: onSelect ? (point) => selectHead(point ? (byKey.get(keyOf(point)) ?? null) : null) : undefined,
      onHoverEnter: hasTrails
        ? (key) => {
            setHoveredTrailState(null);
            setHovered({ sig: dataSignature, key });
          }
        : undefined,
      onHoverLeave: hasTrails
        ? (key) => {
            setHovered((prev) => (prev?.key === key ? null : prev));
          }
        : undefined,
      onKeyDown: (event, point) => {
        const p = byKey.get(keyOf(point));
        if (p) onKeyDown(event, p);
      },
      radiusOf,
      colorOf: (point) => pointColor(point, split),
      sized,
    }),
    [
      selectedKey,
      hasTrails,
      activeKey,
      onSelect,
      focusKey,
      byKey,
      rows,
      selectHead,
      dataSignature,
      onKeyDown,
      radiusOf,
      split,
      sized,
    ],
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{keepAmounts(description)}</CardDescription>}
        {(action || across.control || up.control) && (
          <CardAction className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {action}
            {across.control}
            {up.control}
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {/* A tap on a dot is handled by the dot, which stops it here; any other tap on the plot clears. */}
        <div
          ref={plotRef}
          data-slot="scatter-chart"
          role={onSelect || onSelectTrailPoint ? "group" : "img"}
          aria-label={`${xLabel} against ${yLabel}`}
          className="relative"
          onClick={clearSelection}
          onMouseLeave={clearHover}
          onMouseMove={onPlotMouseMove}
          onKeyDown={(event) => {
            if (event.key === "Escape") clearSelection();
          }}
          onBlur={onBlur}
        >
          <DotContext.Provider value={dotContext}>
            <ChartContainer config={EMPTY_CHART_CONFIG} className="aspect-auto w-full" style={{ height }}>
              <ScatterChart margin={chartMargin} accessibilityLayer={false}>
                <CartesianGrid />
                <XAxis
                  type="number"
                  dataKey="x"
                  scale={across.scale}
                  domain={xDomain}
                  ticks={xTicks.length > 0 ? xTicks : undefined}
                  niceTicks={xTicks.length > 0 ? undefined : "snap125"}
                  // A sized dot at the end of the range would spill past the axis by up to its radius.
                  padding={xPadding}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tick={PLAIN_TICK}
                  tickFormatter={xTickFormatter}
                  height={48}
                  label={xAxisLabel}
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  scale={up.scale}
                  domain={yDomain}
                  ticks={yTicks}
                  padding={yPadding}
                  tickLine={false}
                  axisLine={false}
                  width={valueAxisWidth(yTicks.map(formatY), true)}
                  tick={PLAIN_TICK}
                  tickFormatter={yTickFormatter}
                  label={yAxisLabel}
                />
                {split ? (
                  <>
                    {split.tones && <QuadrantWashes quadrants={split} />}
                    {!(
                      typeof xDomain?.[0] === "number" &&
                      typeof xDomain?.[1] === "number" &&
                      (split.x <= xDomain[0] || split.x >= xDomain[1])
                    ) && <ReferenceLine x={split.x} stroke="var(--muted-foreground)" strokeDasharray="4 4" />}
                    {!(
                      typeof yDomain?.[0] === "number" &&
                      typeof yDomain?.[1] === "number" &&
                      (split.y <= yDomain[0] || split.y >= yDomain[1])
                    ) && <ReferenceLine y={split.y} stroke="var(--muted-foreground)" strokeDasharray="4 4" />}
                    <QuadrantNames quadrants={split} fontVersion={fontVersion} />
                  </>
                ) : (
                  crossesZero && <ReferenceLine y={0} stroke="var(--border)" />
                )}
                {hasTrails && (
                  <PointTrails
                    points={drawn}
                    trails={trails}
                    split={split}
                    activeKey={activeKey}
                    activeTrail={activeTrail}
                    xLabel={xLabel}
                    yLabel={yLabel}
                    formatX={formatX}
                    formatY={formatY}
                    onHoverStepEnter={onHoverStepEnter}
                    onHoverStepLeave={onHoverStepLeave}
                    onSelectStep={selectTrailStep}
                  />
                )}
                <Tooltip cursor={false} isAnimationActive={false} content={tooltipContent} />
                <Scatter data={painted} fill="var(--chart-1)" isAnimationActive={false} shape={DOT_SHAPE} />
                <PointLabels
                  points={drawn}
                  trails={trails}
                  limit={labels}
                  radiusOf={radiusOf}
                  quadrants={split}
                  onUnnamed={setUnnamedKeys}
                  fontVersion={fontVersion}
                />
              </ScatterChart>
            </ChartContainer>
          </DotContext.Provider>
          {hoveredTrail && (
            <TrailStepTooltip
              point={hoveredTrail.point}
              step={hoveredTrail.step}
              index={hoveredTrail.index}
              cx={hoveredTrail.cx}
              cy={hoveredTrail.cy}
              plot={hoveredTrail.plot}
              xLabel={xLabel}
              yLabel={yLabel}
              formatX={formatX}
              formatY={formatY}
            />
          )}
        </div>
        {unnamed.length > 0 && unnamed.length <= MAX_WRITTEN && (
          <ul data-slot="scatter-unnamed" className="mt-2 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
            {unnamed.map((point) => (
              <li key={keyOf(point)}>
                <span className="font-medium text-foreground">{point.name}</span>{" "}
                <span className="tabular-nums">
                  {formatX(point.x)}, {point.y === null ? "—" : formatY(point.y)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {footer && <CardFooter className="flex-col items-start gap-2 text-sm">{footer}</CardFooter>}
    </Card>
  );
}

/** The hovered point's name, then its rows. Recharts passes the hovered point in as payload. */
function PointTooltip<T extends ScatterPoint>({
  active,
  payload,
  details,
}: {
  active?: boolean | undefined;
  payload?: readonly { payload?: T | undefined }[] | undefined;
  details: (point: T) => readonly ScatterDetail[];
}) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;
  return (
    <div className="grid min-w-32 gap-1.5 border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground">
      <span className="font-medium">{point.name}</span>
      {details(point).map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4">
          <span className="text-muted-foreground">{label}</span>
          <span className="font-mono font-medium text-foreground tabular-nums">{value}</span>
        </div>
      ))}
    </div>
  );
}

interface DotProps {
  /** From Recharts: the dot's pixel position, its point, and the ids its touch handling finds the dot by. */
  cx?: number | undefined;
  cy?: number | undefined;
  payload?: ScatterPoint | undefined;
  index?: number | undefined;
  "data-recharts-item-id"?: string | undefined;
}

/** One point's dot. A ring marks the selected one; with onSelect it is a button Tab and the arrow keys reach. */
function Dot({ cx, cy, payload, index, "data-recharts-item-id": itemId }: DotProps) {
  const ctx = useContext(DotContext);
  if (!ctx || cx === undefined || cy === undefined || !payload) return null;
  const {
    selectedKey,
    activeKey,
    focusKey,
    describe,
    onSelect,
    onHoverEnter,
    onHoverLeave,
    onKeyDown,
    radiusOf,
    colorOf,
    sized,
  } = ctx;
  const key = keyOf(payload);
  const isSelected = key === selectedKey;
  const dimmed = activeKey !== null && key !== activeKey;
  const color = colorOf(payload);
  const r = radiusOf(payload) + (isSelected ? 2 : 0);
  const dot = (
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill={color}
      fillOpacity={sized ? SIZED_FILL : 1}
      opacity={dimmed ? 0.35 : 1}
      stroke={isSelected ? "var(--foreground)" : sized ? color : "var(--card)"}
      strokeWidth={isSelected ? 2 : EDGE}
      data-slot="scatter-point"
      data-key={key}
      data-selected={isSelected || undefined}
      data-dimmed={dimmed || undefined}
      // Recharts' touch handling finds the dot under a finger by these two.
      data-recharts-item-id={itemId}
      data-recharts-item-index={index}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? (key === focusKey ? 0 : -1) : undefined}
      aria-label={describe(payload)}
      aria-pressed={onSelect ? isSelected : undefined}
      className={onSelect ? "cursor-pointer" : undefined}
      onMouseEnter={onHoverEnter ? () => onHoverEnter(key) : undefined}
      onMouseLeave={onHoverLeave ? () => onHoverLeave(key) : undefined}
      onKeyDown={(event) => onKeyDown(event, payload)}
      onClick={(event) => {
        if (!onSelect) return;
        event.stopPropagation();
        onSelect(isSelected ? null : payload);
      }}
    />
  );
  if (!sized) return dot;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + EDGE / 2 + RING / 2} fill="none" stroke="var(--card)" strokeWidth={RING} />
      {dot}
    </g>
  );
}

/** The most points written out under the plot: past these the list says less than the cloud above it does. */
const MAX_WRITTEN = 12;

// Constant element so <Scatter>'s shape prop stays reference-equal across hover/selection renders and Recharts does not
// bump animationId and remount every <circle> under the pointer (which drops mouseleave in Safari).
const DOT_SHAPE = <Dot />;
const EMPTY_TOOLTIP = () => null;

/** The labels' type: text-xs at a medium weight, measured in the page's face. */
function labelType(): LabelType {
  const size = textXs();
  return { size, measure: (text) => textWidth(text, { size, weight: 500 }) };
}

/** The leading points' names, placed from the axes' scales once the chart has laid them out. */

/** Where the quadrants' split lines cross, in pixels, once the axes are laid out. */
function useSplit(quadrants: ScatterQuadrants | undefined) {
  const x = useXAxisScale();
  const y = useYAxisScale();
  return quadrants && x && y ? { x: Number(x(quadrants.x)), y: Number(y(quadrants.y)) } : null;
}

/** Subtle surface washes behind the grid for each quadrant that specifies a tone. */
const QuadrantWashes = memo(function QuadrantWashes({ quadrants }: { quadrants: ScatterQuadrants }) {
  const plot = usePlotArea();
  const split = useSplit(quadrants);
  if (!plot || !quadrants.tones) return null;
  const rects = quadrantRects(plot, split, quadrants.tones);
  if (!rects.length) return null;
  return (
    <ZIndexLayer zIndex={DefaultZIndexes.grid - 10}>
      <g data-slot="scatter-quadrant-washes" pointerEvents="none">
        {rects.map(({ quadrant, tone, x, y, width, height }) => (
          <rect
            key={quadrant}
            data-slot="scatter-quadrant-wash"
            data-quadrant={quadrant}
            data-tone={tone}
            x={x}
            y={y}
            width={width}
            height={height}
            fill={TONE_WASH[tone]}
          />
        ))}
      </g>
    </ZIndexLayer>
  );
});

/** Tooltip anchored inside the plot when hovering or tapping an individual trail stop. */
function TrailStepTooltip<T extends ScatterPoint>({
  point,
  step,
  index,
  cx,
  cy,
  plot,
  xLabel,
  yLabel,
  formatX,
  formatY,
}: {
  point: T;
  step: ScatterTrailStep;
  index: number;
  cx: number;
  cy: number;
  plot: Box;
  xLabel: string;
  yLabel: string;
  formatX: (value: number) => string;
  formatY: (value: number) => string;
}) {
  const tipRef = useRef<HTMLDivElement | null>(null);
  const [tipSize, setTipSize] = useState({ width: 176, height: 80 });
  useLayoutEffect(() => {
    const el = tipRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (w > 0 && h > 0)
        setTipSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const margin = 4;
  const gap = 12;
  const maxLeft = Math.max(plot.x + margin, plot.x + plot.width - tipSize.width - margin);
  const left = Math.max(plot.x + margin, Math.min(maxLeft, cx - tipSize.width / 2));
  const fitsAbove = cy - gap - tipSize.height >= plot.y + margin;
  const top = fitsAbove
    ? cy - gap - tipSize.height
    : Math.min(plot.y + plot.height - tipSize.height - margin, cy + gap);
  const stopName = step.label ?? `Stop ${index + 1}`;
  return (
    <div
      ref={tipRef}
      data-slot="scatter-trail-tooltip"
      className="pointer-events-none absolute grid min-w-36 gap-1.5 border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground"
      style={{ left, top }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{point.name}</span>
        <span className="text-muted-foreground">{stopName}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">{xLabel}</span>
        <span className="font-mono font-medium text-foreground tabular-nums">{formatX(step.x)}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">{yLabel}</span>
        <span className="font-mono font-medium text-foreground tabular-nums">{formatY(step.y)}</span>
      </div>
    </div>
  );
}

/** Connected multi-period trajectories with progressive trail dots leading into each point's head. */
function PointTrails<T extends ScatterPoint>({
  points,
  trails,
  split,
  activeKey,
  activeTrail,
  xLabel,
  yLabel,
  formatX,
  formatY,
  onHoverStepEnter,
  onHoverStepLeave,
  onSelectStep,
}: {
  points: readonly T[];
  trails: ReadonlyMap<string, ScatterTrailStep[]>;
  split: ScatterQuadrants | undefined;
  activeKey: string | null;
  activeTrail: { key: string; index: number } | null;
  xLabel: string;
  yLabel: string;
  formatX: (value: number) => string;
  formatY: (value: number) => string;
  onHoverStepEnter: (hovered: HoveredTrail<T>) => void;
  onHoverStepLeave: (key: string, index: number) => void;
  onSelectStep: (selection: HoveredTrail<T>) => void;
}) {
  const x = useXAxisScale();
  const y = useYAxisScale();
  const plot = usePlotArea();
  if (!x || !y || !plot) return null;
  // Keep interactive trail <g> nodes in points' fixed DOM order: moving a hovered SVG node in the DOM drops mouseleave
  // in Safari/WebKit. The active trail paints on top in a separate non-interactive overlay layer below.
  const resolved = points.flatMap((point) => {
    const key = keyOf(point);
    const steps = trails.get(key);
    if (!steps || steps.length < 2) return [];
    const coords = steps.map((step) => ({ step, cx: Number(x(step.x)), cy: Number(y(step.y)) }));
    if (coords.some(({ cx, cy }) => !Number.isFinite(cx) || !Number.isFinite(cy))) return [];
    return [{ point, key, coords, color: pointColor(point, split) }];
  });
  const highlighted = activeKey ? resolved.find(({ key }) => key === activeKey) : undefined;
  return (
    <ZIndexLayer zIndex={DefaultZIndexes.scatter - 10}>
      <g data-slot="scatter-trails">
        {resolved.map(({ point, key, coords, color }) => {
          const focused = activeKey === key;
          const dimmed = activeKey !== null && !focused;
          const prior = coords.slice(0, -1);
          return (
            <g
              key={key}
              data-slot="scatter-trail"
              data-key={key}
              data-dimmed={dimmed || undefined}
              opacity={dimmed ? 0.18 : 1}
            >
              <polyline
                pointerEvents="none"
                opacity={focused ? 0 : undefined}
                fill="none"
                stroke={color}
                strokeWidth={1.5}
                strokeOpacity={0.7}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={coords.map(({ cx, cy }) => `${cx},${cy}`).join(" ")}
              />
              {prior.map(({ step, cx, cy }, index) => {
                const progress = (index + 1) / (prior.length + 1);
                const baseR = 1.75 + progress * 1.5;
                const isActiveStep = activeTrail?.key === key && activeTrail.index === index;
                const stopName = step.label ?? `Stop ${index + 1}`;
                const target = { point, step, index, cx, cy, plot };
                return (
                  <g
                    // Step index within one point's chronological trail is stable.
                    // oxlint-disable-next-line react/no-array-index-key
                    key={index}
                    data-slot="scatter-trail-stop"
                    data-key={key}
                    data-step={index}
                    role="button"
                    tabIndex={-1}
                    aria-label={`${point.name}, ${stopName}, ${xLabel} ${formatX(step.x)}, ${yLabel} ${formatY(step.y)}`}
                    className="cursor-pointer"
                    onMouseEnter={() => onHoverStepEnter(target)}
                    onMouseLeave={() => onHoverStepLeave(key, index)}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectStep(target);
                    }}
                  >
                    <circle cx={cx} cy={cy} r={7} fill="transparent" />
                    <circle
                      data-slot="scatter-trail-dot"
                      data-key={key}
                      data-step={index}
                      data-active={isActiveStep || undefined}
                      opacity={focused ? 0 : undefined}
                      cx={cx}
                      cy={cy}
                      r={isActiveStep ? Math.max(4, baseR + 1.5) : baseR}
                      fill={color}
                      fillOpacity={isActiveStep ? 1 : 0.35 + progress * 0.45}
                      stroke={isActiveStep ? "var(--foreground)" : "var(--card)"}
                      strokeWidth={isActiveStep ? 1.5 : 0.75}
                    />
                  </g>
                );
              })}
            </g>
          );
        })}
      </g>
      {highlighted && (
        <g data-slot="scatter-trail-highlight" data-key={highlighted.key} pointerEvents="none">
          <polyline
            fill="none"
            stroke={highlighted.color}
            strokeWidth={2.25}
            strokeOpacity={1}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={highlighted.coords.map(({ cx, cy }) => `${cx},${cy}`).join(" ")}
          />
          {highlighted.coords.slice(0, -1).map(({ cx, cy }, index, prior) => {
            const progress = (index + 1) / (prior.length + 1);
            const baseR = 1.75 + progress * 1.5;
            const isActiveStep = activeTrail?.key === highlighted.key && activeTrail.index === index;
            return (
              <circle
                // Step index within one point's chronological trail is stable.
                // oxlint-disable-next-line react/no-array-index-key
                key={index}
                cx={cx}
                cy={cy}
                r={isActiveStep ? Math.max(4, baseR + 1.5) : baseR}
                fill={highlighted.color}
                fillOpacity={isActiveStep ? 1 : 0.5 + progress * 0.45}
                stroke={isActiveStep ? "var(--foreground)" : "var(--card)"}
                strokeWidth={isActiveStep ? 1.5 : 0.75}
              />
            );
          })}
        </g>
      )}
    </ZIndexLayer>
  );
}

/** The quadrants' names, muted, in the plot's corners. */
const QuadrantNames = memo(function QuadrantNames({
  quadrants,
  fontVersion,
}: {
  quadrants: ScatterQuadrants;
  fontVersion: string;
}) {
  void fontVersion;
  const plot = usePlotArea();
  const split = useSplit(quadrants);
  if (!plot) return null;
  // Above the dots, as the points' names are: a big dot in a corner would otherwise hide the corner's name.
  return (
    <ZIndexLayer zIndex={DefaultZIndexes.label}>
      <g data-slot="scatter-quadrant-names" pointerEvents="none">
        {corners(plot, quadrants.labels, split, labelType()).map(({ key, lines, x, y, line }) => (
          <text
            key={key}
            x={x}
            y={y}
            className="fill-muted-foreground stroke-card text-xs font-medium"
            style={{ paintOrder: "stroke" }}
            strokeWidth={3}
            strokeLinejoin="round"
          >
            {lines.map((text, index) => (
              <tspan key={text} x={x} dy={index === 0 ? 0 : line}>
                {text}
              </tspan>
            ))}
          </text>
        ))}
      </g>
    </ZIndexLayer>
  );
});

const PointLabels = memo(function PointLabels({
  points,
  trails,
  limit,
  radiusOf,
  quadrants,
  onUnnamed,
  fontVersion,
}: {
  points: readonly ScatterPoint[];
  trails: ReadonlyMap<string, ScatterTrailStep[]>;
  limit: number;
  radiusOf: (point: ScatterPoint) => number;
  quadrants: ScatterQuadrants | undefined;
  /** The keys of the points left with no name, joined by newlines, each time they change. */
  onUnnamed: (keys: string) => void;
  fontVersion: string;
}) {
  void fontVersion;
  const x = useXAxisScale();
  const y = useYAxisScale();
  const plot = usePlotArea();
  const split = useSplit(quadrants);
  const type = labelType();
  const candidates =
    x && y
      ? points.map((p) => ({
          key: keyOf(p),
          text: p.name,
          cx: Number(x(p.x)),
          cy: Number(y(p.y)),
          r: radiusOf(p) + EDGE,
        }))
      : [];
  // Each trail runs from step to step and on to its dot, which a name must not be struck through by.
  const lines = candidates.flatMap(({ key, cx, cy }) => {
    const steps = (trails.get(key) ?? []).map((step) => [Number(x?.(step.x)), Number(y?.(step.y))] as const);
    const path = [...steps, [cx, cy] as const];
    return path.slice(1).map(([x1, y1], i) => [path[i]?.[0] ?? x1, path[i]?.[1] ?? y1, x1, y1] as const);
  });
  const placed =
    plot && limit > 0
      ? placeLabels(
          candidates,
          plot,
          limit,
          type,
          corners(plot, quadrants?.labels, split, type).map(({ box }) => box),
          lines,
        )
      : [];
  const named = new Set(placed.map(({ key }) => key));
  // A page that sets how many names to draw has said the rest go unnamed.
  const unnamed =
    plot && limit === Number.POSITIVE_INFINITY
      ? candidates.flatMap(({ key }) => (named.has(key) ? [] : [key])).join("\n")
      : "";
  useLayoutEffect(() => onUnnamed(unnamed), [unnamed, onUnnamed]);
  if (placed.length === 0) return null;
  // Recharts draws dots in a layer of their own; the names go in the label layer above it.
  return (
    <ZIndexLayer zIndex={DefaultZIndexes.label}>
      <g data-slot="scatter-labels" pointerEvents="none">
        {placed.map((label) => (
          <text
            key={label.key}
            x={label.x}
            y={label.y}
            // A halo in the card's colour keeps a name readable across the grid and the dots it passes.
            className="fill-foreground stroke-card text-xs font-medium"
            style={{ paintOrder: "stroke" }}
            strokeWidth={3}
            strokeLinejoin="round"
          >
            {label.text}
          </text>
        ))}
      </g>
    </ZIndexLayer>
  );
});
