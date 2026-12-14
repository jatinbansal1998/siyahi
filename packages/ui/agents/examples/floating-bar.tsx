import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataList,
  DataListItem,
  Delta,
  FloatingBar,
  MetricStrip,
  PageSection,
  PanelGrid,
  ToggleGroup,
  ToggleGroupItem,
  useFormat,
  type MetricStripItem,
} from "@siyahi/ui";

const RANGES = ["1D", "1W", "1M", "3M", "YTD", "1Y", "3Y"] as const;
type Range = (typeof RANGES)[number];

interface Snapshot {
  window: string;
  move: number;
  advancers: number;
  high: number;
  low: number;
  leader: string;
  leaderMove: number;
  laggard: string;
  laggardMove: number;
}

const SNAPSHOTS: Record<Range, Snapshot> = {
  "1D": {
    window: "Today",
    move: 0.006,
    advancers: 32,
    high: 24418.2,
    low: 24190.4,
    leader: "Information technology",
    leaderMove: 0.019,
    laggard: "Metals",
    laggardMove: -0.011,
  },
  "1W": {
    window: "Last 5 sessions",
    move: 0.018,
    advancers: 36,
    high: 24418.2,
    low: 23840.1,
    leader: "Financial services",
    leaderMove: 0.034,
    laggard: "Energy",
    laggardMove: -0.014,
  },
  "1M": {
    window: "Last 30 days",
    move: -0.012,
    advancers: 21,
    high: 24890.5,
    low: 23510.8,
    leader: "Pharmaceuticals",
    leaderMove: 0.041,
    laggard: "Automobiles",
    laggardMove: -0.052,
  },
  "3M": {
    window: "Last 3 months",
    move: 0.044,
    advancers: 34,
    high: 25110.0,
    low: 22980.3,
    leader: "Information technology",
    leaderMove: 0.096,
    laggard: "Fast moving consumer goods",
    laggardMove: -0.038,
  },
  YTD: {
    window: "Year to date",
    move: 0.089,
    advancers: 39,
    high: 25110.0,
    low: 21845.6,
    leader: "Pharmaceuticals",
    leaderMove: 0.164,
    laggard: "Fast moving consumer goods",
    laggardMove: -0.021,
  },
  "1Y": {
    window: "Last 12 months",
    move: 0.142,
    advancers: 41,
    high: 25110.0,
    low: 20712.4,
    leader: "Automobiles",
    leaderMove: 0.285,
    laggard: "Media",
    laggardMove: -0.064,
  },
  "3Y": {
    window: "Last 3 years",
    move: 0.436,
    advancers: 45,
    high: 25110.0,
    low: 16828.9,
    leader: "Capital goods",
    leaderMove: 0.912,
    laggard: "Media",
    laggardMove: 0.042,
  },
};

export default function FloatingBarExample() {
  const [range, setRange] = useState<Range>("1Y");
  const { fixed } = useFormat();
  const snap = SNAPSHOTS[range];
  const metrics: MetricStripItem[] = [
    { label: "Index close", value: fixed(24312.45, 2), change: snap.move, note: snap.window },
    { label: "Advancers", value: `${snap.advancers} of 50`, note: "Members up over the window" },
    { label: "Period high", value: fixed(snap.high, 2), note: `Low ${fixed(snap.low, 2)}` },
  ];

  return (
    <div id="nifty-scope" className="flex h-80 flex-col gap-6 overflow-y-auto border p-4">
      <MetricStrip items={metrics} />
      <PanelGrid>
        <Card>
          <CardHeader>
            <CardTitle>Index range</CardTitle>
            <CardDescription>High and low over the selected window. Made-up NSE figures.</CardDescription>
          </CardHeader>
          <CardContent>
            <DataList>
              <DataListItem label="Window">{snap.window}</DataListItem>
              <DataListItem label="Period high">{fixed(snap.high, 2)}</DataListItem>
              <DataListItem label="Period low">{fixed(snap.low, 2)}</DataListItem>
            </DataList>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Sector leaders</CardTitle>
            <CardDescription>Best and worst sectors over the selected window.</CardDescription>
          </CardHeader>
          <CardContent>
            <DataList>
              <DataListItem label="Strongest">
                {snap.leader} · <Delta value={snap.leaderMove} />
              </DataListItem>
              <DataListItem label="Weakest">
                {snap.laggard} · <Delta value={snap.laggardMove} />
              </DataListItem>
            </DataList>
          </CardContent>
        </Card>
      </PanelGrid>
      <PageSection title="Breadth notes" lead="Scroll down to see the floating bar stay in reach, then switch periods.">
        <p className="max-w-prose text-sm text-muted-foreground">
          {snap.advancers} of 50 index members finished higher over {snap.window.toLowerCase()}. At the end of the page
          the bar settles below the last section instead of covering it.
        </p>
      </PageSection>
      <FloatingBar label="Nifty 50" aria-label="Dashboard timeframe" aria-controls="nifty-scope">
        <ToggleGroup
          value={[range]}
          onValueChange={([next]) => next && setRange(next as Range)}
          size="sm"
          spacing={0}
          aria-label="Timeframe"
        >
          {RANGES.map((item) => (
            <ToggleGroupItem key={item} value={item}>
              {item}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FloatingBar>
    </div>
  );
}
