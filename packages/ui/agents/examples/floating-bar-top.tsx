import { useState } from "react";
import {
  BarChartCard,
  FloatingBar,
  PanelGrid,
  ToggleGroup,
  ToggleGroupItem,
  useFormat,
  type ChartSeries,
} from "@siyahi/ui";

const HORIZONS = ["1M", "3M", "6M", "1Y", "3Y"] as const;
type Horizon = (typeof HORIZONS)[number];
// How much of a year each horizon covers, to scale the made-up figures below.
const SCALE: Record<Horizon, number> = { "1M": 0.3, "3M": 1, "6M": 1.7, "1Y": 3.1, "3Y": 7.4 };

// Foreign investors' net buying by sector over three months, in ₹ crore; made-up figures.
const FLOWS = [
  { sector: "Financial services", net: 60_654 },
  { sector: "Information technology", net: 21_400 },
  { sector: "Telecommunication", net: 13_900 },
  { sector: "Capital goods", net: -12_923 },
];
// Shares whose open futures contracts rose most, as a share of contracts; made-up figures.
const BUILDUP = {
  "Long buildup": [
    { share: "APL Apollo Tubes", contracts: 0.233 },
    { share: "Sun Pharmaceutical", contracts: 0.183 },
    { share: "Glenmark Pharmaceuticals", contracts: 0.174 },
  ],
  "Short buildup": [
    { share: "Tata Motors", contracts: 0.212 },
    { share: "Asian Paints", contracts: 0.161 },
    { share: "Bajaj Finance", contracts: 0.094 },
  ],
};
type Kind = keyof typeof BUILDUP;
const CRORE = 10_000_000;

const flowSeries: ChartSeries<(typeof FLOWS)[number]> = [{ key: "net", label: "Net buying", color: "var(--chart-1)" }];
const buildupSeries: ChartSeries<(typeof BUILDUP)[Kind][number]> = [
  { key: "contracts", label: "Rise in open contracts", color: "var(--chart-2)" },
];

export default function FloatingBarTopExample() {
  const [horizon, setHorizon] = useState<Horizon>("3M");
  const [kind, setKind] = useState<Kind>("Long buildup");
  const { moneyCompact, pct } = useFormat();
  return (
    <div id="flows-scope" className="flex h-96 flex-col gap-6 overflow-y-auto border px-4 pb-4">
      <FloatingBar placement="top" label="Horizon" aria-label="Page horizon" aria-controls="flows-scope">
        <ToggleGroup
          value={[horizon]}
          onValueChange={([next]) => next && setHorizon(next as Horizon)}
          size="sm"
          spacing={0}
          aria-label="Horizon"
        >
          {HORIZONS.map((item) => (
            <ToggleGroupItem key={item} value={item}>
              {item}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FloatingBar>
      <PanelGrid>
        <BarChartCard
          title="Foreign buying by sector"
          description="Net buying over the horizon; selling runs left of zero"
          horizontal
          data={FLOWS.map(({ sector, net }) => ({ sector, net: net * SCALE[horizon] }))}
          xKey="sector"
          series={flowSeries}
          valueFormatter={(value) => moneyCompact(value * CRORE)}
        />
        <BarChartCard
          title="Shares with the most new futures contracts"
          description="Rise in open contracts over the horizon"
          action={
            <ToggleGroup
              value={[kind]}
              onValueChange={([next]) => next && setKind(next as Kind)}
              size="sm"
              aria-label="Kind of buildup"
            >
              {Object.keys(BUILDUP).map((item) => (
                <ToggleGroupItem key={item} value={item}>
                  {item}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          }
          horizontal
          data={BUILDUP[kind].map(({ share, contracts }) => ({
            share,
            contracts: contracts * Math.sqrt(SCALE[horizon]),
          }))}
          xKey="share"
          series={buildupSeries}
          valueFormatter={(value) => pct(value)}
        />
      </PanelGrid>
    </div>
  );
}
