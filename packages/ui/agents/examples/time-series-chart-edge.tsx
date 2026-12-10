import { TimeSeriesChartCard, useFormat, type TimeSeriesChartPane } from "@siyahi/ui";

// A made-up trading rule against the one it replaced, trade by trade: the points per lot the new rule made more
// than the old, added up each session. Most sessions the two rules trade alike and the total stands still.
const moves: Record<number, number> = { 21: -360, 26: 500, 72: 120, 80: 380, 86: 60, 90: -40 };
const sessions = Array.from({ length: 140 }, (_, i) => new Date(Date.UTC(2026, 7, 3 + i)))
  .filter((day) => ![0, 6].includes(day.getUTCDay()))
  .slice(0, 93)
  .map((day) => day.toISOString().slice(0, 10));
let total = 0;
const edge = sessions.map((time, i) => ({ time, value: (total += moves[i] ?? 0) }));
const fourWeeksBack = new Date(Date.parse(edge.at(-1)!.time) - 28 * 86_400_000).toISOString().slice(0, 10);

export default function TimeSeriesChartEdgeExample() {
  const { count } = useFormat();
  const signed = (value: number) => `${value < 0 ? "−" : "+"}${count(Math.abs(value))}`;
  const panes: TimeSeriesChartPane[] = [
    {
      series: [{ type: "baseline", label: "New rule ahead by", data: edge, curve: "step" }],
      levels: [{ value: 0 }],
      periods: [{ from: fourWeeksBack, label: "last 4 weeks" }],
      format: signed,
    },
  ];
  return (
    <TimeSeriesChartCard
      title="The new rule is ahead by 660 points since August"
      description="Points per lot the new rule made more than the old one, added up trade by trade. Above zero the new rule is ahead; a step up is a session it helped, a step down one it cost. Made-up figures."
      panes={panes}
      credit={false}
    />
  );
}
