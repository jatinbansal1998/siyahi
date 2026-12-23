// The catalogue's FlowChartCard example in Chromium: whether its names fit beside the bands is text as the browser
// draws it, which happy-dom does not compute.
import type { Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, type Catalogue } from "./catalogue";

let catalogue: Catalogue;
let page: Page;

beforeAll(async () => {
  catalogue = await openCatalogue("data/flow-chart");
  page = catalogue.page;
}, 60_000);

afterAll(async () => {
  await catalogue?.close();
});

/** How far any name or amount runs past the chart's own edges, in pixels. */
const overrun = () =>
  page
    .locator('[data-slot="flow-chart"] svg')
    .first()
    .evaluate((svg) => {
      const chart = svg.getBoundingClientRect();
      const labels = [...svg.querySelectorAll("text")].map((text) => text.getBoundingClientRect());
      return Math.max(...labels.map(({ left, right }) => Math.max(chart.left - left, right - chart.right)));
    });

describe("FlowChartCard", { timeout: 60_000 }, () => {
  it("keeps every name and amount inside the chart, on a laptop and a phone", async () => {
    await page.locator('[data-slot="flow-target"]').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1366, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(overrun).toBeLessThanOrEqual(0.5);
    }
  });
});
