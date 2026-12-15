import { useState } from "react";
import {
  BarChartCard,
  ToggleGroup,
  ToggleGroupItem,
  signed,
  useFormat,
  type ChartAnnotation,
  type ChartPeriod,
  type ChartSeries,
} from "@siyahi/ui";

// Daily index futures open interest (contracts), Nifty 50 close and cash equity net flows (rupees) across 40 trading
// days from mid-October to mid-December 2026: shorts unwind into a rally as cash buying turns positive. Made-up figures.
const rows = [
  { date: "2026-10-15", long: 42_000, short: 274_000, nifty: 23_180, netFlow: -680e7 },
  { date: "2026-10-16", long: 44_000, short: 276_000, nifty: 23_290, netFlow: -2_450e7 },
  { date: "2026-10-19", long: 41_000, short: 275_000, nifty: 23_080, netFlow: 1_920e7 },
  { date: "2026-10-20", long: 40_000, short: 272_000, nifty: 22_990, netFlow: -420e7 },
  { date: "2026-10-21", long: 39_000, short: 278_000, nifty: 22_920, netFlow: 1_640e7 },
  { date: "2026-10-22", long: 43_000, short: 279_000, nifty: 22_880, netFlow: -310e7 },
  { date: "2026-10-23", long: 45_000, short: 277_000, nifty: 23_040, netFlow: 1_850e7 },
  { date: "2026-10-26", long: 41_000, short: 283_000, nifty: 22_980, netFlow: -780e7 },
  { date: "2026-10-27", long: 36_000, short: 234_000, nifty: 22_960, netFlow: 9_840e7 },
  { date: "2026-10-28", long: 42_000, short: 236_000, nifty: 23_150, netFlow: 2_310e7 },
  { date: "2026-10-29", long: 40_000, short: 244_000, nifty: 23_210, netFlow: -640e7 },
  { date: "2026-10-30", long: 38_000, short: 240_000, nifty: 23_580, netFlow: 4_120e7 },
  { date: "2026-11-02", long: 37_000, short: 225_000, nifty: 23_920, netFlow: 3_460e7 },
  { date: "2026-11-03", long: 40_000, short: 205_000, nifty: 24_360, netFlow: 5_980e7 },
  { date: "2026-11-04", long: 46_000, short: 174_000, nifty: 24_790, netFlow: 6_840e7 },
  { date: "2026-11-05", long: 68_000, short: 112_000, nifty: 25_090, netFlow: 14_920e7 },
  { date: "2026-11-06", long: 64_000, short: 98_000, nifty: 25_140, netFlow: 2_410e7 },
  { date: "2026-11-09", long: 56_000, short: 100_000, nifty: 25_080, netFlow: 13_640e7 },
  { date: "2026-11-10", long: 54_000, short: 94_000, nifty: 25_220, netFlow: 6_180e7 },
  { date: "2026-11-11", long: 58_000, short: 82_000, nifty: 25_340, netFlow: 12_890e7 },
  { date: "2026-11-12", long: 68_000, short: 66_000, nifty: 25_410, netFlow: 6_420e7 },
  { date: "2026-11-13", long: 62_000, short: 64_000, nifty: 25_260, netFlow: 4_820e7 },
  { date: "2026-11-16", long: 60_000, short: 64_000, nifty: 25_380, netFlow: 4_190e7 },
  { date: "2026-11-17", long: 64_000, short: 70_000, nifty: 25_490, netFlow: 9_640e7 },
  { date: "2026-11-18", long: 68_000, short: 72_000, nifty: 25_620, netFlow: 8_240e7 },
  { date: "2026-11-19", long: 74_000, short: 70_000, nifty: 25_540, netFlow: 7_310e7 },
  { date: "2026-11-20", long: 82_000, short: 66_000, nifty: 25_860, netFlow: 10_480e7 },
  { date: "2026-11-23", long: 80_000, short: 72_000, nifty: 25_440, netFlow: 7_960e7 },
  { date: "2026-11-24", long: 42_000, short: 86_000, nifty: 25_810, netFlow: 1_940e7 },
  { date: "2026-11-25", long: 44_000, short: 88_000, nifty: 25_980, netFlow: 6_280e7 },
  { date: "2026-11-26", long: 48_000, short: 88_000, nifty: 25_840, netFlow: 3_120e7 },
  { date: "2026-11-27", long: 46_000, short: 86_000, nifty: 26_120, netFlow: 10_820e7 },
  { date: "2026-12-01", long: 48_000, short: 84_000, nifty: 25_910, netFlow: -410e7 },
  { date: "2026-12-02", long: 44_000, short: 92_000, nifty: 25_720, netFlow: 2_640e7 },
  { date: "2026-12-03", long: 46_000, short: 94_000, nifty: 25_780, netFlow: 420e7 },
  { date: "2026-12-04", long: 48_000, short: 92_000, nifty: 25_890, netFlow: -220e7 },
  { date: "2026-12-07", long: 50_000, short: 90_000, nifty: 25_960, netFlow: 3_410e7 },
  { date: "2026-12-08", long: 52_000, short: 90_000, nifty: 25_920, netFlow: -9_640e7 },
  { date: "2026-12-10", long: 54_000, short: 88_000, nifty: 25_810, netFlow: 5_210e7 },
  { date: "2026-12-14", long: 56_000, short: 84_000, nifty: 25_932, netFlow: 6_840e7 },
];
type Row = (typeof rows)[number];

const positioningSeries: ChartSeries<Row> = [
  { key: "long", label: "Index futures long (left)", color: "var(--positive)" },
  { key: "short", label: "Index futures short (left)", color: "var(--negative)" },
];

const indexLine: ChartSeries<Row> = [
  { key: "nifty", label: "Nifty 50 close (right)", color: "var(--chart-1)", yAxis: "right" },
];

const flowSeries: ChartSeries<Row> = [
  {
    key: "netFlow",
    label: "Net cash buying",
    negativeLabel: "Net cash selling",
    color: "var(--positive)",
    negativeColor: "var(--negative)",
  },
];

const ticks = ["2026-10-15", "2026-11-04", "2026-11-24", "2026-12-14"];
const periods: ChartPeriod<string>[] = [{ from: "2026-10-26", to: "2026-11-12", label: "short-covering rally" }];
const annotations: ChartAnnotation<string>[] = [
  { x: "2026-10-26", label: "3.2L total", color: "var(--negative)" },
  { x: "2026-11-13", label: "down to 1.3L" },
  { x: "2026-12-14", y: 25_932, yAxis: "right", label: "Nifty 25,932", color: "var(--chart-1)" },
];

export default function ChartBarDualAxisExample() {
  const { count, countCompact, dateTime, fixed, moneyCompact } = useFormat();
  const [mode, setMode] = useState<"contracts" | "share">("contracts");
  const shortDay = (iso: string) => dateTime(iso, { day: "numeric", month: "short", timeZone: "UTC" });
  const fullDay = (iso: string) => dateTime(iso, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return (
    <div className="flex flex-col gap-4">
      <BarChartCard
        title="Nifty 50 climbed as foreign index futures shorts unwound"
        description={
          mode === "contracts"
            ? "Daily foreign institutional investor index futures open interest in contracts (left) against the Nifty 50 close (right)"
            : "Daily long and short share of index futures open interest (left, 0–100%) against the Nifty 50 close (right)"
        }
        action={
          <ToggleGroup
            value={[mode]}
            onValueChange={([next]) => {
              if (next === "contracts" || next === "share") setMode(next);
            }}
            variant="outline"
            size="sm"
            aria-label="Bar scale"
          >
            <ToggleGroupItem value="contracts">Contracts</ToggleGroupItem>
            <ToggleGroupItem value="share">100% share</ToggleGroupItem>
          </ToggleGroup>
        }
        data={rows}
        xKey="date"
        xTicks={ticks}
        xFormatter={shortDay}
        xTooltipFormatter={fullDay}
        series={positioningSeries}
        lines={indexLine}
        stacked={mode === "share" ? "percent" : true}
        curve="linear"
        legendPosition="top"
        valueFormatter={count}
        yTickFormatter={mode === "contracts" ? countCompact : undefined}
        yLabel={mode === "contracts" ? "Contracts" : "Share"}
        rightAxis={{
          label: "Nifty 50",
          valueFormatter: (value) => fixed(value, 0),
          tickFormatter: (value) => fixed(value, 0),
        }}
        periods={periods}
        annotations={mode === "contracts" ? annotations : undefined}
        height={288}
        syncId="fii-futures-flows"
      />
      <BarChartCard
        title="Foreign cash equity flows turned positive across November"
        description="Daily net cash equity buying above zero and selling below it. Hover either chart to read both on the same day."
        data={rows}
        xKey="date"
        xTicks={ticks}
        xFormatter={shortDay}
        xTooltipFormatter={fullDay}
        series={flowSeries}
        legendPosition="top"
        valueFormatter={(value) => signed(value, (size) => moneyCompact(size))}
        yTickFormatter={(value, scale) => signed(value, (size) => moneyCompact(size, scale))}
        height={220}
        syncId="fii-futures-flows"
      />
    </div>
  );
}
