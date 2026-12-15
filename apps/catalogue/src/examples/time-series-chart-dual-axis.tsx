import { TimeSeriesChartCard, signed, useFormat, type TimeSeriesChartPane } from "@siyahi/ui";

// 90 trading days of made-up data: stacked foreign index futures open interest (left axis) against Nifty 50 close
// (right axis) in pane 0, and neutral two-direction net liquidity flows (indigo inflows above zero, amber outflows
// below) in pane 1.
const days = Array.from({ length: 90 }, (_, i) => {
  const date = new Date(Date.UTC(2026, 7, 3 + Math.floor((i * 7) / 5)));
  const unwind = Math.max(0, Math.min(1, (i - 35) / 22));
  const long = Math.round(42_000 + unwind * 28_000 + Math.sin(i / 5) * 6_000);
  const short = Math.round(280_000 - unwind * 190_000 + Math.cos(i / 6) * 14_000);
  const close = Math.round(23_100 + unwind * 2_850 + Math.sin(i / 7) * 190);
  const flow = Math.round(((unwind - 0.35) * 11_000 + Math.sin(i * 1.4) * 5_500) * 1e7);
  return { time: date.toISOString().slice(0, 10), long, short, close, flow };
});

export default function TimeSeriesChartDualAxisExample() {
  const { countCompact, fixed, moneyCompact } = useFormat();
  const panes: TimeSeriesChartPane[] = [
    {
      series: [
        {
          type: "stacked-bars",
          label: "Index futures open interest",
          yAxis: "left",
          segments: [
            { key: "long", label: "Futures long (left)", color: "var(--positive)" },
            { key: "short", label: "Futures short (left)", color: "var(--negative)" },
          ],
          data: days.map(({ time, long, short }) => ({ time, values: { long, short } })),
        },
        {
          label: "Nifty 50 close (right)",
          color: "var(--chart-1)",
          data: days.map(({ time, close }) => ({ time, value: close })),
        },
      ],
      format: (value) => fixed(value, 0),
      leftFormat: (value) => countCompact(value),
      leftTickFormat: (value) => countCompact(value, 350_000),
    },
    {
      height: 120,
      series: [
        {
          type: "histogram",
          label: "Net liquidity flow",
          color: "var(--chart-1)",
          negativeColor: "var(--chart-2)",
          data: days.map(({ time, flow }) => ({ time, value: flow })),
        },
      ],
      levels: [{ value: 0 }],
      format: (value) => signed(value, (size) => moneyCompact(size)),
    },
  ];
  return (
    <TimeSeriesChartCard
      title="Zoomable stacked open interest against Nifty 50 close"
      description="Stacked index futures long and short contracts (left axis) paired with Nifty 50 close (right axis), over neutral two-direction liquidity flows below (indigo inflows, amber outflows). Made-up figures."
      panes={panes}
      rangeToggle
      credit={false}
    />
  );
}
