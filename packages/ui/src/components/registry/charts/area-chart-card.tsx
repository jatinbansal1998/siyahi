// Registry: @shadcn/chart-area-stacked
// Origin: https://ui.shadcn.com/r/styles/new-york-v4/chart-area-stacked.json
// Licence: MIT, Copyright (c) 2023 shadcn, https://github.com/shadcn-ui/ui/blob/main/LICENSE.md
// Copied: 2026-10-21, sha256 d65dbe0690431811cfb4c1117506b6ff4c411eb65db70c29c97cca1030abb0b5
// Siyahi edit: the sample data, config and footer are replaced by props, so a
// page passes rows and series and never puts Recharts parts together itself.
// Siyahi edit: the card, axes, solid grid, tooltip and legend come from
// lib/chart-frame, shared with BarChartCard and LineChartCard. The axes keep
// Recharts' default ids, which a page can no longer change (dash#88).
// Siyahi edit: areas overlap by default, each drawn over the one before;
// `stacked` stacks them as the block does. Curves are monotone, not natural,
// so a curve never overshoots past a data point.
// Siyahi edit: overlapping areas are not filled at all, since fills bury each
// other from three series on; a stacked area fills each band with a flat tint
// of its colour at half strength, no gradient. Lines are 2px; each ends in a dot on its latest
// point.
// Siyahi edit: overlapping areas are named at their line ends, take quiet
// series, forecastFrom and today, and draw in on the first draw only, as
// LineChartCard does.
// Siyahi edit: xDomain and xTicks make the x axis numeric, so a mark can sit
// between two samples, as the Dell page's events do between 15 s samples.
// Siyahi edit: curve picks monotone or straight edges (chart-area-linear).
// Siyahi edit: yScale and yScaleToggle put the value axis on a log scale, with
// Linear and Log buttons in the header (lib/chart-frame), for values that run
// from tiny to large. Stacked areas add up from zero, so their Log is off.
// Siyahi edit: a stack's value axis ends on round ticks just over its totals
// (lib/chart-frame).
// Charts ship only in shadcn's new-york-v4 style; nothing here is styled by it.
// Siyahi edit: every optional prop also takes undefined (`?: T | undefined`), so a
// page under exactOptionalPropertyTypes can write `prop: cond ? value : undefined`.
// Siyahi edit: `rightAxis` and per-series `yAxis: "right"` add a secondary value
// axis on the right for comparing two measures with different units or scales.
// Siyahi edit: `stacked="percent"` normalizes stacked areas to 0–100% shares.
"use client"

import { Fragment, useMemo } from "react"
import { Area, AreaChart } from "recharts"

import {
  ChartFrame,
  endDot,
  normalizePercentStack,
  seriesRow,
  useDrawIn,
} from "@siyahi/ui/lib/chart-frame"
import { QUIET, drawOrder } from "@siyahi/ui/lib/chart-marks"
import type {
  ChartCurve,
  LineMarksProps,
  NumericXProps,
  RightAxisProps,
  SeriesChartProps,
  ValueScaleProps,
} from "@siyahi/ui/lib/chart-series"
import { useFormat } from "@siyahi/ui/lib/format"

export interface AreaChartCardProps<T extends object, K extends keyof T>
  extends SeriesChartProps<T, K>,
    NumericXProps,
    ValueScaleProps,
    LineMarksProps<T, K>,
    RightAxisProps {
  /** Stack the series into a total instead of overlapping them; pass `"percent"` for 0–100% shares. */
  stacked?: boolean | "percent" | undefined
  curve?: ChartCurve | undefined
}

/**
 * Values over an ordered axis: overlapping series drawn as lines, or stacked into a total as tinted bands. A
 * stack keeps solid edges through a forecast stretch, since a dashed copy of a band would stack twice; the hatched
 * band still marks it.
 */
export function AreaChartCard<T extends object, K extends keyof T>({
  stacked = false,
  curve = "monotone",
  ...props
}: AreaChartCardProps<T, K>) {
  const { drawn, motion } = useDrawIn()
  const { number, pct } = useFormat()
  const isStacked = stacked !== false
  const isPercent = stacked === "percent"
  const stackedSeries = useMemo(
    () => props.series.filter((item) => item.yAxis !== "right"),
    [props.series],
  )
  const percent = useMemo(
    () => (isPercent ? normalizePercentStack(props.data, stackedSeries) : undefined),
    [isPercent, props.data, stackedSeries],
  )
  const rows = percent?.data ?? props.data
  const stackedKeys = useMemo(() => new Set<string>(stackedSeries.map(({ key }) => key)), [stackedSeries])
  const percentTooltip = useMemo(() => {
    if (!percent) return undefined
    const rightFormat = props.rightAxis?.valueFormatter ?? number
    const fallback = seriesRow(props.series, props.valueFormatter ?? number, [], rightFormat)
    return (value: unknown, name: unknown, item: { dataKey?: unknown; payload?: unknown }) => {
      const key = String(item.dataKey ?? "")
      if (!stackedKeys.has(key)) return fallback(value, name, item)
      const entry = props.series.find((s) => s.key === key)
      const rawRow = item.payload ? percent.rawOf.get(item.payload as T) : undefined
      const raw = rawRow ? rawRow[key as keyof T] : undefined
      const share = value == null ? "—" : pct(Number(value))
      const detail =
        props.valueFormatter && typeof raw === "number" && Number.isFinite(raw)
          ? ` (${props.valueFormatter(raw)})`
          : ""
      return (
        <>
          <span className="size-2.5 shrink-0 rounded-xs" style={{ backgroundColor: entry?.color }} />
          <span className="text-muted-foreground">{entry?.label}</span>
          <span className="ml-auto font-mono font-medium text-foreground tabular-nums">
            {share}
            {detail}
          </span>
        </>
      )
    }
  }, [percent, props.series, props.valueFormatter, props.rightAxis, stackedKeys, number, pct])

  // Past forecastFrom the end is a forecast: its dot is hollow. Only overlapping series also dash, over a card
  // halo, over a hatched band; a stack keeps solid edges and no hatching, since a dashed copy of a band would stack
  // twice and its fills already cover the stretch.
  const forecastEnd = props.forecastFrom !== undefined
  const forecast = !isStacked && forecastEnd
  const count = rows.length
  const series = isStacked ? props.series : drawOrder(props.series)
  return (
    <ChartFrame
      chart={AreaChart}
      // A stack's layers add up from zero, which a log axis has no place for.
      logBlocked={isStacked ? "Log cannot show stacked areas" : undefined}
      // The value axis covers the stack's totals, not each band's own values.
      stackOffset={isStacked ? "none" : undefined}
      endLabels={!isStacked}
      forecastHatch={!isStacked}
      curve={curve}
      drawn={drawn}
      {...props}
      data={rows}
      yDomain={props.yDomain ?? (percent ? [0, 1] : undefined)}
      yTicks={props.yTicks ?? (percent ? [0, 0.25, 0.5, 0.75, 1] : undefined)}
      yTickFormatter={props.yTickFormatter ?? (percent ? (value) => pct(value, 0) : undefined)}
      tooltipRow={percentTooltip}
    >
      {/* Every forecast's card-coloured halo first, under every line, so the hatching never runs beside a dashed
          line and no series' halo can erase a neighbour's. */}
      {forecast &&
        series.map(({ key, yAxis }) => (
          <Area
            key={`halo-${key}`}
            dataKey={key}
            yAxisId={yAxis === "right" ? "right" : undefined}
            type={curve}
            fill="none"
            stroke="var(--card)"
            strokeWidth={6}
            dot={false}
            activeDot={false}
            tooltipType="none"
            legendType="none"
            className="chart-forecast"
            {...motion}
          />
        ))}
      {series.map(({ key, color, yAxis }) => {
        const yAxisId = yAxis === "right" ? "right" : undefined
        const quiet = color === QUIET
        return (
          <Fragment key={key}>
            <Area
              dataKey={key}
              yAxisId={yAxisId}
              type={curve}
              fill={isStacked ? color : "none"}
              fillOpacity={isStacked ? 0.5 : undefined}
              stroke={color}
              strokeWidth={2}
              // With a forecast the end is a forecast: only the dashed copy marks it, hollow.
              dot={quiet || forecast ? false : endDot(color, count, forecastEnd)}
              stackId={isStacked ? (yAxisId ? `stack-${yAxisId}` : "stack") : undefined}
              className={forecast ? "chart-actual" : undefined}
              {...motion}
            />
            {forecast && (
              <Area
                dataKey={key}
                yAxisId={yAxisId}
                type={curve}
                fill="none"
                stroke={color}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={quiet ? false : endDot(color, count, true)}
                activeDot={false}
                tooltipType="none"
                legendType="none"
                className="chart-forecast"
                {...motion}
              />
            )}
          </Fragment>
        )
      })}
    </ChartFrame>
  )
}
