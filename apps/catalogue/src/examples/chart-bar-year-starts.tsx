import { BarChartCard, signed, useFormat } from "@siyahi/ui";

// Two years of a bakery's monthly cash flow, in rupees; the numbers are made up for the catalogue.
const NET = [
  58_000, 130_000, 151_000, 48_000, 164_000, 96_000, 112_000, 114_000, 51_000, 122_000, 113_000, 180_000, 21_000,
  108_000, 89_000, 61_000, 57_000, 84_000, 160_000, 102_000, 153_000, 130_000, 146_000, 45_000,
];
const data = NET.map((net, i) => ({ month: new Date(Date.UTC(2024, 10 + i, 1)).toISOString().slice(0, 10), net }));
const yearNet = (from: string, to: string) =>
  data.filter(({ month }) => month >= from && month < to).reduce((sum, { net }) => sum + net, 0);

export default function ChartBarYearStartsExample() {
  const { money, moneyCompact, dateTime } = useFormat();
  return (
    <BarChartCard
      title="Cash kept each month, by financial year"
      description="Money in less money out, November 2024 to October 2026. Each line starts a financial year, with its total so far."
      data={data}
      xKey="month"
      xFormatter={(month) => dateTime(month, { month: "short", year: "numeric" })}
      series={[{ key: "net", label: "Cash kept", color: "var(--chart-1)" }]}
      valueFormatter={money}
      yTickFormatter={moneyCompact}
      referenceLines={[
        {
          x: "2025-04-01",
          edge: "start",
          label: `FY26 · ${signed(yearNet("2025-04-01", "2026-04-01"), moneyCompact)}`,
        },
        {
          x: "2026-04-01",
          edge: "start",
          label: `FY27 · ${signed(yearNet("2026-04-01", "2027-04-01"), moneyCompact)}`,
        },
      ]}
    />
  );
}
