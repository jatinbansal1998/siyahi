import { useMemo, useState } from "react";
import { LOG_BLOCKED, useAxisScale } from "@siyahi/ui/components/siyahi/scale-toggle";
import { StaleNote } from "@siyahi/ui/components/siyahi/stale-note";
import {
  TimeSeriesChart,
  type TimeSeriesChartProps,
  type TimeSeriesChartRange,
  type TimeSeriesChartView,
} from "@siyahi/ui/components/siyahi/time-series-chart";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@siyahi/ui/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@siyahi/ui/components/ui/toggle-group";
import type { SeriesChartProps, ValueScaleProps } from "@siyahi/ui/lib/chart-series";
import { keepAmounts } from "@siyahi/ui/lib/keep-amounts";
import { fitsLog } from "@siyahi/ui/lib/ticks";

const RANGES: readonly TimeSeriesChartRange[] = ["1M", "6M", "1Y", "All"];

export interface TimeSeriesChartCardProps
  extends
    Pick<
      TimeSeriesChartProps,
      | "panes"
      | "events"
      | "dividers"
      | "toggleSeries"
      | "legend"
      | "showRangeChange"
      | "credit"
      | "spaceAfter"
      | "onChartReady"
    >,
    Pick<SeriesChartProps<object, never>, "title" | "description" | "action" | "placeholder" | "footer" | "stale">,
    ValueScaleProps {
  /** The range shown first, or from a time with no range button pressed; everything by default. */
  range?: TimeSeriesChartView | undefined;
  /** 1M, 6M, 1Y and All buttons in the header. A reader who pans or zooms by hand leaves none of them selected. */
  rangeToggle?: boolean | undefined;
}

/**
 * TimeSeriesChart in a card: the title, description and stale note, range and scale buttons in the header, a
 * placeholder while the data loads, and TradingView's credit link in the footer.
 */
export function TimeSeriesChartCard({
  title,
  description,
  action,
  placeholder,
  footer,
  stale,
  range: firstRange = "All",
  rangeToggle = false,
  yScale = "linear",
  yScaleToggle = false,
  credit = true,
  ...chart
}: TimeSeriesChartCardProps) {
  const [range, setRange] = useState<TimeSeriesChartView | undefined>(firstRange);
  const firstPaneSeries = chart.panes[0]?.series;
  const logBlocked = useMemo(() => {
    const prices = (firstPaneSeries ?? [])
      .filter(({ yAxis }) => yAxis !== "left")
      .flatMap((series) => {
        if (series.type === "stacked-bars") return [];
        return series.type === "candlestick"
          ? series.data.map(({ low }) => low)
          : series.data.flatMap(({ value }) => (value === null ? [] : [value]));
      });
    return fitsLog(prices) ? undefined : LOG_BLOCKED;
  }, [firstPaneSeries]);
  const valueAxis = useAxisScale({
    initial: yScale,
    toggle: yScaleToggle,
    label: "Value axis scale",
    logBlocked,
  });
  const ranges = rangeToggle && (
    <ToggleGroup
      value={typeof range === "string" ? [range] : []}
      // Pressing the selected range again would leave none selected; keep it.
      onValueChange={([next]) => setRange(RANGES.find((candidate) => candidate === next) ?? range)}
      variant="outline"
      size="sm"
      aria-label="Range"
    >
      {RANGES.map((item) => (
        <ToggleGroupItem key={item} value={item}>
          {item}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
  return (
    <Card data-stale={stale ? "" : undefined}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{keepAmounts(description)}</CardDescription>}
        {stale && <StaleNote since={stale} />}
        {(action || ranges || valueAxis.control) && (
          <CardAction className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {action}
            {ranges}
            {valueAxis.control}
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <TimeSeriesChart
          {...chart}
          range={range}
          onZoom={() => setRange(undefined)}
          scale={valueAxis.scale}
          placeholder={placeholder}
          // The credit link under the chart meets the licence's link to TradingView, so the logo would only cover
          // the bottom pane's lines.
          credit={false}
          aria-label={typeof title === "string" ? title : undefined}
        />
      </CardContent>
      {(footer || credit) && (
        <CardFooter className="flex-col items-start gap-2 text-sm">
          {footer}
          {credit && (
            <span className="text-xs text-muted-foreground">
              Chart by{" "}
              <a
                className="underline decoration-border underline-offset-4 hover:text-foreground"
                href="https://www.tradingview.com/lightweight-charts/"
              >
                TradingView Lightweight Charts
              </a>
            </span>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
