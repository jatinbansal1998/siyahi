import { TimeSeriesChartCard, useFormat, type TimeSeriesChartPane } from "@siyahi/ui";

// Three made-up sessions of five-minute bars, 09:15 to 15:30 IST, a Friday then the Monday and Tuesday after it.
// The library sets bars side by side whatever the time between them; a hairline marks where each day starts.
const days = [Date.UTC(2026, 10, 27), Date.UTC(2026, 10, 30), Date.UTC(2026, 11, 1)];
const OPEN = (3 * 60 + 45) * 60;
let last = 24_300;
const candles = days.flatMap((day, d) =>
  Array.from({ length: 75 }, (_, i) => {
    // Each day opens away from the last close, as a night's news moves it.
    const open = i === 0 ? last + [0, -140, 95][d]! : last;
    const close = open + Math.sin((d * 75 + i) / 6) * 18 + Math.sin(i / 2.1) * 7;
    last = close;
    const wick = 6 + (i % 3) * 4;
    return {
      time: day / 1000 + OPEN + i * 300,
      open,
      close,
      high: Math.max(open, close) + wick,
      low: Math.min(open, close) - wick,
    };
  }),
);

export default function TimeSeriesChartSessionsExample() {
  const { count } = useFormat();
  const panes: TimeSeriesChartPane[] = [
    { series: [{ type: "candlestick", label: "Index", data: candles }], format: count },
  ];
  return (
    <TimeSeriesChartCard
      title="The index gapped down on Monday's open and back up on Tuesday's"
      description="Five-minute bars over three sessions, times in IST; a hairline marks each new day. Made-up figures."
      panes={panes}
      credit={false}
    />
  );
}
