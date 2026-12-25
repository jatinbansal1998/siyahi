// Registry: @dashboardcn/distribution-bar
// Origin: https://dashboardcn.com/r/distribution-bar.json
// Licence: MIT, Copyright (c) 2026 dashboardcn contributors, https://github.com/NoahGdev/dashboardcn/blob/main/LICENSE
// Copied: 2026-10-22, sha256 9028368f1363732cef765dabad2eca3ba98b608f1e237123b09df701c41c8b5a
// Siyahi edit: a listed part's own line is its true share of the bar above, not stretched to the longest one listed.
// Siyahi edit: numbers follow the SiyahiProvider locale instead of
// dashboardcn's en-US lib/format, which is not copied.
// Siyahi edit: min and max fix the scale, for a budget or a capacity the
// segments do not fill: the rest of the track stays empty. A segment below
// zero stacks leftward from zero, so losses and gains can pull against each
// other on one bar. Segments sit at absolute positions instead of in a flex
// row, and a card-coloured edge parts them instead of the row's gap.
// Siyahi edit: markers draw a labelled line across the bar at a value, such
// as a limit; on a fixed scale the legend gives each segment's value, since a
// share of the total says little against a capacity.
// Siyahi edit: without min and max the bar runs from the negative segments'
// total to the positive ones', so a loss is never clipped off the left; a
// marker past either end is dropped, and markers at one value keep their own
// keys. A page's aria-label replaces the generated one on the bar. A label
// at either end aligns to that end, so it does not spill past the bar.
// Siyahi edit: highlighted fades every segment but one, and onHover reports
// the segment under the pointer, so a page can drive a readout from it.
// Siyahi edit: a segment is a tint inside a 1px full-colour edge, as every
// bar is (lib/chart-frame barFill), not a solid slab, and its legend swatch
// matches; a faded segment keeps the edge, so its extent still reads at 3:1,
// and fades only inside.
// Segments take a key for when names repeat, and chart tokens as colours.
// Siyahi edit: the track is square, not a pill, as every Siyahi box is.
// Siyahi edit: a part with room for its name and figure carries them, on a taller
// bar in a paler tint, as a key of like-coloured squares cannot say which part is
// which (eight funds in green and red). The legend keeps the parts too small for
// that, each over a line of its own length where they share a colour.
// Siyahi edit: every optional prop also takes undefined (`?: T | undefined`), so a
// page under exactOptionalPropertyTypes can write `prop: cond ? value : undefined`.
// Siyahi edit: memoize the default Intl.NumberFormat and segment label layout (keyed
// on font load generation) so hover highlight changes do not recreate formatters or
// re-measure labels, and transition colors only instead of animating layout geometry.
// Siyahi edit: import barFill from zero-dep lib/bar-fill instead of lib/chart-frame so
// DistributionBar does not pull Recharts into non-chart pages, and fall back to the slim bar
// with full list when like-coloured parts would leave more than half the bar as empty boxes.
import * as React from "react"

import { cn } from "@siyahi/ui/lib/utils"
import { useLocale } from "@siyahi/ui/components/siyahi/siyahi-provider"
import type { ChartColor } from "@siyahi/ui/lib/chart-series"
import { barFill } from "@siyahi/ui/lib/bar-fill"
import { textWidth, textXs, wrap } from "@siyahi/ui/lib/fit-text"
import { useElementWidth } from "@siyahi/ui/lib/use-element-width"
import { fontLoads, useRenderWhenFontsLoad } from "@siyahi/ui/lib/use-render-when-fonts-load"
import { pct } from "@siyahi/ui/lib/format"

export interface DistributionSegment {
  name: string
  value: number
  /** Defaults to chart-1 through chart-5 in order; var(--muted) for space that is free. */
  color?: ChartColor | "var(--muted)" | undefined
  /** Stable key when names can repeat. */
  key?: string | undefined
}

export interface DistributionMarker {
  /** The value the line marks, on the bar's scale. */
  at: number
  label?: string | undefined
}

export interface DistributionBarProps extends Omit<React.ComponentProps<"div">, "onMouseLeave"> {
  segments: DistributionSegment[]
  valueFormatter?: ((value: number) => string) | undefined
  /** Names each part with its figure, on the part where it has room and under the bar where it does not. */
  showLegend?: boolean | undefined
  /** Show absolute values in the legend in addition to the share. */
  showValues?: boolean | undefined
  /** The value the bar's right end stands for. Defaults to the positive segments' total. */
  max?: number | undefined
  /**
   * The value the bar's left end stands for. Defaults to the negative segments' total, or 0 when there are none.
   * Above zero, segments (which start at zero) fall off the bar.
   */
  min?: number | undefined
  markers?: DistributionMarker[] | undefined
  /** The key (or name) of the one segment to keep solid; the rest fade. */
  highlighted?: string | null | undefined
  /** Called with the segment under the pointer, and null when it leaves the bar. */
  onHover?: ((segment: DistributionSegment | null) => void) | undefined
}

const defaultColors = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const

/** A named part's text: 12px, up to two lines of name over one of figure, 6px in from its edges. */
const NAME = { size: 12, weight: 500 }
const FIGURE = { size: 12, weight: 600 }
const PART_PADDING = 14

/** The name's lines where they fit a part this wide with its figure under them, or undefined where they do not. */
function nameOn(name: string, figure: string, width: number): string[] | undefined {
  const room = width - PART_PADDING
  if (room <= 0 || textWidth(figure, FIGURE) > room) return undefined
  const lines = wrap(name, room, NAME)
  return lines.length <= 2 && lines.every((line) => textWidth(line, NAME) <= room) ? lines : undefined
}

function LegendEntry({
  segment,
  figure,
  swatch,
  children,
}: {
  segment: { name: string; color: string }
  figure: string
  swatch: boolean
  children?: React.ReactNode
}) {
  const text = (
    <>
      <span className="text-muted-foreground">{segment.name}</span>
      <span className="font-medium tabular-nums">{figure}</span>
      {children !== undefined ? (
        <span className="text-muted-foreground tabular-nums">({children})</span>
      ) : null}
    </>
  )
  if (!swatch) return <span className="flex items-baseline justify-between gap-3">{text}</span>
  return (
    <>
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-xs border"
        style={{ backgroundColor: barFill(segment.color), borderColor: segment.color }}
      />
      {text}
    </>
  )
}

const EMPTY_MARKERS: DistributionMarker[] = []

function DistributionBar({
  segments,
  valueFormatter,
  showLegend = true,
  showValues = false,
  max,
  min,
  markers = EMPTY_MARKERS,
  highlighted = null,
  onHover,
  className,
  "aria-label": ariaLabel,
  ...props
}: DistributionBarProps) {
  const locale = useLocale()
  const defaultFormatter = React.useMemo(
    () => new Intl.NumberFormat(locale.numberLocale, { notation: "compact", maximumFractionDigits: 1 }),
    [locale.numberLocale],
  )
  const format = React.useCallback(
    (value: number) => (valueFormatter ? valueFormatter(value) : defaultFormatter.format(value)),
    [valueFormatter, defaultFormatter],
  )
  const [track, trackWidth] = useElementWidth<HTMLDivElement>()
  useRenderWhenFontsLoad(() => (showLegend ? segments.map(({ name }) => textWidth(name, NAME)).join() : 0))
  const fontVersion = `${fontLoads()}:${textXs()}`

  const { bottom, span, shown, resolved, parts, named, listed, alike, figures, valueLabels } = React.useMemo(() => {
    void fontVersion
    const total = segments.reduce((sum, segment) => sum + Math.abs(segment.value), 0)
    const gains = segments.reduce((sum, segment) => sum + Math.max(segment.value, 0), 0)
    const losses = segments.reduce((sum, segment) => sum + Math.min(segment.value, 0), 0)
    const nextBottom = min ?? losses
    const top = max ?? gains
    const nextSpan = top - nextBottom || 1
    const pos = (value: number) => ((value - nextBottom) / nextSpan) * 100
    // A marker past either end has nowhere on the bar to go, as Recharts drops a reference line outside its domain.
    const nextShown = markers
      .filter((marker) => marker.at >= nextBottom && marker.at <= top)
      .map((marker, index) => ({ ...marker, key: `${marker.at}:${marker.label ?? ""}:${index}`, pos: pos(marker.at) }))
    let above = 0
    let below = 0
    const nextResolved = segments.map((segment, index) => {
      const key = segment.key ?? segment.name
      const size = Math.abs(segment.value)
      // Positive segments stack rightward from zero, negative ones leftward.
      const start = segment.value < 0 ? (below -= size) : (above += size) - size
      return {
        ...segment,
        key,
        color: segment.color ?? defaultColors[index % defaultColors.length],
        share: total > 0 ? size / total : 0,
        left: pos(start),
        width: (size / nextSpan) * 100,
      }
    })
    const nextFigures = new Map<string, string>()
    const nextValues = new Map<string, string>()
    for (const segment of nextResolved) {
      nextFigures.set(segment.key, max === undefined ? pct(segment.share, locale) : format(segment.value))
      if (showValues && max === undefined) nextValues.set(segment.key, format(segment.value))
    }
    const px = (share: number) => (share / 100) * trackWidth
    const fitted = nextResolved.map((segment) => {
      const fig = nextFigures.get(segment.key) ?? ""
      const lines = showLegend ? nameOn(segment.name, fig, px(segment.width)) : undefined
      const start = px(segment.left)
      const end = start + PART_PADDING + Math.max(0, ...(lines ?? []).map((line) => textWidth(line, NAME)))
      // A marker's line would run through the words.
      const crossed = nextShown.some((marker) => px(marker.pos) > start + 2 && px(marker.pos) < end)
      return { ...segment, lines: crossed ? undefined : lines }
    })
    // One name on a bar of eight says less than eight in the list: names go on the bar once they cover half of it,
    // and when unlisted parts share a colour, only if at least half the parts themselves fit (avoiding 3 labelled
    // boxes beside 5 identical blank boxes).
    const covered = fitted.reduce((sum, part) => sum + (part.lines ? part.width : 0), 0)
    const filled = fitted.reduce((sum, part) => sum + part.width, 0)
    const fittedCount = fitted.filter((part) => Boolean(part.lines)).length
    const unlistedCandidate = fitted.filter((part) => !part.lines)
    const unlistedAlike = new Set(unlistedCandidate.map((part) => part.color)).size < unlistedCandidate.length
    const nextNamed =
      covered > 0 && covered >= filled / 2 && (!unlistedAlike || fittedCount >= Math.ceil(fitted.length / 2))
    const nextParts = nextNamed ? fitted : fitted.map((part) => ({ ...part, lines: undefined }))
    const nextListed = nextParts.filter((part) => !part.lines)
    // Where the listed parts share colours, a swatch would not tell them apart: each stands over its own length instead.
    const nextAlike = new Set(nextListed.map((part) => part.color)).size < nextListed.length
    return {
      bottom: nextBottom,
      span: nextSpan,
      shown: nextShown,
      resolved: nextResolved,
      parts: nextParts,
      named: nextNamed,
      listed: nextListed,
      alike: nextAlike,
      figures: nextFigures,
      valueLabels: nextValues,
    }
  }, [segments, min, max, markers, locale, format, showValues, showLegend, trackWidth, fontVersion])
  const position = (value: number) => ((value - bottom) / span) * 100
  const figure = (segment: (typeof resolved)[number]) => figures.get(segment.key) ?? ""
  void listed

  return (
    <div
      data-slot="distribution-bar"
      className={cn("flex flex-col gap-3", className)}
      {...props}
    >
      <div className="relative">
        {shown.some((m) => m.label) ? (
          <div className="text-muted-foreground relative h-4 font-mono text-xs">
            {shown.map((marker) =>
              marker.label ? (
                <span
                  key={marker.key}
                  className={cn(
                    "absolute top-0 whitespace-nowrap",
                    // Centred on its line, except at the ends, where it aligns inward.
                    position(marker.at) <= 5
                      ? "translate-x-0"
                      : position(marker.at) >= 95
                        ? "-translate-x-full"
                        : "-translate-x-1/2"
                  )}
                  style={{ left: `${position(marker.at)}%` }}
                >
                  {marker.label}
                </span>
              ) : null
            )}
          </div>
        ) : null}
        <div
          ref={track}
          role="img"
          aria-label={
            ariaLabel ??
            resolved
              .map((segment) => `${segment.name} ${figure(segment)}`)
              .join(", ")
          }
          className={cn("bg-muted relative w-full overflow-hidden", named ? "h-15" : "h-2.5")}
          onMouseLeave={onHover ? () => onHover(null) : undefined}
        >
          {parts.map((segment) =>
            segment.width > 0 ? (
              <div
                key={segment.key}
                data-slot="distribution-segment"
                className="border-card absolute inset-y-0 overflow-hidden border-x transition-colors duration-150"
                style={{
                  left: `${segment.left}%`,
                  width: `${segment.width}%`,
                  backgroundColor:
                    highlighted !== null && highlighted !== segment.key
                      ? barFill(segment.color, true)
                      : named
                        ? `color-mix(in oklab, ${segment.color} var(--part-tint), var(--card))`
                        : barFill(segment.color),
                  boxShadow: `inset 0 0 0 1px ${segment.color}`,
                }}
                onMouseEnter={onHover ? () => onHover(segment) : undefined}
              >
                {segment.lines && (
                  <div className="flex flex-col px-1.5 py-1 text-xs leading-4">
                    {segment.lines.map((line) => (
                      <span key={line} className="font-medium whitespace-nowrap">
                        {line}
                      </span>
                    ))}
                    <span className="font-semibold whitespace-nowrap tabular-nums">{figure(segment)}</span>
                  </div>
                )}
              </div>
            ) : null
          )}
        </div>
        {shown.map((marker) => (
          <div
            key={marker.key}
            data-slot="distribution-marker"
            aria-hidden="true"
            className={cn("bg-foreground absolute bottom-0 w-0.5 -translate-x-1/2", named ? "h-15" : "h-2.5")}
            style={{ left: `${position(marker.at)}%` }}
          />
        ))}
      </div>
      {showLegend ? (
        <ul className={cn("flex text-sm", alike ? "flex-col gap-y-1.5" : "flex-wrap gap-x-4 gap-y-1.5")}>
          {parts.map((segment) => (
            // A part that carries its own name is still read out here: the bar is one image to a screen reader.
            <li
              key={segment.key}
              className={cn(
                segment.lines ? "sr-only" : alike ? "flex flex-col gap-1" : "flex items-center gap-2"
              )}
            >
              <LegendEntry segment={segment} figure={figure(segment)} swatch={!alike}>
                {valueLabels.get(segment.key)}
              </LegendEntry>
              {alike && !segment.lines ? (
                <span
                  aria-hidden="true"
                  data-slot="distribution-length"
                  className="h-1.5 border"
                  style={{
                    width: `${segment.width}%`,
                    backgroundColor: barFill(segment.color),
                    borderColor: segment.color,
                  }}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export { DistributionBar }
