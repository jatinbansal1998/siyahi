import {
  ColorType,
  createChart,
  isBusinessDay,
  LineStyle,
  TickMarkType,
  type IChartApi,
  type Rgba,
  type Time,
} from "lightweight-charts";
import { dateTime } from "@siyahi/ui/lib/format";
import type { SiyahiLocale } from "@siyahi/ui/lib/locale";

/** A theme colour as the chart's element resolves it now, by token name or as a series names it: "var(--chart-1)". */
export type ThemeColor = (token: string) => string;

// Lightweight Charts parses colours through getComputedStyle, which keeps
// oklch() as oklch(); one reusable 1x1 canvas plus a colour cache turns any CSS colour into bytes.
const RGBA_CACHE_MAX = 512;
const rgbaCache = new Map<string, Rgba>();
let rgbaContext: CanvasRenderingContext2D | null | undefined;

function toRgba(color: string): Rgba | null {
  const cached = rgbaCache.get(color);
  if (cached) return cached;
  if (rgbaContext === undefined) {
    if (typeof document === "undefined") {
      rgbaContext = null;
    } else {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      rgbaContext = canvas.getContext("2d", { willReadFrequently: true });
    }
  }
  if (!rgbaContext) return null;
  rgbaContext.clearRect(0, 0, 1, 1);
  rgbaContext.fillStyle = color;
  rgbaContext.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = rgbaContext.getImageData(0, 0, 1, 1).data;
  const rgba: Rgba = [r, g, b, a / 255] as Rgba;
  if (rgbaCache.size >= RGBA_CACHE_MAX) {
    const oldest = rgbaCache.keys().next().value;
    if (oldest !== undefined) rgbaCache.delete(oldest);
  }
  rgbaCache.set(color, rgba);
  return rgba;
}

export interface ThemedChart {
  chart: IChartApi;
  /** Reads the theme and colours the chart and its series; call it after adding or changing series. */
  paint: () => void;
  remove: () => void;
}

/**
 * A Lightweight Charts chart in `element`, in the theme's colours. `paintSeries` colours the caller's series; it
 * runs on every `paint` and whenever the scheme changes, from the device or a host's data-theme.
 */
export function createThemedChart(
  element: HTMLElement,
  credit: boolean,
  paintSeries: (color: ThemeColor) => void,
): ThemedChart {
  const chart = createChart(element, {
    autoSize: true,
    layout: {
      attributionLogo: credit,
      colorParsers: [toRgba],
      background: { type: ColorType.Solid, color: "transparent" },
      panes: { enableResize: false },
    },
    // A tick at a pane's edge would be cut in half by the pane above or below.
    rightPriceScale: { borderVisible: false, entireTextOnly: true },
    leftPriceScale: { visible: false, borderVisible: false, entireTextOnly: true },
    // A card that resizes keeps the dates it showed, rather than the same bar width over other dates.
    // Panning stops at the first and last points, and the library then slides the date labels there in from the
    // plot's edges, which would cut them: "ec" for Dec.
    timeScale: { borderVisible: false, lockVisibleTimeRangeOnResize: true, fixLeftEdge: true, fixRightEdge: true },
    // A vertical swipe scrolls the page; a sideways one pans the chart.
    handleScroll: { vertTouchDrag: false },
    handleScale: { mouseWheel: false },
  });
  // The wheel scrolls the page past a chart until the reader clicks into it; then it zooms, until the pointer leaves.
  // A finger dragged up or down the plot scrolls the page as well, but on a price axis it stretches the scale, as
  // a mouse does there. The library has one option for both, read as the finger first moves, so each press sets it.
  const pressed = ({ clientX }: PointerEvent) => {
    const rect = element.getBoundingClientRect();
    const onPriceAxis =
      clientX >= rect.right - chart.priceScale("right").width() ||
      clientX <= rect.left + chart.priceScale("left").width();
    chart.applyOptions({ handleScale: { mouseWheel: true }, handleScroll: { vertTouchDrag: onPriceAxis } });
  };
  const wheelOff = () => chart.applyOptions({ handleScale: { mouseWheel: false } });
  element.addEventListener("pointerdown", pressed);
  element.addEventListener("pointerleave", wheelOff);
  // A canvas keeps the face it was drawn in, and the library keeps each label's width under its font's name; the
  // page's own face may load after the chart's first draw, changing the widths but not the name. So each load
  // redraws, under a name that a generic family added or dropped makes new, to no visible effect.
  let fontLoads = 0;
  const fontsLoaded = () => {
    fontLoads += 1;
    paint();
  };
  const paint = () => {
    const style = getComputedStyle(element);
    const color: ThemeColor = (token) => style.getPropertyValue(token.replace(/^var\((.+)\)$/, "$1")).trim();
    const border = color("--border");
    const muted = color("--muted-foreground");
    const crosshairLine = { color: muted, labelBackgroundColor: color("--foreground") };
    chart.applyOptions({
      layout: {
        textColor: muted,
        fontFamily: fontLoads % 2 ? `${style.fontFamily}, monospace` : style.fontFamily,
        fontSize: parseFloat(style.fontSize),
        panes: { separatorColor: border, separatorHoverColor: border },
      },
      // Gridlines are solid hairlines (DESIGN.md), so a dashed level reads apart from them.
      grid: { vertLines: { visible: false }, horzLines: { color: color("--grid"), style: LineStyle.Solid } },
      crosshair: { vertLine: crosshairLine, horzLine: crosshairLine },
    });
    paintSeries(color);
  };
  const scheme = matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", paint);
  document.fonts.addEventListener("loadingdone", fontsLoaded);
  const themeAttribute = new MutationObserver(paint);
  themeAttribute.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return {
    chart,
    paint,
    remove: () => {
      document.fonts.removeEventListener("loadingdone", fontsLoaded);
      element.removeEventListener("pointerdown", pressed);
      element.removeEventListener("pointerleave", wheelOff);
      scheme.removeEventListener("change", paint);
      themeAttribute.disconnect();
      chart.remove();
    },
  };
}

const TIME_PARSE_CACHE_MAX = 8192;
const timeParseCache = new Map<string, number>();

/** A chart time as seconds since 1970: a day ("2026-11-02", or the library's { year, month, day }) at its UTC midnight. */
export function timeSeconds(time: Time): number {
  if (typeof time === "number") return time;
  if (isBusinessDay(time)) return Date.UTC(time.year, time.month - 1, time.day) / 1000;
  let cached = timeParseCache.get(time);
  if (cached === undefined) {
    cached = Date.parse(time) / 1000;
    if (timeParseCache.size >= TIME_PARSE_CACHE_MAX) {
      const oldest = timeParseCache.keys().next().value;
      if (oldest !== undefined) timeParseCache.delete(oldest);
    }
    timeParseCache.set(time, cached);
  }
  return cached;
}

export interface TimedValue {
  time: Time;
  value?: number | null | undefined;
  close?: number | undefined;
}

/**
 * Percentage change from the first valued bar to the last valued bar within `[fromSeconds, toSeconds]` (inclusive).
 * Returns null when fewer than two valued bars sit in view, when the first value is not positive, or when any
 * visible value is negative (so net positions or return-from-zero series never show a misleading ratio).
 */
export function visibleRangeChange(data: readonly TimedValue[], fromSeconds: number, toSeconds: number): number | null {
  const n = data.length;
  if (n < 2) return null;
  // Binary search for the first point at or after fromSeconds, avoiding an O(N) Date.parse scan from index 0 on every frame.
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (timeSeconds(data[mid]!.time) < fromSeconds) lo = mid + 1;
    else hi = mid;
  }
  let first: number | null = null;
  let last: number | null = null;
  let count = 0;
  for (let i = lo; i < n; i += 1) {
    const point = data[i]!;
    if (timeSeconds(point.time) > toSeconds) break;
    const value = point.close ?? point.value;
    if (value === null || value === undefined || !Number.isFinite(value)) continue;
    if (value < 0) return null;
    if (first === null) first = value;
    last = value;
    count += 1;
  }
  if (count < 2 || first === null || last === null || first <= 0) return null;
  return (last - first) / first;
}

/**
 * How the time axis and the crosshair write a time. Days are written as dates; times given in seconds are moments,
 * written with their hour and minute in the locale's zone, as the library itself only knows UTC.
 */
export function timeLabels(locale: SiyahiLocale, intraday: boolean) {
  const timeZone = intraday ? locale.timeZone : "UTC";
  const format = (options: Intl.DateTimeFormatOptions) => (time: Time) =>
    dateTime(timeSeconds(time) * 1000, locale, { ...options, timeZone, hourCycle: "h23" });
  const day: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };
  const clock: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
  const ticks = {
    [TickMarkType.Year]: format({ year: "numeric" }),
    [TickMarkType.Month]: format({ month: "short" }),
    // The library drops a month's first day when it crowds the month before, then may label the next day in its
    // place, so a day carries its month: "3 Mar" where a bare "3" would stand for March.
    [TickMarkType.DayOfMonth]: format({ day: "numeric", month: "short" }),
    [TickMarkType.Time]: format(clock),
    [TickMarkType.TimeWithSeconds]: format({ ...clock, second: "2-digit" }),
  };
  return {
    crosshair: format(intraday ? { ...day, ...clock } : day),
    tick: (time: Time, type: TickMarkType) => ticks[type](time),
  };
}
