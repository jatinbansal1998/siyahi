import { useState } from "react";
import {
  BarChartCard,
  Button,
  FloatingBar,
  FloatingBarRow,
  ToggleGroup,
  ToggleGroupItem,
  useFormat,
  type ChartSeries,
} from "@siyahi/ui";

const HORIZONS = ["1Y", "3Y", "5Y", "10Y", "15Y", "20Y", "Full"] as const;
type Horizon = (typeof HORIZONS)[number];
const YEARS: Record<Horizon, number> = { "1Y": 1, "3Y": 3, "5Y": 5, "10Y": 10, "15Y": 15, "20Y": 20, Full: 21 };

// Each view's indices with their compound yearly return over ten years, in US dollars; made-up figures.
const VIEWS = {
  "Core mix": [
    { index: "Nasdaq 100", yearly: 0.1824 },
    { index: "Gold", yearly: 0.1264 },
    { index: "S&P 500", yearly: 0.1229 },
    { index: "Nifty 50", yearly: 0.0876 },
  ],
  "India cap ladder": [
    { index: "Nifty Midcap 150", yearly: 0.1332 },
    { index: "Nifty Smallcap 250", yearly: 0.1108 },
    { index: "Nifty Smallcap 50", yearly: 0.0928 },
    { index: "Nifty 50", yearly: 0.0876 },
  ],
  "US against India": [
    { index: "Nasdaq 100", yearly: 0.1824 },
    { index: "S&P 500", yearly: 0.1229 },
    { index: "Nifty 50", yearly: 0.0876 },
  ],
  "Global and emerging": [
    { index: "S&P 500", yearly: 0.1229 },
    { index: "Nifty 50", yearly: 0.0876 },
    { index: "MSCI Emerging Markets", yearly: 0.0793 },
  ],
};
type View = keyof typeof VIEWS;
type Row = (typeof VIEWS)[View][number];

const returnSeries: ChartSeries<Row> = [{ key: "yearly", label: "Yearly return", color: "var(--chart-1)" }];
const growthSeries: ChartSeries<{ index: string; worth: number }> = [
  { key: "worth", label: "Value of $100", color: "var(--chart-2)" },
];

export default function FloatingBarRowsExample() {
  const [horizon, setHorizon] = useState<Horizon>("10Y");
  const [view, setView] = useState<View>("Core mix");
  const [compared, setCompared] = useState(false);
  const { pct, count } = useFormat();
  const years = YEARS[horizon];
  // A longer horizon pulls each figure towards the group's middle: enough to show both rows drive both charts.
  const rows = VIEWS[view].map(({ index, yearly }) => ({ index, yearly: yearly * (0.7 + 3 / (years + 9)) }));
  const hasBenchmark = rows.some(({ index }) => index === "S&P 500");
  return (
    <div id="returns-scope" className="flex h-96 flex-col gap-6 overflow-y-auto border px-4 pb-4">
      <FloatingBar placement="top" aria-label="Page controls" aria-controls="returns-scope">
        <FloatingBarRow label="Horizon">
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
        </FloatingBarRow>
        <FloatingBarRow label="View">
          <ToggleGroup
            value={[view]}
            onValueChange={([next]) => next && setView(next as View)}
            size="sm"
            spacing={0}
            aria-label="View"
          >
            {Object.keys(VIEWS).map((item) => (
              <ToggleGroupItem key={item} value={item}>
                {item}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button variant="outline" size="sm" disabled={!hasBenchmark} onClick={() => setCompared((on) => !on)}>
            {compared ? "Hide benchmark" : "Compare with S&P 500"}
          </Button>
        </FloatingBarRow>
      </FloatingBar>
      <BarChartCard
        title={
          horizon === "Full"
            ? "Yearly return over the full history"
            : `Yearly return over ${horizon.slice(0, -1)} years`
        }
        description="Compound yearly return in US dollars. Scroll down: both rows of controls stay at the head."
        horizontal
        data={rows}
        xKey="index"
        series={returnSeries}
        benchmark={compared && hasBenchmark ? "S&P 500" : undefined}
        valueFormatter={(value) => pct(value, 2)}
      />
      <BarChartCard
        title="What $100 became over the horizon"
        description="$100 grown at each index's yearly return"
        horizontal
        data={rows.map(({ index, yearly }) => ({ index, worth: 100 * (1 + yearly) ** years }))}
        xKey="index"
        series={growthSeries}
        valueFormatter={(value) => `$${count(Math.round(value))}`}
      />
    </div>
  );
}
