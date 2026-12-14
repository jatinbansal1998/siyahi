import { useMemo, useState } from "react";
import {
  ScatterChartCard,
  ToggleGroup,
  ToggleGroupItem,
  useFormat,
  type ScatterPoint,
  type ScatterTrailSelection,
} from "@siyahi/ui";

// Eight made-up equity sectors over five weekly snapshots on a Relative Rotation Graph:
// across is relative strength ratio (100 = benchmark), up is relative strength momentum (100 = steady).
const sectors: ScatterPoint[] = [
  {
    name: "Health Care",
    x: 102.8,
    y: 102.1,
    trail: [
      { x: 100.1, y: 100.8, label: "13 Nov" },
      { x: 100.9, y: 101.4, label: "20 Nov" },
      { x: 101.6, y: 101.9, label: "27 Nov" },
      { x: 102.2, y: 102.2, label: "4 Dec" },
      { x: 102.8, y: 102.1, label: "11 Dec" },
    ],
  },
  {
    name: "Information Technology",
    x: 101.4,
    y: 101.1,
    trail: [
      { x: 99.3, y: 100.4, label: "13 Nov" },
      { x: 99.8, y: 100.9, label: "20 Nov" },
      { x: 100.4, y: 101.3, label: "27 Nov" },
      { x: 101.0, y: 101.3, label: "4 Dec" },
      { x: 101.4, y: 101.1, label: "11 Dec" },
    ],
  },
  {
    name: "Consumer Staples",
    x: 98.4,
    y: 101.6,
    trail: [
      { x: 97.6, y: 99.2, label: "13 Nov" },
      { x: 97.7, y: 99.9, label: "20 Nov" },
      { x: 97.9, y: 100.6, label: "27 Nov" },
      { x: 98.1, y: 101.2, label: "4 Dec" },
      { x: 98.4, y: 101.6, label: "11 Dec" },
    ],
  },
  {
    name: "Financial Services",
    x: 99.2,
    y: 100.6,
    trail: [
      { x: 98.6, y: 99.4, label: "13 Nov" },
      { x: 98.7, y: 99.7, label: "20 Nov" },
      { x: 98.8, y: 100.1, label: "27 Nov" },
      { x: 99.0, y: 100.4, label: "4 Dec" },
      { x: 99.2, y: 100.6, label: "11 Dec" },
    ],
  },
  {
    name: "Automobiles",
    x: 102.1,
    y: 98.9,
    trail: [
      { x: 102.9, y: 100.7, label: "13 Nov" },
      { x: 102.8, y: 100.2, label: "20 Nov" },
      { x: 102.6, y: 99.7, label: "27 Nov" },
      { x: 102.4, y: 99.3, label: "4 Dec" },
      { x: 102.1, y: 98.9, label: "11 Dec" },
    ],
  },
  {
    name: "Energy",
    x: 100.8,
    y: 98.2,
    trail: [
      { x: 101.9, y: 99.6, label: "13 Nov" },
      { x: 101.7, y: 99.2, label: "20 Nov" },
      { x: 101.4, y: 98.8, label: "27 Nov" },
      { x: 101.1, y: 98.5, label: "4 Dec" },
      { x: 100.8, y: 98.2, label: "11 Dec" },
    ],
  },
  {
    name: "Real Estate",
    x: 97.4,
    y: 98.1,
    trail: [
      { x: 99.1, y: 99.2, label: "13 Nov" },
      { x: 98.7, y: 98.8, label: "20 Nov" },
      { x: 98.3, y: 98.5, label: "27 Nov" },
      { x: 97.8, y: 98.3, label: "4 Dec" },
      { x: 97.4, y: 98.1, label: "11 Dec" },
    ],
  },
  {
    name: "Metals",
    x: 98.6,
    y: 97.5,
    trail: [
      { x: 99.8, y: 98.9, label: "13 Nov" },
      { x: 99.5, y: 98.5, label: "20 Nov" },
      { x: 99.2, y: 98.1, label: "27 Nov" },
      { x: 98.9, y: 97.8, label: "4 Dec" },
      { x: 98.6, y: 97.5, label: "11 Dec" },
    ],
  },
];

type TrailWindow = "3W" | "5W";

export default function ScatterChartTrailsExample() {
  const [weeks, setWeeks] = useState<TrailWindow>("5W");
  const [selected, setSelected] = useState<ScatterPoint | null>(null);
  const [trailStop, setTrailStop] = useState<ScatterTrailSelection<ScatterPoint> | null>(null);
  const { fixed } = useFormat();
  const visibleSectors = useMemo(() => {
    const count = weeks === "3W" ? 3 : 5;
    return sectors.map(({ name, x, y, trail }) => ({ name, x, y, trail: trail?.slice(-count) }));
  }, [weeks]);
  return (
    <ScatterChartCard
      title="Sector rotation against Nifty 50"
      description="Five weekly relative strength snapshots ending at each sector's head dot; 100 marks the benchmark. Hover or tap a head or any trail dot to inspect each week's coordinates. Made-up figures."
      action={
        <ToggleGroup
          value={[weeks]}
          onValueChange={([next]) => {
            if (next === "3W" || next === "5W") {
              setWeeks(next);
              setSelected(null);
            }
          }}
          variant="outline"
          size="sm"
          aria-label="Trail length"
        >
          <ToggleGroupItem value="3W">3W</ToggleGroupItem>
          <ToggleGroupItem value="5W">5W</ToggleGroupItem>
        </ToggleGroup>
      }
      points={visibleSectors}
      height={400}
      xLabel="Relative strength ratio"
      yLabel="Relative strength momentum"
      xFormatter={(value) => fixed(value, 1)}
      yFormatter={(value) => fixed(value, 1)}
      selected={selected}
      onSelect={(point) => {
        setSelected(point);
        setTrailStop(null);
      }}
      onSelectTrailPoint={setTrailStop}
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
        <div data-slot="scatter-trail-selection" aria-live="polite" className="grid gap-1 tabular-nums">
          {selected ? (
            <>
              <p>
                <span className="font-medium">{selected.name}</span>
                {trailStop ? (
                  <>
                    {" "}
                    · {trailStop.step.label ?? `Stop ${trailStop.index + 1}`}: ratio {fixed(trailStop.step.x, 1)},
                    momentum {fixed(trailStop.step.y, 1)}
                  </>
                ) : (
                  <>
                    {" "}
                    · ratio {fixed(selected.x, 1)} · momentum {fixed(selected.y ?? 0, 1)}
                  </>
                )}
              </p>
              {selected.trail && (
                <p className="text-xs text-muted-foreground">
                  {selected.trail
                    .map(
                      (step, index) =>
                        `${step.label ?? `Stop ${index + 1}`} (${fixed(step.x, 1)}, ${fixed(step.y, 1)})`,
                    )
                    .join(" → ")}
                </p>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">
              Hover or tap a sector or any trail dot to inspect its weekly path
            </span>
          )}
        </div>
      }
    />
  );
}
