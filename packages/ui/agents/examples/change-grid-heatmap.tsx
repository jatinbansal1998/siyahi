import { Card, CardContent, CardDescription, CardHeader, CardTitle, ChangeGrid, type ChangeGridRow } from "@siyahi/ui";

// Multi-horizon sector returns against a benchmark row pinned untinted at the top; made-up figures.
const horizons = ["1W", "1M", "3M", "6M", "1Y"];

const benchmark: ChangeGridRow[] = [
  {
    label: "Nifty 50",
    status: { label: "Benchmark" },
    values: [0.008, 0.024, 0.056, 0.094, 0.142],
    total: 0.118,
  },
];

const sectors: ChangeGridRow[] = [
  {
    label: "Health Care",
    status: { label: "Leading", tone: "positive" },
    values: [0.019, 0.054, 0.112, 0.168, 0.246],
    total: 0.214,
  },
  {
    label: "Information Technology",
    status: { label: "Leading", tone: "positive" },
    values: [0.014, 0.041, 0.089, 0.132, 0.198],
    total: 0.165,
  },
  {
    label: "Consumer Staples",
    status: { label: "Improving", tone: "accent" },
    values: [0.012, 0.029, 0.018, -0.022, 0.034],
    total: 0.021,
  },
  {
    label: "Financial Services",
    status: { label: "Improving", tone: "accent" },
    values: [0.009, 0.017, 0.031, 0.048, 0.104],
    total: 0.079,
  },
  {
    label: "Consumer Discretionary",
    status: { label: "Weakening", tone: "warning" },
    values: [-0.011, -0.018, 0.024, 0.072, 0.128],
    total: 0.064,
  },
  {
    label: "Energy",
    status: { label: "Weakening", tone: "warning" },
    values: [-0.016, -0.032, -0.008, 0.041, 0.085],
    total: 0.019,
  },
  {
    label: "Real Estate",
    status: { label: "Lagging", tone: "negative" },
    values: [-0.024, -0.061, -0.094, -0.118, -0.072],
    total: -0.104,
  },
];

export default function ChangeGridHeatmapExample() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sector performance across horizons</CardTitle>
        <CardDescription>
          Returns over each window against the untinted Nifty 50 benchmark at the top. Each window is tinted on its own
          scale, so a strong week shows beside a strong year. Click any horizon heading to sort the sectors. Made-up
          figures.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChangeGrid
          label="Sector returns across time horizons"
          columns={horizons}
          headerRows={benchmark}
          rows={sectors}
          scale="column"
          statusLabel="Quadrant"
          totalLabel="YTD"
          sortable
        />
      </CardContent>
    </Card>
  );
}
