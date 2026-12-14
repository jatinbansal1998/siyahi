import { useState } from "react";
import { ScatterChartCard, useFormat, type ScatterPoint } from "@siyahi/ui";

// Eight made-up equity sectors over five weekly snapshots on a Relative Rotation Graph:
// across is relative strength ratio (100 = benchmark), up is relative strength momentum (100 = steady).
const sectors: ScatterPoint[] = [
  {
    name: "Health Care",
    x: 102.8,
    y: 102.1,
    trail: [
      { x: 100.1, y: 100.8, label: "4 wk ago" },
      { x: 100.9, y: 101.4, label: "3 wk ago" },
      { x: 101.6, y: 101.9, label: "2 wk ago" },
      { x: 102.2, y: 102.2, label: "1 wk ago" },
      { x: 102.8, y: 102.1, label: "Now" },
    ],
  },
  {
    name: "Information Technology",
    x: 101.4,
    y: 101.1,
    trail: [
      { x: 99.3, y: 100.4, label: "4 wk ago" },
      { x: 99.8, y: 100.9, label: "3 wk ago" },
      { x: 100.4, y: 101.3, label: "2 wk ago" },
      { x: 101.0, y: 101.3, label: "1 wk ago" },
      { x: 101.4, y: 101.1, label: "Now" },
    ],
  },
  {
    name: "Consumer Staples",
    x: 98.4,
    y: 101.6,
    trail: [
      { x: 97.6, y: 99.2, label: "4 wk ago" },
      { x: 97.7, y: 99.9, label: "3 wk ago" },
      { x: 97.9, y: 100.6, label: "2 wk ago" },
      { x: 98.1, y: 101.2, label: "1 wk ago" },
      { x: 98.4, y: 101.6, label: "Now" },
    ],
  },
  {
    name: "Financial Services",
    x: 99.2,
    y: 100.6,
    trail: [
      { x: 98.6, y: 99.4, label: "4 wk ago" },
      { x: 98.7, y: 99.7, label: "3 wk ago" },
      { x: 98.8, y: 100.1, label: "2 wk ago" },
      { x: 99.0, y: 100.4, label: "1 wk ago" },
      { x: 99.2, y: 100.6, label: "Now" },
    ],
  },
  {
    name: "Automobiles",
    x: 102.1,
    y: 98.9,
    trail: [
      { x: 102.9, y: 100.7, label: "4 wk ago" },
      { x: 102.8, y: 100.2, label: "3 wk ago" },
      { x: 102.6, y: 99.7, label: "2 wk ago" },
      { x: 102.4, y: 99.3, label: "1 wk ago" },
      { x: 102.1, y: 98.9, label: "Now" },
    ],
  },
  {
    name: "Energy",
    x: 100.8,
    y: 98.2,
    trail: [
      { x: 101.9, y: 99.6, label: "4 wk ago" },
      { x: 101.7, y: 99.2, label: "3 wk ago" },
      { x: 101.4, y: 98.8, label: "2 wk ago" },
      { x: 101.1, y: 98.5, label: "1 wk ago" },
      { x: 100.8, y: 98.2, label: "Now" },
    ],
  },
  {
    name: "Real Estate",
    x: 97.4,
    y: 98.1,
    trail: [
      { x: 99.1, y: 99.2, label: "4 wk ago" },
      { x: 98.7, y: 98.8, label: "3 wk ago" },
      { x: 98.3, y: 98.5, label: "2 wk ago" },
      { x: 97.8, y: 98.3, label: "1 wk ago" },
      { x: 97.4, y: 98.1, label: "Now" },
    ],
  },
  {
    name: "Metals",
    x: 98.6,
    y: 97.5,
    trail: [
      { x: 99.8, y: 98.9, label: "4 wk ago" },
      { x: 99.5, y: 98.5, label: "3 wk ago" },
      { x: 99.2, y: 98.1, label: "2 wk ago" },
      { x: 98.9, y: 97.8, label: "1 wk ago" },
      { x: 98.6, y: 97.5, label: "Now" },
    ],
  },
];

export default function ScatterChartTrailsExample() {
  const [selected, setSelected] = useState<ScatterPoint | null>(null);
  const { fixed } = useFormat();
  return (
    <ScatterChartCard
      title="Sector rotation against Nifty 50"
      description="Five-week relative strength trajectories ending at each sector's head dot; 100 marks the benchmark. Hover or tap a sector to isolate its path. Made-up figures."
      points={sectors}
      height={400}
      xLabel="Relative strength ratio"
      yLabel="Relative strength momentum"
      xFormatter={(value) => fixed(value, 1)}
      yFormatter={(value) => fixed(value, 1)}
      selected={selected}
      onSelect={setSelected}
      quadrants={{
        x: 100,
        y: 100,
        labels: {
          topLeft: "Improving",
          topRight: "Leading",
          bottomLeft: "Lagging",
          bottomRight: "Weakening",
        },
        tones: {
          topLeft: "accent",
          topRight: "positive",
          bottomLeft: "negative",
          bottomRight: "warning",
        },
      }}
      footer={
        <p data-slot="scatter-trail-selection" aria-live="polite" className="tabular-nums">
          {selected ? (
            <>
              <span className="font-medium">{selected.name}</span> · ratio {fixed(selected.x, 1)} · momentum{" "}
              {fixed(selected.y ?? 0, 1)}
            </>
          ) : (
            <span className="text-muted-foreground">Hover or tap a sector to highlight its five-week trail</span>
          )}
        </p>
      }
    />
  );
}
