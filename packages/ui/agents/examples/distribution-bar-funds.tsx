import { Card, CardContent, CardDescription, CardHeader, CardTitle, DistributionBar } from "@siyahi/ui";

// Each fund's share of a savings pot, and whether it is up or down on what was paid; made-up names and figures.
const funds = [
  { name: "Banyan Tax Saver", share: 24.1, up: false },
  { name: "Monsoon Technology", share: 20, up: false },
  { name: "Harbour Small Companies", share: 15, up: true },
  { name: "Lakeside Flexi Cap", share: 11.6, up: true },
  { name: "Orchard Large Companies", share: 10.6, up: true },
  { name: "Mango Mid Cap", share: 8.7, up: true },
  { name: "Peepal Index", share: 7.7, up: true },
  { name: "Lotus Bluechip", share: 2.3, up: true },
];

export default function DistributionBarFundsExample() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Two funds hold 44% of the pot, and both are down</CardTitle>
        <CardDescription>Each fund's share of the pot; green is up on what was paid, red is down</CardDescription>
      </CardHeader>
      <CardContent>
        <DistributionBar
          segments={funds.map(({ name, share, up }) => ({
            name,
            value: share,
            color: up ? "var(--positive)" : "var(--negative)",
          }))}
        />
      </CardContent>
    </Card>
  );
}
