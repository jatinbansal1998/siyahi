// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { LineChartCard } from "../src/components/registry/charts/line-chart-card";
import { mount } from "./render";

// happy-dom never measures, so every observed box reports 800px by 300px: room for names at the line ends.
class FixedBox {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe(): void {
    const entry = { contentRect: { width: 800, height: 300 } } as ResizeObserverEntry;
    this.callback([entry], this as unknown as ResizeObserver);
  }
  unobserve(): void {}
  disconnect(): void {}
}

beforeEach(() => vi.stubGlobal("ResizeObserver", FixedBox));
afterEach(() => {
  vi.unstubAllGlobals();
});

const chart = (figure?: string) => (
  <LineChartCard
    title="Memory in use"
    data={[
      { minute: 0, used: 10 },
      { minute: 10, used: 30 },
    ]}
    xKey="minute"
    series={[{ key: "used", label: "Used", color: "var(--chart-1)", figure }]}
    height={300}
  />
);
const legend = () => document.querySelector(".recharts-legend-wrapper")?.textContent;

describe("a line's figure", () => {
  it("moves the line's name from its end to the legend, where the figure stands", async () => {
    await mount(chart("20 GB"));
    expect(legend()).toBe("Used20 GB");
  });

  it("is not drawn, nor a legend for it, when the series has none", async () => {
    await mount(chart());
    expect(legend()).toBeUndefined();
  });
});
