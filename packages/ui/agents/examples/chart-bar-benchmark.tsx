import { BarChartCard, useFormat, type ChartSeries } from "@siyahi/ui";

// Each index's compound yearly return over ten years, in US dollars; made-up figures.
const data = [
  { index: "Nasdaq 100", yearly: 0.1824 },
  { index: "Nifty Midcap 150", yearly: 0.1332 },
  { index: "Gold", yearly: 0.1264 },
  { index: "S&P 500", yearly: 0.1229 },
  { index: "Nifty Smallcap 250", yearly: 0.1108 },
  { index: "Silver", yearly: 0.1037 },
  { index: "Nifty Smallcap 50", yearly: 0.0928 },
  { index: "Nifty 50", yearly: 0.0876 },
  { index: "MSCI Emerging Markets", yearly: 0.0793 },
];
const BENCHMARK = "S&P 500";
const SUBJECT = "Nifty 50";
const yearlyOf = (index: string) => data.find((row) => row.index === index)?.yearly ?? 0;

const series: ChartSeries<(typeof data)[number]> = [{ key: "yearly", label: "Yearly return", color: "var(--chart-1)" }];

export default function ChartBarBenchmarkExample() {
  const { pct, fixed } = useFormat();
  const gap = (yearlyOf(BENCHMARK) - yearlyOf(SUBJECT)) * 100;
  return (
    <BarChartCard
      title={`${SUBJECT} trailed ${BENCHMARK} by ${fixed(gap, 1)} points a year`}
      description={`Compound yearly return over ten years, in US dollars. The dashed line is ${BENCHMARK}, in grey.`}
      horizontal
      data={data}
      xKey="index"
      series={series}
      benchmark={BENCHMARK}
      valueFormatter={(value) => pct(value, 2)}
    />
  );
}
