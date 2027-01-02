import { memo, useEffect, useEffectEvent, useMemo, useState } from "react";
import { Button } from "@siyahi/ui/components/ui/button";
import { signed, useFormat } from "@siyahi/ui/lib/format";
import { cn } from "cn";
import { HEAT_STEPS, heat, heatFill, heatRange } from "@siyahi/ui/lib/heat";
import { textWidth, textXs } from "@siyahi/ui/lib/fit-text";
import { layout } from "@siyahi/ui/lib/treemap";
import { useElementWidth } from "@siyahi/ui/lib/use-element-width";
import { fontLoads, useRenderWhenFontsLoad } from "@siyahi/ui/lib/use-render-when-fonts-load";

export interface TreemapItem {
  name: string;
  /** Tile area, such as a city's sales. Zero, negative and non-finite weights draw no tile. */
  weight: number;
  /** Signed change as a fraction; sets the heat. `null` when unknown: a muted tile marked "—". */
  change: number | null;
  /** Unique key when names repeat, such as one city sold to online and in stores. Defaults to `name`. */
  key?: string | undefined;
  /** Tiles of one group, such as a region, sit together under the group's name, even a group of one. */
  group?: string | undefined;
}

export interface TreemapProps<T extends TreemapItem> {
  items: T[];
  height: number;
  /** ±range: the change, as a fraction, that takes the deepest heat step. Default 0.05 (±5%); a range that is not a positive number uses the default. */
  range?: number | undefined;
  /** Whether a rise is good news, the default, or bad, as for costs or debt: "bad" tints a rise red and a fall green. */
  rise?: "good" | "bad" | undefined;
  /**
   * Gets the item under a mouse, and null when it moves onto a group's name or leaves the map. A tap fires no hover:
   * on a touch screen it selects, so the page shows the tile in place rather than in a card at the finger.
   */
  onHover?: ((item: T | null) => void) | undefined;
  /** The selected item, matched by key, whose tile carries a ring. Pass back what onSelect gave. */
  selected?: T | null | undefined;
  /**
   * Gets the item whose tile is tapped or clicked, and null when the selected
   * tile is tapped again or a tap lands anywhere else. On a touch screen, which
   * has no hover, this is how a reader gets a tile's figures.
   */
  onSelect?: ((item: T | null) => void) | undefined;
}

/** Heat map of parts of a whole: area by weight, colour by signed change, optionally grouped; hand-drawn SVG. */
function TreemapInner<T extends TreemapItem>({
  items,
  height,
  range,
  rise = "good",
  onHover,
  selected,
  onSelect,
}: TreemapProps<T>) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const selectedKey = selected ? (selected.key ?? selected.name) : null;
  const { pct } = useFormat();
  // A tap on a tile is handled by the tile's own click; any other tap clears.
  const clearOutside = useEffectEvent((event: PointerEvent) => {
    const tile = event.target instanceof Element ? event.target.closest('[data-slot="treemap-tile"]') : null;
    if (!ref.current?.contains(tile)) onSelect?.(null);
  });
  useEffect(() => {
    if (selectedKey === null) return;
    const onPointerDown = (event: PointerEvent) => clearOutside(event);
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [selectedKey]);
  const { groups, tiles } = useMemo(() => layout(items, width, height), [items, width, height]);
  const focusKey = tiles.some(({ item }) => (item.key ?? item.name) === focusedKey)
    ? focusedKey
    : (tiles[0]?.item.key ?? tiles[0]?.item.name);
  useRenderWhenFontsLoad(() => `${textXs()}:${Math.round(textWidth("HDFCBANK", NAME))}`);
  const fontVersion = `${fontLoads()}:${textXs()}`;
  const { prepared, unlabelled } = useMemo(() => {
    const formatChange = (value: number | null) => (value === null ? "—" : signed(value, pct));
    const list = tiles.map((tile) => ({
      ...tile,
      key: tile.item.key ?? tile.item.name,
      size: width > 0 && fontVersion ? nameSize(tile.item.name, tile.width) : null,
      changeText: formatChange(tile.item.change),
    }));
    // Before the container is measured (width === 0, e.g. SSR or hidden), every tile has width 0 and is not yet
    // known to be too small to label; rendering SmallTiles then would shift everything below once width arrives.
    const small =
      width > 0
        ? list
            .filter(
              ({ width: wide, height: tall, size }) =>
                wide < MIN_LABEL_WIDTH || tall < TWO_LINE_HEIGHT || size === null,
            )
            .map(({ item, changeText }) => ({ item, changeText }))
        : [];
    return { prepared: list, unlabelled: small };
  }, [tiles, width, pct, fontVersion]);
  // Each label sits in a nested <svg>, which clips it to its tile or group row.
  return (
    <div ref={ref} data-slot="treemap">
      <svg
        width={width}
        height={height}
        role={onSelect ? "group" : "img"}
        aria-label="Treemap by weight and change"
        // Inline, the map would sit on the text baseline and leave a gap under it.
        className="block text-xs"
        onPointerLeave={(event) => event.pointerType === "mouse" && onHover?.(null)}
      >
        {groups.map(({ group, ...box }) => (
          <svg
            key={group}
            {...box}
            data-slot="treemap-group"
            onPointerEnter={(event) => event.pointerType === "mouse" && onHover?.(null)}
          >
            <rect width="100%" height="100%" fill="none" pointerEvents="all" />
            <title>{group}</title>
            {/* A name cut to "Co…" reads as a different word; a group too narrow for its name drops it to the tooltip. */}
            {textWidth(group, NAME) <= box.width - 4 && (
              <text x={2} y={12} className="fill-muted-foreground font-medium">
                {group}
              </text>
            )}
          </svg>
        ))}
        {prepared.map(({ item, key, size, changeText, ...box }, index) => {
          return (
            <svg
              key={key}
              {...box}
              data-slot="treemap-tile"
              data-selected={key === selectedKey || undefined}
              role={onSelect ? "button" : undefined}
              tabIndex={onSelect ? (key === focusKey ? 0 : -1) : undefined}
              aria-label={`${item.name}${item.group ? `, ${item.group}` : ""}, ${changeText}`}
              aria-pressed={onSelect ? key === selectedKey : undefined}
              onFocus={() => setFocusedKey(key)}
              onKeyDown={(event) => {
                if (!onSelect) return;
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(key === selectedKey ? null : item);
                } else if (event.key === "Escape") {
                  onSelect(null);
                } else {
                  let next: number;
                  switch (event.key) {
                    case "Home":
                      next = 0;
                      break;
                    case "End":
                      next = prepared.length - 1;
                      break;
                    case "ArrowRight":
                    case "ArrowDown":
                      next = (index + 1) % prepared.length;
                      break;
                    case "ArrowLeft":
                    case "ArrowUp":
                      next = (index + prepared.length - 1) % prepared.length;
                      break;
                    default:
                      return;
                  }
                  event.preventDefault();
                  const target = prepared[next];
                  if (target) setFocusedKey(target.key);
                  ref.current?.querySelectorAll<SVGSVGElement>('[data-slot="treemap-tile"]')[next]?.focus();
                }
              }}
              // Hover is a mouse's: a tap fires pointerenter too, which opened a page's hover card wherever the finger
              // landed. A tap selects, and the page shows the selection in place.
              onPointerEnter={(event) => event.pointerType === "mouse" && onHover?.(item)}
              onClick={() => onSelect?.(key === selectedKey ? null : item)}
            >
              <rect
                width="100%"
                height="100%"
                style={{ fill: heat(item.change !== null && rise === "bad" ? -item.change : item.change, range) }}
              />
              {key === selectedKey && (
                <rect
                  x={1}
                  y={1}
                  width={Math.max(0, box.width - 2)}
                  height={Math.max(0, box.height - 2)}
                  fill="none"
                  strokeWidth={2}
                  className="stroke-foreground"
                />
              )}
              {/* As a group's: a name cut to "BAJAJ…" could be any of three. Without room it goes under the map. */}
              {size && box.width >= MIN_LABEL_WIDTH && box.height >= MIN_LABEL_HEIGHT && (
                <text x={8} y={18} className={cn("fill-foreground", size)}>
                  <tspan className="font-medium">{item.name}</tspan>
                  {box.height >= TWO_LINE_HEIGHT && (
                    <tspan x={8} dy={16}>
                      {changeText}
                    </tspan>
                  )}
                </text>
              )}
            </svg>
          );
        })}
      </svg>
      {unlabelled.length > 0 && <SmallTiles items={unlabelled} />}
    </div>
  );
}

/** Heat map of parts of a whole: area by weight, colour by signed change, optionally grouped; hand-drawn SVG. */
export const Treemap = memo(TreemapInner) as typeof TreemapInner;

/** How a tile's and a group's name are set. */
const NAME = { weight: 500 } as const;

/** The larger of the two sizes a tile's whole name fits it at, 8px in from its left edge; null when neither does. */
function nameSize(name: string, width: number): "text-xs" | "text-2xs" | null {
  const room = width - 12;
  if (textWidth(name, NAME) <= room) return "text-xs";
  return textWidth(name, { ...NAME, size: (textXs() * 11) / 12 }) <= room ? "text-2xs" : null;
}

/** Up to this many small tiles are written out in a line; more take two ranked lists of `RANKED` each. */
const IN_A_LINE = 6;
const RANKED = 8;

/**
 * The tiles too small to hold their name and figure. A few run on in a line. A phone's map leaves most of an index
 * there, and forty names in a paragraph answer nothing, so those take what fell and what rose most, with the rest a
 * tap away.
 */
function SmallTiles({ items }: { items: readonly { item: TreemapItem; changeText: string }[] }) {
  const [all, setAll] = useState(false);
  const lists = useMemo(() => {
    if (items.length <= IN_A_LINE) return null;
    const ranked = items.toSorted((a, b) => (a.item.change ?? 0) - (b.item.change ?? 0));
    const fell = ranked.filter(({ item }) => (item.change ?? 0) < 0);
    const rose = ranked.filter(({ item }) => (item.change ?? 0) >= 0).toReversed();
    return [
      { title: "Fell most", items: fell },
      { title: "Rose most", items: rose },
    ].filter((list) => list.items.length > 0);
  }, [items]);
  if (!lists)
    return (
      // Not a <p>: the theme sets paragraphs in the prose face, and these are figures, set as the tiles' are.
      <div data-slot="treemap-unlabelled" className="mt-2 text-xs">
        <span className="text-muted-foreground">Too small to label: </span>
        {/* A tile's name and change stay on one line. */}
        {items.map(({ item, changeText }) => `${item.name}\u00a0${changeText}`).join(", ")}
      </div>
    );
  const hidden = lists.some((list) => list.items.length > RANKED);
  return (
    <div data-slot="treemap-unlabelled" className="mt-3 flex max-w-lg flex-col items-start gap-2 text-xs">
      <div className="grid w-full grid-cols-2 gap-x-6">
        {lists.map(({ title, items: tiles }) => (
          <div key={title}>
            <p className="pb-1 text-muted-foreground">{title}, too small to label</p>
            <ul>
              {(all ? tiles : tiles.slice(0, RANKED)).map(({ item, changeText }) => (
                <li key={item.key ?? item.name} className="flex justify-between gap-2 border-t py-1">
                  <span className="min-w-0 truncate">{item.name}</span>
                  <span className="tabular-nums">{changeText}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {hidden && (
        <Button variant="outline" size="sm" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${items.length}`}
        </Button>
      )}
    </div>
  );
}

// Painted with an SVG fill, as the tiles are, so a swatch and a tile of one step are the same colour.
// Below these a tile's text is a few clipped letters; its figures stay in the hover and the aria-label.
const MIN_LABEL_WIDTH = 56;
const MIN_LABEL_HEIGHT = 28;
const TWO_LINE_HEIGHT = 44;

function Swatch({ label, fill }: { label: string; fill: string }) {
  return (
    <svg data-slot="treemap-legend-swatch" className="h-3 flex-1">
      <title>{label}</title>
      <rect width="100%" height="100%" style={{ fill }} />
    </svg>
  );
}

export interface TreemapLegendProps {
  /** The Treemap's own range, so each swatch matches its tiles. */
  range?: number | undefined;
  /** The Treemap's own rise: with "bad" the red steps are the rises, and the legend says so. */
  rise?: "good" | "bad" | undefined;
  className?: string | undefined;
}

/** The Treemap's colour scale under the map: five steps of loss, no change, five steps of gain, deepest at the ends. */
export function TreemapLegend({ range, rise = "good", className }: TreemapLegendProps) {
  const { pct } = useFormat();
  const step = heatRange(range) / HEAT_STEPS;
  // Whole percentages print without a decimal; a step such as 1.2% keeps one.
  const digits = Number.isInteger(Math.round(step * 1e6) / 1e4) ? 0 : 1;
  const over = pct(step * (HEAT_STEPS - 1), digits);
  // Green is good news: a rise unless a rise is bad.
  const word = (side: "positive" | "negative") => ((side === "positive") === (rise === "good") ? "up" : "down");
  const swatch = (side: "positive" | "negative", n: number) => {
    const label =
      n === HEAT_STEPS
        ? `${word(side)} over ${over}`
        : `${word(side)} ${pct(step * (n - 1), digits)}–${pct(step * n, digits)}`;
    return <Swatch key={`${side}-${n}`} label={label} fill={heatFill(side, n)} />;
  };
  const steps = Array.from({ length: HEAT_STEPS }, (_, i) => i + 1);
  return (
    <div
      data-slot="treemap-legend"
      className={cn("flex w-full max-w-xs flex-col gap-1 text-xs text-muted-foreground", className)}
    >
      <div className="flex gap-0.5" aria-hidden="true">
        {steps.toReversed().map((n) => swatch("negative", n))}
        <Swatch label="no change, or unknown" fill={heat(null)} />
        {steps.map((n) => swatch("positive", n))}
      </div>
      <div className="flex justify-between gap-2 tabular-nums">
        <span>
          {word("negative")} over {over}
        </span>
        <span>{pct(step, digits)} a step</span>
        <span>
          {word("positive")} over {over}
        </span>
      </div>
      <p className="sr-only">
        Tile colours run in {HEAT_STEPS} steps of {pct(step, digits)} each way, deepest over {over}
        {rise === "bad" && ", a rise in red"}; a muted tile is no change or unknown.
      </p>
    </div>
  );
}
