// Registry: @shadcn/chart-bar-multiple
// Origin: https://ui.shadcn.com/r/styles/new-york-v4/chart-bar-multiple.json
// Licence: MIT, Copyright (c) 2023 shadcn, https://github.com/shadcn-ui/ui/blob/main/LICENSE.md
// Copied: 2026-10-21, sha256 46fbdcf8c66b0def3836211e4e186eb3777b3daaca3b09dc6f94eb82ccc86309
// Siyahi edit: the sample data, config and footer are replaced by props, so a
// page passes rows and series and never puts Recharts parts together itself.
// Siyahi edit: the card, axes, solid grid, tooltip and legend come from
// lib/chart-frame, shared with AreaChartCard and LineChartCard. The axes keep
// Recharts' default ids, which a page can no longer change (dash#88).
// Siyahi edit: bars are grouped, or stacked with `stacked`; square, so a
// stack's series meet flush.
// Siyahi edit: a series' negativeColor colours its bars below zero, with one
// Cell per row as shadcn's chart-bar-negative does.
// Siyahi edit: selected and onSelect pick a category;
// the other bars fade, as shadcn's chart-bar-active marks its bar.
// Siyahi edit: the entire tooltip category selects, including empty space around a bar.
// Siyahi edit: horizontal lays the bars sideways, categories down the left,
// as shadcn's chart-bar-horizontal does, for long names such as product categories.
// Siyahi edit: every bar is a tint of its colour inside a 1px full-colour
// edge (lib/chart-frame barFill), a gain or a loss in its meaning colour;
// solid slabs were the loudest thing on the page.
// Siyahi edit: a stack runs negative values down from zero and positive ones
// up, so money out sits below the line rather than hanging from money in.
// Siyahi edit: while a category is selected every bar keeps its full-colour
// outline and only its tint dims, so an unselected bar still meets 3:1
// against the card.
// Siyahi edit: bars fade in after a chart's lines draw (siyahi.css) rather
// than growing from the axis.
// Siyahi edit: a series whose bars are all below zero takes its negativeColor
// as the Bar's fill, so its legend chip matches the bars; each Bar is named
// after its series, so no bar path carries name="undefined".
// Siyahi edit: the value axis ends on the round ticks that just cover the
// bars, zero included (lib/chart-frame), so a series of losses runs down from
// zero unstacked too.
// Siyahi edit: wrapped sideways labels can grow rows without making the bars oversized.
// Charts ship only in shadcn's new-york-v4 style; nothing here is styled by it.
// Siyahi edit: every optional prop also takes undefined (`?: T | undefined`), so a
// page under exactOptionalPropertyTypes can write `prop: cond ? value : undefined`.
// Siyahi edit: `lines` draws series as lines over the bars, such as each bar
// series' moving average or a second measure on the right value axis (`yAxis:
// "right"` with `rightAxis` and `curve`). They stay in a BarChart, not a
// ComposedChart, whose hover cursor is a hairline instead of the band behind
// the category. Each line sits on a card-coloured halo so it stays traceable
// across the bars. They draw in on the first draw only (lib/chart-frame's
// useDrawIn).
// Siyahi edit: `stacked="percent"` normalizes each category's stacked bars to
// 0–100% shares while keeping any right-axis lines untouched and showing both
// the share and raw figure in the tooltip.
// Siyahi edit: sideways bars sit at a table's row pitch with each figure
// written at its bar's end (lib/chart-frame barEndValue), so nine figures
// take nine rows, not a screen; a second line under each name (xTickDetail)
// adds its 14px to the row and nothing else. A stack or lines over the bars
// keep the legend and axis.
// Siyahi edit: `benchmark` names the yardstick the other bars are read
// against: a row, whose bar turns grey and whose value a dashed rule carries
// across the plot, or a figure of the page's own with its label.
// Siyahi edit: pass `drawn` from `useDrawIn()` to `ChartFrame` so bar-chart line end dots do not re-fade on redraws.
"use client"

import { Fragment, useMemo } from "react"
import { Bar, BarChart, Cell, LabelList, Line } from "recharts"

import {
  ChartFrame,
  barEndValue,
  barFill,
  normalizePercentStack,
  seriesFill,
  seriesRow,
  useDrawIn,
} from "@siyahi/ui/lib/chart-frame"
import type {
  ChartBenchmark,
  ChartCurve,
  ChartSeries,
  RightAxisProps,
  SeriesChartProps,
} from "@siyahi/ui/lib/chart-series"
import { useFormat } from "@siyahi/ui/lib/format"

export interface BarChartCardProps<T extends object, K extends keyof T>
  extends SeriesChartProps<T, K>,
    RightAxisProps {
  /**
   * Stack the series in one bar per point instead of side by side. Pass `"percent"` to normalize each bar to 0–100%
   * shares of its category total.
   */
  stacked?: boolean | "percent" | undefined
  /** Bars run sideways, categories down the left: for long names, such as product categories. */
  horizontal?: boolean | undefined
  /** The picked category's x value: its bars stay solid and the rest fade. */
  selected?: T[K] | null | undefined
  /** Called with a clicked category's x value, or null when the picked one is clicked again. */
  onSelect?: ((value: T[K] | null) => void) | undefined
  /**
   * Series drawn as lines over the bars, unstacked, such as each bar series' 3-month average or an index on the
   * right axis (`yAxis: "right"`). A selection fades the bars, never the lines; a null value breaks a line.
   */
  lines?: ChartSeries<NoInfer<T>> | undefined
  /** How `lines` join their points: "monotone" by default, or "linear" for measured daily readings. */
  curve?: ChartCurve | undefined
  /**
   * The yardstick the other bars are read against, for one series. A row's x value, such as "S&P 500": its bar turns
   * grey and a dashed rule carries its value across the plot under its name, following the data. Or a figure of the
   * page's own with its label, such as `{ value: 0.12, label: "Target" }`, which greys no bar.
   */
  benchmark?: T[K] | ChartBenchmark | undefined
}

const isFigure = (benchmark: unknown): benchmark is ChartBenchmark =>
  typeof benchmark === "object" && benchmark !== null && "value" in benchmark && "label" in benchmark

/** Values over an ordered axis as bars: one series, or several grouped or stacked. */
export function BarChartCard<T extends object, K extends keyof T>({
  stacked = false,
  selected = null,
  onSelect,
  lines,
  curve = "monotone",
  benchmark,
  ...props
}: BarChartCardProps<T, K>) {
  const { drawn, motion } = useDrawIn()
  const { number, pct } = useFormat()
  const isStacked = stacked !== false
  const compactRows = Boolean(props.horizontal)
  // A bar's end takes the short form the value axis is written in when the page gives one (₹23,000 Cr), in the
  // unit of the largest bar as the axis' ticks are in the unit of the largest tick; the tooltip keeps the full figure.
  const { valueFormatter, yTickFormatter, series: endSeries, data: endData } = props
  const endValue = useMemo(() => {
    if (!compactRows || isStacked || lines?.length) return undefined
    if (!yTickFormatter) return valueFormatter ?? number
    let largest = 0
    for (const row of endData) {
      for (const { key } of endSeries) {
        const value = row[key as keyof T]
        if (typeof value === "number" && Number.isFinite(value)) largest = Math.max(largest, Math.abs(value))
      }
    }
    return (value: number) => yTickFormatter(value, largest)
  }, [compactRows, isStacked, lines, valueFormatter, yTickFormatter, endSeries, endData, number])
  const endValueLabel = useMemo(() => (endValue ? barEndValue(endValue) : undefined), [endValue])
  const benchmarkRow = isFigure(benchmark)
    ? undefined
    : props.data.find((row) => benchmark !== undefined && row[props.xKey] === benchmark)
  const firstKey = props.series[0]?.key as keyof T | undefined
  const benchmarkValue = benchmarkRow && firstKey !== undefined ? benchmarkRow[firstKey] : undefined
  const benchmarkMark = useMemo<ChartBenchmark | undefined>(() => {
    if (isFigure(benchmark)) return benchmark
    if (!benchmarkRow || typeof benchmarkValue !== "number" || !Number.isFinite(benchmarkValue)) return undefined
    return { value: benchmarkValue, label: (props.xFormatter ?? String)(benchmarkRow[props.xKey]) }
  }, [benchmark, benchmarkRow, benchmarkValue, props.xFormatter, props.xKey])
  const isPercent = stacked === "percent"
  const stackedSeries = useMemo(
    () => props.series.filter((item) => props.horizontal || item.yAxis !== "right"),
    [props.series, props.horizontal],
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
    const fallback = seriesRow(props.series, props.valueFormatter ?? number, lines, rightFormat)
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
      const negative = Boolean(entry?.negativeColor) && value != null && Number(value) < 0
      const color = negative ? entry?.negativeColor : entry?.color
      const label = negative && entry?.negativeLabel ? entry.negativeLabel : entry?.label
      return (
        <>
          <span className="size-2.5 shrink-0 rounded-xs" style={{ backgroundColor: color }} />
          <span className="text-muted-foreground">{label}</span>
          <span className="ml-auto font-mono font-medium text-foreground tabular-nums">
            {share}
            {detail}
          </span>
        </>
      )
    }
  }, [percent, props.series, props.valueFormatter, props.rightAxis, lines, stackedKeys, number, pct])

  return (
    <ChartFrame
      chart={BarChart}
      lines={lines}
      curve={curve}
      drawn={drawn}
      {...props}
      data={rows}
      yDomain={props.yDomain ?? (percent ? [percent.hasNegative ? -1 : 0, 1] : undefined)}
      yTicks={
        props.yTicks ??
        (percent ? (percent.hasNegative ? [-1, -0.5, 0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]) : undefined)
      }
      yTickFormatter={props.yTickFormatter ?? (percent ? (value) => pct(value, 0) : undefined)}
      tooltipRow={percentTooltip}
      barEndValues={endValue}
      benchmark={benchmarkMark}
      stackOffset={isStacked ? "sign" : undefined}
      onClick={
        onSelect
          ? ({ activeTooltipIndex, isTooltipActive }) => {
              if (!isTooltipActive || activeTooltipIndex == null) return
              const row = props.data[Number(activeTooltipIndex)]
              if (row) onSelect(row[props.xKey] === selected ? null : row[props.xKey])
            }
          : undefined
      }
    >
      {props.series.map((item) => {
        const { key, label, color, negativeColor, yAxis } = item
        const yAxisId = !props.horizontal && yAxis === "right" ? "right" : undefined
        return (
          // The Bar's own fill is the full colour, which its legend chip shows; each bar draws as a tint in a Cell.
          <Bar
            key={key}
            dataKey={key}
            name={label}
            yAxisId={yAxisId}
            fill={seriesFill(item, rows)}
            maxBarSize={props.horizontal ? (isStacked || props.series.length === 1 ? 16 : 24) : undefined}
            stackId={isStacked ? (yAxisId ? `stack-${yAxisId}` : "stack") : undefined}
            isAnimationActive={false}
          >
            {rows.map((row, i) => {
              // The benchmark's own bar is grey: it is what the others are measured against, not one of them.
              const tone =
                row === benchmarkRow
                  ? "var(--muted-foreground)"
                  : negativeColor && Number(row[key as keyof T]) < 0
                    ? negativeColor
                    : color
              const dim = selected !== null && row[props.xKey] !== selected
              return <Cell key={i} fill={barFill(tone, dim)} stroke={tone} strokeWidth={1} />
            })}
            {endValueLabel && <LabelList dataKey={key} content={endValueLabel} />}
          </Bar>
        )
      })}
      {lines?.map(({ key, label, color, yAxis }) => {
        const yAxisId = !props.horizontal && yAxis === "right" ? "right" : undefined
        return (
          <Fragment key={`line-${key}`}>
            <Line
              dataKey={key}
              yAxisId={yAxisId}
              type={curve}
              stroke="var(--card)"
              strokeWidth={5}
              dot={false}
              activeDot={false}
              tooltipType="none"
              legendType="none"
              {...motion}
            />
            <Line
              dataKey={key}
              name={label}
              yAxisId={yAxisId}
              type={curve}
              stroke={color}
              strokeWidth={2}
              dot={false}
              {...motion}
            />
          </Fragment>
        )
      })}
    </ChartFrame>
  )
}
