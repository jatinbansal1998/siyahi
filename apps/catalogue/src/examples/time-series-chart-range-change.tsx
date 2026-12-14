import { TimeSeriesChartCard, useFormat, type TimeSeriesChartPane } from "@siyahi/ui";

// Four made-up sector indices rebased to 100 over 260 trading sessions (~1 year).
// Switching range buttons, zooming or panning updates each series' visible-range percentage change in the legend.
const days = Array.from({ length: 370 }, (_, i) => new Date(Date.UTC(2025, 10, 3 + i)))
  .filter((day) => ![0, 6].includes(day.getUTCDay()))
  .slice(0, 260)
  .map((day) => day.toISOString().slice(0, 10));

function indexedSeries(drift: number, lateDrift: number, wave: number, phase: number) {
  let level = 100;
  return days.map((time, i) => {
    if (i > 0) {
      const trend = i > 200 ? lateDrift : drift;
      level *= 1 + trend + Math.sin(i / wave + phase) * 0.007 + Math.cos(i / 3.1 + phase) * 0.003;
    }
    return { time, value: Math.round(level * 10) / 10 };
  });
}

const healthCare = indexedSeries(0.0018, 0.0022, 9.2, 0.3);
const infoTech = indexedSeries(0.0013, -0.0024, 7.4, 1.5);
const financials = indexedSeries(0.0008, 0.0011, 8.6, 2.4);
const nifty50 = indexedSeries(0.0007, 0.0005, 10.1, 0.8);

export default function TimeSeriesChartRangeChangeExample() {
  const { fixed } = useFormat();
  const panes: TimeSeriesChartPane[] = [
    {
      series: [
        { label: "Health Care", color: "var(--chart-1)", data: healthCare },
        { label: "Information Technology", color: "var(--chart-2)", data: infoTech },
        { label: "Financial Services", color: "var(--chart-3)", data: financials },
        {
          label: "Nifty 50",
          color: "var(--muted-foreground)",
          stroke: "dashed",
          weight: "thin",
          data: nifty50,
        },
      ],
      levels: [{ value: 100, label: "base" }],
      format: (value) => fixed(value, 1),
      tickFormat: (value) => fixed(value, 0),
    },
  ];
  return (
    <TimeSeriesChartCard
      title="Indexed sector performance"
      description="Daily index levels rebased to 100 in November 2025. Each legend row shows the percentage change across the visible range and updates as you switch periods, zoom or pan. Made-up figures."
      panes={panes}
      showRangeChange
      toggleSeries
      rangeToggle
      credit={false}
    />
  );
}
