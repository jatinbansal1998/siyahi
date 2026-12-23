import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { AreaChartCard } from "../src/components/registry/charts/area-chart-card";
import { LineChartCard } from "../src/components/registry/charts/line-chart-card";
import { ScatterChartCard } from "../src/components/siyahi/scatter-chart";

const data = [
  { minute: 0, used: 10 },
  { minute: 10, used: 30 },
];
const base = {
  title: "Memory in use",
  data,
  xKey: "minute" as const,
  series: [{ key: "used" as const, label: "Used", color: "var(--chart-1)" as const }],
  height: 200,
};

/** The Log scale switch's own tag, where its state is written. */
const scaleSwitch = (html: string) => /<[^>]*role="switch"[^>]*>/.exec(html)?.[0] ?? "";

describe("chart cards", () => {
  it("puts footer lines in the card's footer", () => {
    const html = renderToStaticMarkup(<LineChartCard {...base} footer={<p>Swap full, RAM 60% used.</p>} />);
    expect(html).toMatch(/data-slot="card-footer"[^>]*><p>Swap full, RAM 60% used\.<\/p>/);
  });

  it("shows the placeholder in the plot's place, at the plot's height", () => {
    const html = renderToStaticMarkup(<LineChartCard {...base} placeholder={<p>Loading the index…</p>} />);
    expect(html).toMatch(/data-slot="chart-placeholder"[^>]*style="height:200px"><p>Loading the index…<\/p>/);
    expect(html).not.toContain('data-slot="chart"');
  });

  it("keeps Log enabled on the left axis when only a right-axis series has negative values", () => {
    const html = renderToStaticMarkup(
      <LineChartCard
        title="Price and net flow"
        data={[
          { day: "Mon", price: 100, flow: -50 },
          { day: "Tue", price: 200, flow: 25 },
        ]}
        xKey="day"
        series={[
          { key: "price", label: "Price (left)", color: "var(--chart-1)" },
          { key: "flow", label: "Flow (right)", color: "var(--chart-2)", yAxis: "right" },
        ]}
        yScaleToggle
        height={200}
      />,
    );
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Log<\/button>/);
  });
});

describe("a series' figure", () => {
  const figured = [{ ...base.series[0]!, figure: "20 GB" }];

  it("stands beside the name in the strip above the plot, and only where a series has one", () => {
    const top = (series: typeof base.series) =>
      renderToStaticMarkup(<LineChartCard {...base} series={series} legendPosition="top" />);
    expect(top(figured)).toMatch(/<span>Used<\/span><span data-slot="legend-figure"[^>]*>20 GB<\/span>/);
    expect(top(base.series)).not.toContain("legend-figure");
  });
});

describe("value axis scale", () => {
  it("disables Log and draws linear when a value is below zero, saying why", () => {
    const html = renderToStaticMarkup(
      <LineChartCard {...base} data={[...data, { minute: 20, used: -5 }]} yScale="log" yScaleToggle />,
    );
    expect(scaleSwitch(html)).toContain('data-unchecked=""');
    expect(scaleSwitch(html)).toContain('data-disabled=""');
    // In view beside the switch, not a hover title or a screen-reader-only note: a phone has neither.
    expect(html).toMatch(
      /<span id="[^"]+" class="text-xs text-muted-foreground">Log needs every value above zero<\/span>/,
    );
  });

  it("disables Log on stacked areas, which add up from zero", () => {
    const html = renderToStaticMarkup(<AreaChartCard {...base} stacked yScaleToggle />);
    expect(scaleSwitch(html)).toContain('data-disabled=""');
    expect(html).toContain("Log cannot show stacked areas");
  });

  it("disables a scatter axis' Log only where a value is at or below zero", () => {
    const html = renderToStaticMarkup(
      <ScatterChartCard
        title="Holdings"
        points={[
          { name: "A", x: 0.004, y: -0.1 },
          { name: "B", x: 0.147, y: 0.2 },
        ]}
        height={300}
        xLabel="Share"
        yLabel="Return"
        xScaleToggle
        yScaleToggle
      />,
    );
    const [share, growth] = html.split('data-slot="scale-toggle"').slice(1);
    expect(share).toContain("Share on log");
    expect(share).not.toContain('data-disabled=""');
    expect(growth).toContain("Return on log");
    expect(growth).toContain('data-disabled=""');
  });
});
