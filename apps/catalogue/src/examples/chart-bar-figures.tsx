import { BarChartCard, useFormat, type ChartSeries } from "@siyahi/ui";

// A café's sales by channel, and what a day brought in on average; made-up figures.
const data = [
  { month: "May", counter: 268000, online: 144000, day: 13300 },
  { month: "Jun", counter: 251000, online: 147500, day: 13280 },
  { month: "Jul", counter: 262000, online: 169200, day: 13910 },
  { month: "Aug", counter: 259000, online: 187800, day: 14410 },
  { month: "Sep", counter: 247000, online: 192100, day: 14640 },
  { month: "Oct", counter: 255000, online: 216900, day: 15220 },
];
type Row = (typeof data)[number];
const sum = (key: "counter" | "online") => data.reduce((total, row) => total + row[key], 0);

export default function ChartBarFiguresExample() {
  const { money, moneyCompact } = useFormat();
  const series: ChartSeries<Row> = [
    { key: "counter", label: "Counter", color: "var(--chart-1)", figure: moneyCompact(sum("counter")) },
    { key: "online", label: "Online", color: "var(--chart-2)", figure: moneyCompact(sum("online")) },
  ];
  // Each figure is the one that suits its series: a total for the bars, the latest for the line.
  const lines: ChartSeries<Row> = [
    { key: "day", label: "A day", color: "var(--chart-3)", yAxis: "right", figure: money(data.at(-1)!.day) },
  ];
  return (
    <BarChartCard
      title="Sales by channel"
      description="Figures under the chart are the six months' totals, and October's average day"
      data={data}
      xKey="month"
      series={series}
      lines={lines}
      stacked
      valueFormatter={money}
      yTickFormatter={moneyCompact}
      rightAxis={{ valueFormatter: money, tickFormatter: moneyCompact }}
      height={256}
    />
  );
}
