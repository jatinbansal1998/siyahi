import { MetricStrip, PeriodStepper, useFormat, type Period } from "@siyahi/ui";
import { useState } from "react";

// A café's sales by month, oldest first; made-up figures.
const sales = [
  { value: "2026-05", label: "May 2026", total: 412000, orders: 1610 },
  { value: "2026-06", label: "Jun 2026", total: 398500, orders: 1544 },
  { value: "2026-07", label: "Jul 2026", total: 431200, orders: 1702 },
  { value: "2026-08", label: "Aug 2026", total: 446800, orders: 1745 },
  { value: "2026-09", label: "Sep 2026", total: 439100, orders: 1698 },
  { value: "2026-10", label: "Oct 2026", total: 471900, orders: 1813 },
] satisfies (Period & { total: number; orders: number })[];

export default function PeriodStepperExample() {
  const [month, setMonth] = useState("2026-09");
  const { money, count } = useFormat();
  const index = sales.findIndex(({ value }) => value === month);
  const now = sales[index]!;
  const before = sales[index - 1];
  return (
    <div className="flex flex-col gap-4">
      <PeriodStepper label="Month" periods={sales} value={month} onValueChange={setMonth} />
      <MetricStrip
        items={[
          {
            label: "Sales",
            value: money(now.total),
            change: before && now.total / before.total - 1,
            note: before ? `on ${before.label}` : "the first month on record",
          },
          { label: "Orders", value: count(now.orders) },
        ]}
      />
    </div>
  );
}
