import { describe, expect, it } from "vite-plus/test";
import { card, center, page, show, tooltipAt, useChartPage } from "./chart-page";

useChartPage();

describe("a legend's figures", { timeout: 60_000 }, () => {
  it("stand beside each name, a line's too, and stay out of the tooltip", async () => {
    await show("bar-chart");
    const chart = card("Sales by channel");
    await chart.scrollIntoViewIfNeeded();
    const legend = chart.locator(".recharts-legend-wrapper");
    await expect.poll(() => legend.innerText()).toMatch(/Counter\s+₹15\.4L\s+Online\s+₹10\.6L\s+A day\s+₹15,220/);
    const { x, y } = await center(chart.locator(".recharts-bar-rectangle").first());
    expect(await page.locator('[data-slot="legend-figure"]').count()).toBe(3);
    expect(await tooltipAt(chart, x, y, "May")).toEqual([
      "May",
      "Counter",
      "₹2,68,000",
      "Online",
      "₹1,44,000",
      "A day",
      "₹13,300",
    ]);
  });
});
