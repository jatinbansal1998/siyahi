import { TimeSeriesChartCard, useFormat, type TimeSeriesChartPane } from "@siyahi/ui";

// A made-up share's rise in five waves, as a wave count reads it: the turning points it labels, the price that
// proves it wrong, the prices the pattern itself sets, and the channel its waves 2 and 4 draw.
// The first turn is the fall before the count, shown as context.
const path = [
  { day: 0, price: 109, label: "" },
  { day: 12, price: 100, label: "" },
  { day: 38, price: 131, label: "1" },
  { day: 56, price: 112, label: "2" },
  { day: 100, price: 176, label: "3" },
  { day: 122, price: 151, label: "4" },
  { day: 151, price: 168, label: "5" },
];
const turns = path.slice(1);
const days = Array.from({ length: 220 }, (_, i) => new Date(Date.UTC(2026, 0, 5 + i)))
  .filter((day) => ![0, 6].includes(day.getUTCDay()))
  .slice(0, 152)
  .map((day) => day.toISOString().slice(0, 10));
// Straight between the turns, with a small wobble, so each turn is the highest or lowest bar near it.
const level = (i: number) => {
  const next = path.findIndex(({ day }) => day >= i);
  const to = path[Math.max(next, 1)] ?? path[1]!;
  const from = path[Math.max(next, 1) - 1] ?? path[0]!;
  const t = (i - from.day) / (to.day - from.day || 1);
  return from.price + (to.price - from.price) * t + Math.sin(i * 1.7) * 1.2 * Math.sin(Math.PI * t);
};
const candles = days.map((time, i) => {
  const open = level(Math.max(i - 1, 0));
  const close = level(i);
  return { time, open, close, high: Math.max(open, close) + 1, low: Math.min(open, close) - 1 };
});
const at = (day: number) => days[day] ?? days.at(-1)!;
const point = ({ day, price, label }: (typeof turns)[number]) => ({ time: at(day), value: price, label });

export default function TimeSeriesChartWavesExample() {
  const { money } = useFormat();
  const done = turns.slice(0, 5);
  const running = turns.slice(4);
  const panes: TimeSeriesChartPane[] = [
    {
      minHeight: 360,
      series: [
        { type: "candlestick", label: "Price", data: candles },
        // The larger count the whole rise sits in: context, so thin.
        {
          label: "Larger count",
          color: "var(--muted-foreground)",
          weight: "thin",
          data: [
            { time: at(0), value: 109, label: "(1)" },
            { time: at(12), value: 100, label: "(2)" },
            { time: at(151), value: 168 },
          ],
        },
        { label: "Count", color: "var(--chart-1)", weight: "bold", data: done.map(point) },
        // The last wave has not ended: dashed, as it moves with the price.
        { label: "Running wave", color: "var(--chart-1)", stroke: "dashed", data: running.map(point) },
      ],
      levels: [
        { value: 151, label: "Wrong below", tone: "negative", stroke: "solid" },
        { value: 176, label: "End of wave 3", tone: "warning" },
        { value: 189, label: "62% of past swings" },
      ],
      trendLines: [{ from: { time: at(56), value: 112 }, to: { time: at(122), value: 151 }, extend: true }],
      format: (value) => money(value),
    },
  ];
  return (
    <TimeSeriesChartCard
      title="A rise in five waves, still in its fifth"
      description="Candles with a wave count drawn over them: labelled turning points, the running wave dashed, the larger count thin behind it, the price that proves the count wrong in the loss colour, and the channel through waves 2 and 4. Opened from just before the count starts, with room after the last bar. Made-up figures."
      panes={panes}
      range={{ from: at(4) }}
      spaceAfter={8}
      rangeToggle
      yScale="log"
      credit={false}
    />
  );
}
