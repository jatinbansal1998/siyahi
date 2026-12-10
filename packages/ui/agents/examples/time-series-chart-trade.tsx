import { TimeSeriesChartCard, useFormat, type TimeSeriesChartPane } from "@siyahi/ui";

// A made-up morning of one-minute bars in a gold future, 09:00 to 15:00 IST, and the one trade a breakout rule took:
// the first half hour sets a range, entries are allowed from 09:30 to 12:00, and a close above the range buys.
// Times are seconds since 1970 (UTC); the chart writes them in the provider's time zone, IST by default.
const OPEN = Date.UTC(2026, 11, 9, 3, 30) / 1000;
const minute = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return OPEN + ((h - 9) * 60 + m) * 60;
};
const level = (i: number) =>
  i < 30
    ? 129_630 + Math.sin(i / 2.3) * 260
    : i < 160
      ? 129_700 + (i - 30) * 7 + Math.sin(i / 5) * 90
      : 130_610 - (i - 160) * 2.4 + Math.sin(i / 7) * 120;
const entry = minute("09:36");
const exit = minute("11:37");
const candles = Array.from({ length: 361 }, (_, i) => {
  const time = OPEN + i * 60;
  const open = level(i);
  const close = level(i + 1);
  const wick = 20 + (i % 4) * 9;
  const marker =
    time === entry
      ? { label: "in", position: "below" as const }
      : time === exit
        ? { label: "out", position: "above" as const }
        : undefined;
  return { time, open, close, high: Math.max(open, close) + wick, low: Math.min(open, close) - wick, marker };
});
const range = candles.slice(0, 30);
const rangeHigh = Math.max(...range.map(({ high }) => high));
const rangeLow = Math.min(...range.map(({ low }) => low));

export default function TimeSeriesChartTradeExample() {
  const { count } = useFormat();
  const panes: TimeSeriesChartPane[] = [
    {
      minHeight: 360,
      series: [{ type: "candlestick", label: "Gold mini", data: candles }],
      periods: [
        { from: minute("09:00"), to: minute("09:29"), low: rangeLow, high: rangeHigh, label: "range" },
        { from: minute("09:30"), to: minute("12:00"), label: "entries allowed" },
      ],
      levels: [{ value: 128_926, label: "stop", tone: "negative" }],
      format: count,
    },
  ];
  return (
    <TimeSeriesChartCard
      title="Bought the break above the opening range at 09:36, sold at 11:37"
      description="One-minute bars, times in IST. The box is the first half hour's range; the shade is when the rule may enter. Made-up figures."
      panes={panes}
      credit={false}
    />
  );
}
