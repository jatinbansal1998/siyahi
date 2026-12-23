import { FlowChartCard, useFormat, type FlowItem } from "@siyahi/ui";

// A café's money from each sales channel to what it paid for, this year; made-up figures.
const items: FlowItem[] = [
  { from: "Online orders", to: "Salaries", value: 940000 },
  { from: "Online orders", to: "Ingredients", value: 720000 },
  { from: "Online orders", to: "Delivery", value: 410000 },
  { from: "Counter sales", to: "Salaries", value: 860000 },
  { from: "Counter sales", to: "Ingredients", value: 530000 },
  { from: "Counter sales", to: "Rent", value: 600000 },
  { from: "Catering", to: "Ingredients", value: 280000 },
  { from: "Catering", to: "Savings", value: 350000 },
];
const paid = (to: string) => items.filter((item) => item.to === to).reduce((sum, { value }) => sum + value, 0);
const total = items.reduce((sum, { value }) => sum + value, 0);

export default function FlowChartExample() {
  const { moneyCompact, pct } = useFormat();
  return (
    <FlowChartCard
      title={`Salaries took ${pct(paid("Salaries") / total, 0)} of what came in`}
      description="Money from each sales channel to what it paid for, this year. Pick a band or a name for its amount."
      items={items}
      totalLabel="Money in, this year"
      valueFormatter={moneyCompact}
    />
  );
}
