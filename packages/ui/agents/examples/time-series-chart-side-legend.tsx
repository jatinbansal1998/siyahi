import { TimeSeriesChartCard, useFormat, type TimeSeriesChartPane, type TimeSeriesChartSeries } from "@siyahi/ui";

// Nine made-up indices, each the growth of $100 over about four years of trading sessions.
const days = Array.from({ length: 1500 }, (_, i) => new Date(Date.UTC(2022, 11, 19 + i)))
  .filter((day) => ![0, 6].includes(day.getUTCDay()))
  .slice(0, 1040)
  .map((day) => day.toISOString().slice(0, 10));

function growth(drift: number, wave: number, phase: number, dip: number) {
  let level = 100;
  return days.map((time, i) => {
    if (i > 0) {
      // A shared fall around the 300th session, deeper for the riskier indices.
      const shock = i > 290 && i < 310 ? -dip : i >= 310 && i < 350 ? dip * 0.35 : 0;
      level *= 1 + drift + shock + Math.sin(i / wave + phase) * 0.006 + Math.cos(i / 4.3 + phase) * 0.004;
    }
    return { time, value: Math.round(level * 10) / 10 };
  });
}

// The page is about the first five; the rest are context, in grey.
const SERIES: TimeSeriesChartSeries[] = [
  { label: "S&P 500", color: "var(--chart-1)", data: growth(0.00112, 31, 0.4, 0.011) },
  { label: "Nasdaq 100", color: "var(--chart-2)", data: growth(0.00162, 27, 1.9, 0.014) },
  { label: "Nifty 50", color: "var(--chart-3)", data: growth(0.00081, 35, 2.6, 0.013) },
  { label: "Nifty Midcap 150", color: "var(--chart-4)", data: growth(0.00121, 29, 0.9, 0.018) },
  { label: "Nifty Smallcap 50", color: "var(--chart-5)", data: growth(0.00086, 24, 3.3, 0.024) },
  { label: "Nifty Smallcap 250", color: "var(--muted-foreground)", data: growth(0.00102, 26, 4.1, 0.021) },
  { label: "Gold", color: "var(--muted-foreground)", data: growth(0.00115, 41, 5.2, 0.003) },
  { label: "Silver", color: "var(--muted-foreground)", data: growth(0.00095, 22, 0.1, 0.009) },
  { label: "MSCI Emerging Markets", color: "var(--muted-foreground)", data: growth(0.00074, 33, 1.2, 0.012) },
];

export default function TimeSeriesChartSideLegendExample() {
  const { fixed } = useFormat();
  const panes: TimeSeriesChartPane[] = [
    {
      series: SERIES,
      levels: [{ value: 100, label: "start" }],
      format: (value) => fixed(value, 1),
      tickFormat: (value) => fixed(value, 0),
    },
  ];
  return (
    <TimeSeriesChartCard
      title="Growth of $100 in nine indices"
      description="Daily levels in US dollars from December 2022, each started at 100, listed from the highest today to the lowest. Made-up figures."
      panes={panes}
      legend="side"
      showRangeChange
      toggleSeries
      rangeToggle
      yScaleToggle
      credit={false}
    />
  );
}
