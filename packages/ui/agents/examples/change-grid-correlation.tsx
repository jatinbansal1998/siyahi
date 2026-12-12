import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChangeGrid,
  useFormat,
  type ChangeGridRow,
} from "@siyahi/ui";

// Daily return correlations between four made-up trading strategies; null leaves each self-correlation muted as —.
const strategies = ["Momentum", "Breakout", "Carry", "Mean reversion"];
const rows: ChangeGridRow[] = [
  { label: "Momentum", values: [null, 0.72, 0.14, -0.38] },
  { label: "Breakout", values: [0.72, null, 0.08, -0.24] },
  { label: "Carry", values: [0.14, 0.08, null, 0.19] },
  { label: "Mean reversion", values: [-0.38, -0.24, 0.19, null] },
];

export default function ChangeGridCorrelationExample() {
  const { fixed } = useFormat();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Momentum and Breakout move together, while Mean reversion offsets both</CardTitle>
        <CardDescription>
          Pairwise correlation of daily strategy returns from −1.00 to +1.00 over the last 120 sessions. Made-up
          figures.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChangeGrid
          label="Daily return correlations between strategies"
          columns={strategies}
          rows={rows}
          range={1}
          valueFormatter={(value) => fixed(value, 2)}
        />
      </CardContent>
    </Card>
  );
}
