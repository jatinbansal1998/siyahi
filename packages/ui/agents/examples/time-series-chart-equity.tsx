import { drawdowns, TimeSeriesChartCard, useFormat, type TimeSeriesChartPane } from "@siyahi/ui";

// A made-up strategy's running profit in points per lot, one value a trading day, and how far it sits below the
// best it had reached. drawdowns() keeps the peak so far; `fall` is the gap in points, as a running profit from
// zero has no share of its peak to give.
const days = Array.from({ length: 200 }, (_, i) => new Date(Date.UTC(2026, 4, 4 + i)))
  .filter((day) => ![0, 6].includes(day.getUTCDay()))
  .slice(0, 140)
  .map((day) => day.toISOString().slice(0, 10));
let total = 0;
const profit = days.map((time, i) => ({
  time,
  value: (total += Math.round(Math.sin(i / 6) * 70 + Math.sin(i / 2.3) * 45 + 18)),
}));
const below = drawdowns(profit.map(({ time, value }) => ({ x: time, level: value })));
const deepest = Math.min(...below.map(({ fall }) => fall ?? 0));

export default function TimeSeriesChartEquityExample() {
  const { count } = useFormat();
  const signed = (value: number) => `${value < 0 ? "−" : "+"}${count(Math.abs(value))}`;
  const panes: TimeSeriesChartPane[] = [
    {
      series: [{ type: "line", label: "Profit per lot", color: "var(--chart-1)", data: profit }],
      levels: [{ value: 0 }],
      format: signed,
    },
    {
      height: 140,
      series: [
        {
          type: "baseline",
          label: "Below its best",
          data: below.map(({ x, fall }) => ({ time: x, value: fall })),
        },
      ],
      levels: [{ value: deepest, label: "deepest", tone: "negative" }],
      format: signed,
    },
  ];
  return (
    <TimeSeriesChartCard
      title={`The strategy made ${signed(total)} points per lot, never more than ${count(-deepest)} below its best`}
      description="The running profit, and under it how far each day sat below the best the profit had reached. Made-up figures, May to November 2026."
      panes={panes}
      credit={false}
    />
  );
}
