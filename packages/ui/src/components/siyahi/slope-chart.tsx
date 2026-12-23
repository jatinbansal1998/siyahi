import { useMemo } from "react";
import { cn } from "cn";
import { fit, textWidth, textXs } from "@siyahi/ui/lib/fit-text";
import { useFormat } from "@siyahi/ui/lib/format";
import { useElementWidth } from "@siyahi/ui/lib/use-element-width";
import { fontLoads } from "@siyahi/ui/lib/use-render-when-fonts-load";

export interface SlopeItem {
  name: string;
  /** The value on the left: before, or the comparison such as an index's weight. */
  from: number;
  /** The value on the right: after, or our own figure. */
  to: number;
  /** Unique key when names repeat. Defaults to `name`. */
  key?: string | undefined;
}

export interface SlopeChartProps {
  /** An item whose from or to is not a finite number is not drawn: say on the page how many are left out. */
  items: readonly SlopeItem[];
  /** Heads the left side, such as "Nifty 50" or "2025". */
  fromLabel: string;
  /** Heads the right side, such as "Portfolio" or "2026". */
  toLabel: string;
  /** Keys (or names) of the items to draw in the accent colour; the rest stay grey. */
  highlighted?: readonly string[] | undefined;
  /** Writes each end's value; useFormat().pct by default. */
  valueFormatter?: ((value: number) => string) | undefined;
  className?: string | undefined;
}

const ROW = 18;
const TOP = 32;
const BOTTOM = 8;
const GAP = 12;
const NONE: readonly string[] = [];

/**
 * Pushes labels apart so none sits closer than `gap` to the next, keeping their order and staying inside [min, max]:
 * down from the top first, then back up from the bottom when the last one ran past it.
 */
export function spread(ys: readonly number[], gap: number, min: number, max: number): number[] {
  const order = ys.map((y, index) => ({ y, index })).toSorted((a, b) => a.y - b.y);
  let floor = min;
  for (const label of order) {
    label.y = Math.max(label.y, floor);
    floor = label.y + gap;
  }
  let ceiling = max;
  for (const label of order.toReversed()) {
    label.y = Math.min(label.y, ceiling);
    ceiling = label.y - gap;
  }
  const placed = Array.from({ length: ys.length }, () => 0);
  for (const { y, index } of order) placed[index] = y;
  return placed;
}

/**
 * Each item as a line from its value on the left to its value on the right, so rises, falls and crossings read at a
 * glance: allocation against a target, a weight against an index's, or one year against the next. Lines are grey and
 * the page picks the few to draw in the accent; names sit on the left, values at both ends, nudged apart when close.
 */
export function SlopeChart({
  items: given,
  fromLabel,
  toLabel,
  highlighted = NONE,
  valueFormatter,
  className,
}: SlopeChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const { pct } = useFormat();
  const fontVersion = `${fontLoads()}:${textXs()}`;
  const { items, height, low, high, fromTexts, toTexts, column, left, right, lefts, rights } = useMemo(() => {
    const format = valueFormatter ?? ((value: number) => pct(value));
    // An item without both values has no line to draw, and a NaN would throw every other line off the scale.
    const valid = given.filter(({ from, to }) => Number.isFinite(from) && Number.isFinite(to));
    // Room for about one and a half label rows per item, so labels can sit beside their own ends.
    const tall = TOP + Math.max(valid.length * ROW * 1.5, 180) + BOTTOM;
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const { from, to } of valid) {
      if (from < minVal) minVal = from;
      if (to < minVal) minVal = to;
      if (from > maxVal) maxVal = from;
      if (to > maxVal) maxVal = to;
    }
    const yOf = (value: number) =>
      maxVal === minVal
        ? (TOP + tall - BOTTOM) / 2
        : TOP + ((maxVal - value) / (maxVal - minVal)) * (tall - TOP - BOTTOM - ROW) + ROW / 2;
    const froms = valid.map(({ from }) => format(from));
    const tos = valid.map(({ to }) => format(to));
    let widestRight = fontVersion ? textWidth(toLabel) : 0;
    for (const text of tos) widestRight = Math.max(widestRight, textWidth(text));
    const col = Math.min(Math.ceil(widestRight * 1.1) + 8, Math.round(width * 0.4));
    const leftEdge = Math.min(Math.max(Math.round(width * 0.45), width - col - 96), 240);
    const rightEdge = width - col;
    return {
      items: valid,
      height: tall,
      low: minVal,
      high: maxVal,
      fromTexts: froms,
      toTexts: tos,
      column: col,
      left: leftEdge,
      right: rightEdge,
      lefts: spread(
        valid.map(({ from }) => yOf(from)),
        ROW,
        TOP + ROW / 2,
        tall - BOTTOM - ROW / 2,
      ),
      rights: spread(
        valid.map(({ to }) => yOf(to)),
        ROW,
        TOP + ROW / 2,
        tall - BOTTOM - ROW / 2,
      ),
    };
  }, [given, valueFormatter, pct, toLabel, width, fontVersion]);
  const y = (value: number) =>
    high === low
      ? (TOP + height - BOTTOM) / 2
      : TOP + ((high - value) / (high - low)) * (height - TOP - BOTTOM - ROW) + ROW / 2;
  const marked = new Set(highlighted);
  const isMarked = (item: SlopeItem) => marked.has(item.key ?? item.name);
  // Highlighted lines draw last, so no grey line crosses over them.
  const order = items
    .map((item, index) => ({ item, index }))
    .toSorted((a, b) => Number(isMarked(a.item)) - Number(isMarked(b.item)));
  return (
    <div ref={ref} data-slot="slope-chart" className={cn("w-full max-w-2xl", className)} style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          // The list below says the same in words; the lines only add the picture.
          aria-hidden="true"
          className="text-xs"
        >
          <text x={left} y={14} textAnchor="end" className="fill-muted-foreground font-medium">
            {fit(fromLabel, left)}
          </text>
          <text x={right} y={14} className="fill-muted-foreground font-medium">
            {fit(toLabel, column)}
          </text>
          {[left, right].map((x) => (
            <line key={x} x1={x} x2={x} y1={TOP - 6} y2={height - BOTTOM} className="stroke-border" />
          ))}
          {order.map(({ item, index }) => {
            const strong = isMarked(item);
            const ink = strong ? "var(--chart-1)" : "var(--muted-foreground)";
            const a = y(item.from);
            const b = y(item.to);
            const fromText = fromTexts[index] ?? "";
            const toText = toTexts[index] ?? "";
            return (
              <g key={item.key ?? item.name} data-slot="slope-chart-item" data-highlighted={strong || undefined}>
                <title>{`${item.name}: ${fromText} to ${toText}`}</title>
                {/* A card-coloured halo under a highlighted line keeps the grey lines it crosses from touching it:
                    the accent and the grey are under 2:1 apart, each 3:1 or more from the card. */}
                {strong && (
                  <line
                    x1={left + GAP}
                    y1={a}
                    x2={right - GAP}
                    y2={b}
                    stroke="var(--card)"
                    strokeWidth={6.5}
                    strokeLinecap="round"
                  />
                )}
                <line x1={left + GAP} y1={a} x2={right - GAP} y2={b} stroke={ink} strokeWidth={strong ? 2.5 : 1.5} />
                {[
                  [left + GAP, a],
                  [right - GAP, b],
                ].map(([cx, cy]) => (
                  <circle
                    key={cx}
                    cx={cx}
                    cy={cy}
                    r={strong ? 4 : 3}
                    fill={ink}
                    stroke={strong ? "var(--card)" : undefined}
                    strokeWidth={strong ? 2 : undefined}
                  />
                ))}
                <text
                  x={left - 4}
                  y={lefts[index]}
                  dominantBaseline="central"
                  textAnchor="end"
                  className={cn("tabular-nums", strong ? "fill-foreground font-medium" : "fill-muted-foreground")}
                >
                  {fit(item.name, left - 8 - textWidth(` ${fromText}`))} {fromText}
                </text>
                <text
                  x={right + 4}
                  y={rights[index]}
                  dominantBaseline="central"
                  className={cn("tabular-nums", strong ? "fill-foreground font-medium" : "fill-muted-foreground")}
                >
                  {toText}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <ul className="sr-only" aria-label={`${fromLabel} against ${toLabel}`}>
        {items.map((item, index) => (
          <li key={item.key ?? item.name}>
            {`${item.name}: ${fromLabel} ${fromTexts[index] ?? ""}, ${toLabel} ${toTexts[index] ?? ""}`}
          </li>
        ))}
      </ul>
    </div>
  );
}
