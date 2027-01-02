import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@siyahi/ui/components/ui/card";
import { spread } from "@siyahi/ui/components/siyahi/slope-chart";
import type { ChartColor } from "@siyahi/ui/lib/chart-series";
import { fit, textWidth, textXs } from "@siyahi/ui/lib/fit-text";
import { flowLayout, type FlowItem, type FlowNode } from "@siyahi/ui/lib/flow";
import { useFormat } from "@siyahi/ui/lib/format";
import { keepAmounts } from "@siyahi/ui/lib/keep-amounts";
import { useElementWidth } from "@siyahi/ui/lib/use-element-width";
import { fontLoads, useRenderWhenFontsLoad } from "@siyahi/ui/lib/use-render-when-fonts-load";

export type { FlowItem } from "@siyahi/ui/lib/flow";

export interface FlowChartCardProps {
  title: ReactNode;
  description?: ReactNode;
  /** A range or mode toggle in the card's toolbar. */
  action?: ReactNode;
  /** The amounts, in any order; the chart puts the largest source and target on top. */
  items: readonly FlowItem[];
  /** Names the sum of every amount, shown while nothing is picked, such as "Bought in all". */
  totalLabel: string;
  /**
   * A source's colour by its name, for sources that have one elsewhere on the page. The rest take the chart slots in
   * the order `items` names them, and grey past the fifth.
   */
  colors?: Readonly<Record<string, ChartColor>> | undefined;
  /** Writes an amount; the locale's whole money by default. */
  valueFormatter?: ((value: number) => string) | undefined;
  /** Of the bands, in pixels. By default it follows the longer column: 56px a name, 200px at least. */
  height?: number | undefined;
  footer?: ReactNode;
}

/** What the reader is looking at: one band, everything from a source, or everything to a target. */
interface FlowPick {
  from?: string | undefined;
  to?: string | undefined;
}

const SLOTS: readonly ChartColor[] = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];
const GAP = 16;
const NODE = 8;
/** A name over its amount: two lines of text-xs. */
const LABEL = 32;
const LABEL_GAP = 8;

// The theme sets figures in tabular digits, which a canvas cannot measure: every digit as wide as a zero stands for
// them, or a label such as "₹15.3L · 33%" ran a pixel past the chart's edge.
const labelWidth = (text: string) => textWidth(text.replaceAll(/\d/g, "0"));

const same = (a: FlowPick | null, b: FlowPick) => a !== null && a.from === b.from && a.to === b.to;
const covers = (pick: FlowPick, band: FlowItem) =>
  (pick.from === undefined || pick.from === band.from) && (pick.to === undefined || pick.to === band.to);

/**
 * Where money, orders or people went: a band from each source on the left to each target on the right, as thick as its
 * amount. Pointing at a band or a name, or tapping it, writes its amount over the chart and fades the rest, so a phone
 * reads every figure without a tooltip.
 */
export function FlowChartCard({
  title,
  description,
  action,
  items,
  totalLabel,
  colors,
  valueFormatter,
  height: fixedHeight,
  footer,
}: FlowChartCardProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const [picked, setPicked] = useState<FlowPick | null>(null);
  const [hovered, setHovered] = useState<FlowPick | null>(null);
  const [focused, setFocused] = useState(0);
  const { money, pct } = useFormat();
  const format = valueFormatter ?? money;
  const { total, sources, targets, bands, height } = useMemo(() => {
    const names = (side: "from" | "to") => new Set(items.map((item) => item[side])).size;
    const tall = fixedHeight ?? Math.max(200, 56 * Math.max(names("from"), names("to")));
    return { ...flowLayout(items, tall, GAP), height: tall };
  }, [items, fixedHeight]);
  const sourceColorMap = useMemo(() => {
    const map = new Map<string, ChartColor>();
    let slot = 0;
    for (const { from } of items) {
      if (map.has(from)) continue;
      map.set(from, colors?.[from] ?? SLOTS[slot] ?? "var(--muted-foreground)");
      slot += 1;
    }
    return map;
  }, [items, colors]);
  const colorOf = (name: string): ChartColor => sourceColorMap.get(name) ?? "var(--muted-foreground)";

  // Measure column rooms and fit node labels only when data, formatters, width, or fonts change — never on hover.
  const fontVersion = `${fontLoads()}:${textXs()}`;
  const { leftRoom, rightRoom, sourceMiddles, targetMiddles, sourceLabels, targetLabels } = useMemo(() => {
    const columnWidth = (texts: readonly string[]) => {
      let widest = fontVersion ? 0 : -1;
      for (const text of texts) widest = Math.max(widest, labelWidth(text));
      return Math.min(Math.ceil(widest) + LABEL_GAP, Math.floor(width * 0.38));
    };
    const sourceNotes = sources.map((node) => format(node.value));
    const targetNotes = targets.map((node) => `${format(node.value)} · ${pct(node.value / total, 0)}`);
    const nextLeftRoom = columnWidth(sources.flatMap((node, i) => [node.name, sourceNotes[i]!]));
    const nextRightRoom = columnWidth(targets.flatMap((node, i) => [node.name, targetNotes[i]!]));
    const spreadNodes = (nodes: readonly FlowNode[]) =>
      spread(
        nodes.map(({ y, height: tall }) => y + tall / 2),
        LABEL,
        LABEL / 2,
        height - LABEL / 2,
      );
    return {
      leftRoom: nextLeftRoom,
      rightRoom: nextRightRoom,
      sourceMiddles: spreadNodes(sources),
      targetMiddles: spreadNodes(targets),
      sourceLabels: sources.map((node, i) => ({
        name: fit(node.name, nextLeftRoom - LABEL_GAP),
        note: fit(sourceNotes[i]!, nextLeftRoom - LABEL_GAP),
      })),
      targetLabels: targets.map((node, i) => ({
        name: fit(node.name, nextRightRoom - LABEL_GAP),
        note: fit(targetNotes[i]!, nextRightRoom - LABEL_GAP),
      })),
    };
  }, [sources, targets, total, width, height, format, pct, fontVersion]);

  useRenderWhenFontsLoad(() => `${leftRoom},${rightRoom}`);
  const left = leftRoom + NODE;
  const right = width - rightRoom - NODE;

  // A pick the page's new items no longer hold is dropped.
  const held = [hovered, picked].find((pick) => pick && bands.some((band) => covers(pick, band))) ?? null;
  const amount = held ? bands.filter((band) => covers(held, band)).reduce((sum, { value }) => sum + value, 0) : total;
  const name = (pick: FlowPick) => [pick.from, pick.to].filter((part) => part !== undefined).join(" → ");
  const spoken = (pick: FlowPick, value: number) =>
    `${[pick.from && `from ${pick.from}`, pick.to && `to ${pick.to}`].filter(Boolean).join(" ")}, ${format(value)}`;

  const picks: FlowPick[] = [
    ...sources.map(({ name: from }) => ({ from })),
    ...bands.map(({ from, to }) => ({ from, to })),
    ...targets.map(({ name: to }) => ({ to })),
  ];
  // One stop for the Tab key; the arrows walk the sources, the bands, then the targets.
  const stop = Math.min(focused, picks.length - 1);
  const onKeyDown = (event: KeyboardEvent, index: number, pick: FlowPick) => {
    const last = picks.length - 1;
    let next: number;
    switch (event.key) {
      case "Enter":
      case " ":
        event.preventDefault();
        setPicked(same(picked, pick) ? null : pick);
        return;
      case "Escape":
        setPicked(null);
        return;
      case "ArrowRight":
      case "ArrowDown":
        next = index === last ? 0 : index + 1;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        next = index === 0 ? last : index - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    setFocused(next);
    svgRef.current?.querySelectorAll<SVGElement>("[data-flow-mark]")[next]?.focus();
  };
  const mark = (index: number, pick: FlowPick, value: number) => ({
    "data-flow-mark": "",
    // A tap focuses a mark too, and the browser would box a band's whole extent; the theme draws the keyboard's focus.
    className: "outline-none",
    role: "button",
    tabIndex: index === stop ? 0 : -1,
    "aria-label": spoken(pick, value),
    "aria-pressed": same(picked, pick),
    onFocus: () => setFocused(index),
    onKeyDown: (event: KeyboardEvent) => onKeyDown(event, index, pick),
  });
  // Hover is a mouse's: a tap fires pointerenter too, and would leave its mark hovered after the finger lifts.
  const pointer = (pick: FlowPick) => ({
    onPointerEnter: (event: { pointerType: string }) => event.pointerType === "mouse" && setHovered(pick),
    onPointerLeave: () => setHovered(null),
    onClick: () => setPicked(same(picked, pick) ? null : pick),
  });

  const column = (nodes: readonly FlowNode[], side: "from" | "to", first: number) => {
    const isSource = side === "from";
    const middles = isSource ? sourceMiddles : targetMiddles;
    const fittedLabels = isSource ? sourceLabels : targetLabels;
    const room = isSource ? leftRoom : rightRoom;
    const textX = isSource ? leftRoom - LABEL_GAP : right + NODE + LABEL_GAP;
    return nodes.map((node, index) => {
      const pick: FlowPick = isSource ? { from: node.name } : { to: node.name };
      const middle = middles[index] ?? 0;
      const fitted = fittedLabels[index];
      // Beside a pick the other names turn muted, never fainter: they are still read.
      const quiet = held !== null && !bands.some((band) => band[side] === node.name && covers(held, band));
      return (
        <g key={node.name} data-slot={isSource ? "flow-source" : "flow-target"} {...pointer(pick)}>
          <title>{node.name}</title>
          {/* The name takes the tap as well as its 8px bar does. */}
          <rect
            x={isSource ? 0 : right + NODE}
            y={middle - LABEL / 2}
            width={room}
            height={LABEL}
            fill="none"
            pointerEvents="all"
          />
          <rect
            {...mark(first + index, pick, node.value)}
            x={isSource ? leftRoom : right}
            y={node.y}
            width={NODE}
            height={Math.max(1, node.height)}
            style={{ fill: isSource ? colorOf(node.name) : "var(--muted-foreground)" }}
          />
          <text x={textX} textAnchor={isSource ? "end" : "start"} aria-hidden="true">
            <tspan x={textX} y={middle - 4} className={quiet ? "fill-muted-foreground" : "fill-foreground"}>
              {fitted?.name ?? node.name}
            </tspan>
            <tspan x={textX} y={middle + 12} className="fill-muted-foreground tabular-nums">
              {fitted?.note ?? ""}
            </tspan>
          </text>
        </g>
      );
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{keepAmounts(description)}</CardDescription>}
        {action && <CardAction className="flex flex-wrap items-center gap-x-3 gap-y-2">{action}</CardAction>}
      </CardHeader>
      <CardContent>
        <div ref={ref} data-slot="flow-chart" className="flex flex-col gap-3">
          {/* One line, whatever is picked, so the bands under it never move. */}
          <div data-slot="flow-readout" aria-live="polite" className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums">{format(amount)}</span>
            <span className="min-w-0 truncate text-sm text-muted-foreground">
              {held ? `${name(held)}, ${pct(amount / total, 0)}` : totalLabel}
            </span>
          </div>
          {bands.length > 0 && (
            <div style={{ height }}>
              {width > 0 && (
                <svg
                  ref={svgRef}
                  width={width}
                  height={height}
                  role="group"
                  aria-label="Amounts from each source to each target"
                  className="block text-xs"
                  onClick={(event) => event.target === event.currentTarget && setPicked(null)}
                >
                  {/* The marks stand in the order the arrow keys walk them. */}
                  {column(sources, "from", 0)}
                  {bands.map((band, index) => {
                    const { from, to, value, y0, y1 } = band;
                    const thick = Math.max(1, band.height);
                    const middle = (left + right) / 2;
                    const strength = held === null ? 0.5 : covers(held, band) ? 0.8 : 0.12;
                    return (
                      <path
                        key={`${from}\n${to}`}
                        data-slot="flow-band"
                        {...mark(sources.length + index, { from, to }, value)}
                        {...pointer({ from, to })}
                        d={`M${left},${y0}C${middle},${y0} ${middle},${y1} ${right},${y1}v${thick}C${middle},${y1 + thick} ${middle},${y0 + thick} ${left},${y0 + thick}Z`}
                        style={{ fill: colorOf(from), fillOpacity: strength }}
                      />
                    );
                  })}
                  {column(targets, "to", sources.length + bands.length)}
                </svg>
              )}
            </div>
          )}
        </div>
      </CardContent>
      {footer && <CardFooter className="flex-col items-start gap-2 text-sm">{footer}</CardFooter>}
    </Card>
  );
}
