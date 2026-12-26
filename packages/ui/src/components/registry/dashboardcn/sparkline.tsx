// Registry: @dashboardcn/sparkline
// Origin: https://dashboardcn.com/r/sparkline.json
// Licence: MIT, Copyright (c) 2026 dashboardcn contributors, https://github.com/NoahGdev/dashboardcn/blob/main/LICENSE
// Copied: 2026-10-26, sha256 54b43e63d866bcdf8071744df08e87f29385ba60d480ab9ee8aa1fac3eb33d5c
// Siyahi edit: color takes a chart token, --chart-1 by default, or a meaning
// colour for a trend that is a gain or a loss, instead of any CSS colour.
// Siyahi edit: no dot-grid fill. Its mask paints with a raw #fff, which the
// theme's colour rules reject, and the plain gradient reads the same small.
// Siyahi edit: a hidden value axis fitted to the data. Recharts' default axis
// starts at zero, so a run from ₹38L to ₹45L drew as a flat line.
// With the lowest point now on the edge, 2px of room below keeps its stroke whole.
// Siyahi edit: the run is drawn in muted grey and only its last step, with a
// dot on the latest value, takes the colour, so the eye lands on now and the
// direction of the last move; a whole line in green or red read loud in a row
// of tiles. The dot needs 3px of room past the plot's ends. Lines are straight,
// so the last step lies exactly on the run.
// Siyahi edit: every optional prop also takes undefined (`?: T | undefined`), so a
// page under exactOptionalPropertyTypes can write `prop: cond ? value : undefined`.
// Siyahi edit: render Sparkline as a direct lightweight SVG instead of mounting a full
// Recharts chart + Redux store per instance (critical for MetricStrip and table rows).
import * as React from "react"

import { cn } from "@siyahi/ui/lib/utils"
import type { ChartColor } from "@siyahi/ui/lib/chart-series"

export interface SparklineProps extends React.ComponentProps<"div"> {
  /** Series to plot, oldest first. */
  data: number[]
  variant?: "area" | "line" | undefined
  /**
   * The last step and the dot on the latest value: a chart slot, or var(--positive) or var(--negative) for a gain or
   * a loss. Defaults to var(--chart-1). The run before it is muted.
   */
  color?: ChartColor | undefined
  curve?: "monotone" | "linear" | "step" | undefined
  /** The run's line; the last step is 2px. */
  strokeWidth?: number | undefined
  /** Kept for compatibility; Sparkline renders directly as an SVG without animating. */
  animate?: boolean | undefined
  animationDuration?: number | undefined
}

const PAD_TOP = 3
const PAD_RIGHT = 3
const PAD_BOTTOM = 3
const PAD_LEFT = 0

interface Point {
  x: number
  y: number
}

function monotoneTangents(pts: readonly Point[]): number[] {
  const n = pts.length
  const slopes: number[] = []
  for (let i = 0; i < n - 1; i += 1) {
    const dx = pts[i + 1]!.x - pts[i]!.x
    slopes.push(dx === 0 ? 0 : (pts[i + 1]!.y - pts[i]!.y) / dx)
  }
  const tangents = new Array<number>(n).fill(0)
  tangents[0] = slopes[0] ?? 0
  tangents[n - 1] = slopes[n - 2] ?? 0
  for (let i = 1; i < n - 1; i += 1) {
    const s0 = slopes[i - 1]!
    const s1 = slopes[i]!
    tangents[i] = s0 * s1 <= 0 ? 0 : (s0 + s1) / 2
  }
  for (let i = 0; i < n - 1; i += 1) {
    const s = slopes[i]!
    if (s === 0) {
      tangents[i] = 0
      tangents[i + 1] = 0
    } else {
      const a = tangents[i]! / s
      const b = tangents[i + 1]! / s
      const mag = a * a + b * b
      if (mag > 9) {
        const tau = 3 / Math.sqrt(mag)
        tangents[i] = tau * a * s
        tangents[i + 1] = tau * b * s
      }
    }
  }
  return tangents
}

function buildPath(pts: readonly Point[], curve: "monotone" | "linear" | "step"): string {
  const n = pts.length
  if (n === 0) return ""
  if (n === 1) return `M${pts[0]!.x},${pts[0]!.y}`
  let d = `M${pts[0]!.x},${pts[0]!.y}`
  if (curve === "linear") {
    for (let i = 1; i < n; i += 1) d += `L${pts[i]!.x},${pts[i]!.y}`
    return d
  }
  if (curve === "step") {
    for (let i = 1; i < n; i += 1) {
      const prev = pts[i - 1]!
      const cur = pts[i]!
      const mid = (prev.x + cur.x) / 2
      d += `H${mid}V${cur.y}H${cur.x}`
    }
    return d
  }
  const tangents = monotoneTangents(pts)
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = pts[i]!
    const p1 = pts[i + 1]!
    const dx = (p1.x - p0.x) / 3
    d += `C${p0.x + dx},${p0.y + tangents[i]! * dx} ${p1.x - dx},${p1.y - tangents[i + 1]! * dx} ${p1.x},${p1.y}`
  }
  return d
}

const Sparkline = React.memo(function Sparkline({
  data,
  variant = "area",
  color = "var(--chart-1)",
  curve = "linear",
  strokeWidth = 1.25,
  animate: _animate = true,
  animationDuration: _animationDuration = 500,
  className,
  ...props
}: SparklineProps) {
  const id = React.useId()
  const ref = React.useRef<HTMLDivElement>(null)
  const [size, setSize] = React.useState({ width: 0, height: 0 })

  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(([entry]) => {
      const w = Math.round(entry?.contentRect.width ?? 0)
      const h = Math.round(entry?.contentRect.height ?? 0)
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const { runPath, areaPath, nowPath, last } = React.useMemo(() => {
    const n = data.length
    if (n === 0 || size.width <= 0 || size.height <= 0) {
      return { runPath: "", areaPath: "", nowPath: "", last: null as Point | null }
    }
    let min = Infinity
    let max = -Infinity
    for (let i = 0; i < n; i += 1) {
      const v = data[i]!
      if (v < min) min = v
      if (v > max) max = v
    }
    const innerW = Math.max(0, size.width - PAD_LEFT - PAD_RIGHT)
    const innerH = Math.max(0, size.height - PAD_TOP - PAD_BOTTOM)
    const span = max - min
    const pts: Point[] = new Array(n)
    for (let i = 0; i < n; i += 1) {
      const x = n === 1 ? PAD_LEFT + innerW : PAD_LEFT + (i / (n - 1)) * innerW
      const y = span === 0 ? PAD_TOP + innerH / 2 : PAD_TOP + ((max - data[i]!) / span) * innerH
      pts[i] = { x, y }
    }
    const run = buildPath(pts, curve)
    const floor = PAD_TOP + innerH
    const area =
      variant === "area" && n >= 2
        ? `${run}L${pts[n - 1]!.x},${floor}L${pts[0]!.x},${floor}Z`
        : ""
    const now = n >= 2 ? buildPath(pts.slice(n - 2), curve) : ""
    return { runPath: run, areaPath: area, nowPath: now, last: pts[n - 1]! }
  }, [data, size.width, size.height, curve, variant])

  return (
    <div
      ref={ref}
      data-slot="sparkline"
      aria-hidden="true"
      className={cn("h-10 w-full", className)}
      {...props}
    >
      {size.width > 0 && size.height > 0 && last && (
        <svg width={size.width} height={size.height} className="block overflow-visible">
          {variant === "area" && areaPath && (
            <>
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <path d={areaPath} fill={`url(#${id})`} stroke="none" />
            </>
          )}
          <g className="recharts-line">
            <path
              className="recharts-line-curve"
              d={runPath}
              fill="none"
              stroke="var(--muted-foreground)"
              strokeWidth={strokeWidth}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
          <g className="recharts-line sparkline-now">
            {nowPath && (
              <path
                className="recharts-line-curve"
                d={nowPath}
                fill="none"
                stroke={color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            <circle cx={last.x} cy={last.y} r={3} fill={color} />
          </g>
        </svg>
      )}
    </div>
  )
})

export { Sparkline }
