import {
  drawdowns,
  signed,
  TimeSeriesChartCard,
  useFormat,
  type TimeSeriesChartDivider,
  type TimeSeriesChartPane,
} from "@siyahi/ui";

// Three made-up trading strategies and a benchmark over 140 sessions, with paper trading starting at session 95.
// Clicking a series in either pane's legend toggles its curve across both panes.
const days = Array.from({ length: 200 }, (_, i) => new Date(Date.UTC(2026, 4, 4 + i)))
  .filter((day) => ![0, 6].includes(day.getUTCDay()))
  .slice(0, 140)
  .map((day) => day.toISOString().slice(0, 10));

function curve(drift: number, wave: number, phase: number) {
  let equity = 100;
  return days.map((time, i) => {
    equity *= 1 + (drift + Math.sin(i / wave + phase) * 0.0085 + Math.cos(i / 2.7 + phase) * 0.004);
    return { time, value: equity / 100 - 1, level: equity };
  });
}

const momentum = curve(0.0014, 7.5, 0.2);
const breakout = curve(0.0011, 5.2, 1.4);
const carry = curve(0.0008, 9.1, 2.7);
const benchmark = curve(0.0006, 8.4, 0.9);

const drawdownOf = (points: { time: string; level: number }[]) =>
  drawdowns(points.map(({ time, level }) => ({ x: time, level }))).map(({ x, drawdown }) => ({
    time: x,
    value: drawdown,
  }));

const liveStart = days[95]!;
const dividers: TimeSeriesChartDivider[] = [{ time: liveStart, label: "live paper start", tone: "accent" }];

export default function TimeSeriesChartStrategiesExample() {
  const { pct } = useFormat();
  const returnPct = (value: number) => signed(value, pct);
  const panes: TimeSeriesChartPane[] = [
    {
      series: [
        { label: "Momentum", color: "var(--chart-1)", data: momentum.map(({ time, value }) => ({ time, value })) },
        { label: "Breakout", color: "var(--chart-2)", data: breakout.map(({ time, value }) => ({ time, value })) },
        { label: "Carry", color: "var(--chart-3)", data: carry.map(({ time, value }) => ({ time, value })) },
        {
          label: "Benchmark",
          color: "var(--muted-foreground)",
          stroke: "dashed",
          weight: "thin",
          data: benchmark.map(({ time, value }) => ({ time, value })),
        },
      ],
      levels: [{ value: 0 }],
      format: returnPct,
    },
    {
      height: 150,
      series: [
        { label: "Momentum", color: "var(--chart-1)", data: drawdownOf(momentum) },
        { label: "Breakout", color: "var(--chart-2)", data: drawdownOf(breakout) },
        { label: "Carry", color: "var(--chart-3)", data: drawdownOf(carry) },
      ],
      format: returnPct,
    },
  ];
  return (
    <TimeSeriesChartCard
      title="Strategy returns and drawdowns"
      description="Cumulative return since May 2026 over each strategy's fall from its peak; click a series in the legend to hide or show it. Made-up figures."
      panes={panes}
      dividers={dividers}
      toggleSeries
      rangeToggle
      credit={false}
    />
  );
}
