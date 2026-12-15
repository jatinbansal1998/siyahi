import { TimeSeriesChartCard, useFormat, type TimeSeriesChartPane } from "@siyahi/ui";

// A year of made-up trading days: Nifty 50 close (right axis) against India VIX volatility (left axis), where an
// autumn pullback spikes VIX past 20 before settling back.
const days = Array.from({ length: 245 }, (_, i) => {
  const date = new Date(Date.UTC(2025, 11, 1 + Math.floor((i * 7) / 5)));
  const shock = Math.exp(-(((i - 165) / 14) ** 2));
  const close = Math.round(23_400 + i * 11.5 - shock * 1_850 + Math.sin(i / 11) * 260);
  const vix = Number((13.4 + shock * 9.8 + Math.cos(i / 9) * 1.1).toFixed(2));
  return { time: date.toISOString().slice(0, 10), close, vix };
});

export default function TimeSeriesChartDualAxisExample() {
  const { fixed } = useFormat();
  const panes: TimeSeriesChartPane[] = [
    {
      series: [
        {
          label: "Nifty 50 close (right)",
          color: "var(--chart-1)",
          data: days.map(({ time, close }) => ({ time, value: close })),
        },
        {
          label: "India VIX (left)",
          color: "var(--chart-2)",
          yAxis: "left",
          data: days.map(({ time, vix }) => ({ time, value: vix })),
        },
      ],
      levels: [{ value: 20, label: "high volatility, 20", tone: "warning", yAxis: "left" }],
      format: (value) => fixed(value, 0),
      leftFormat: (value) => fixed(value, 1),
      leftTickFormat: (value) => fixed(value, 0),
    },
  ];
  return (
    <TimeSeriesChartCard
      title="India VIX spiked above 20 during the autumn pullback"
      description="Daily Nifty 50 close (right axis) against India VIX volatility index (left axis). Made-up figures."
      panes={panes}
      rangeToggle
      credit={false}
    />
  );
}
