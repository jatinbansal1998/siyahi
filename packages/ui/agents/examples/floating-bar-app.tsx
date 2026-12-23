import { useState } from "react";
import { BarChartCard, FloatingBar, ToggleGroup, ToggleGroupItem, useFormat, type ChartSeries } from "@siyahi/ui";

const HORIZONS = ["1Y", "3Y", "5Y", "10Y"] as const;
type Horizon = (typeof HORIZONS)[number];

// Compound yearly return over each horizon, in US dollars; made-up figures.
const RETURNS: Record<Horizon, { index: string; yearly: number }[]> = {
  "1Y": [
    { index: "Gold", yearly: 0.312 },
    { index: "S&P 500", yearly: 0.148 },
    { index: "Nifty 50", yearly: 0.041 },
  ],
  "3Y": [
    { index: "Gold", yearly: 0.214 },
    { index: "S&P 500", yearly: 0.176 },
    { index: "Nifty 50", yearly: 0.082 },
  ],
  "5Y": [
    { index: "Gold", yearly: 0.147 },
    { index: "S&P 500", yearly: 0.139 },
    { index: "Nifty 50", yearly: 0.094 },
  ],
  "10Y": [
    { index: "Gold", yearly: 0.126 },
    { index: "S&P 500", yearly: 0.123 },
    { index: "Nifty 50", yearly: 0.088 },
  ],
};

const series: ChartSeries<{ index: string; yearly: number }> = [
  { key: "yearly", label: "Yearly return", color: "var(--chart-1)" },
];

// A page inside an AppShell. Its horizon sits in the app's bar, though the page writes it first among its blocks.
export default function FloatingBarAppExample() {
  const [horizon, setHorizon] = useState<Horizon>("10Y");
  const { pct } = useFormat();
  return (
    <div id="app-returns" className="flex flex-col gap-6">
      <FloatingBar placement="bar" label="Horizon" aria-label="Returns horizon" aria-controls="app-returns">
        <ToggleGroup
          value={[horizon]}
          onValueChange={([next]) => next && setHorizon(next as Horizon)}
          size="sm"
          spacing={0}
          aria-label="Horizon"
        >
          {HORIZONS.map((item) => (
            <ToggleGroupItem key={item} value={item}>
              {item}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FloatingBar>
      <BarChartCard
        title={`Yearly return over ${horizon === "1Y" ? "a year" : `${horizon.slice(0, -1)} years`}`}
        description="Compound yearly return in US dollars. Its horizon is in the bar at the top of this page."
        horizontal
        data={RETURNS[horizon]}
        xKey="index"
        series={series}
        valueFormatter={(value) => pct(value)}
      />
    </div>
  );
}
