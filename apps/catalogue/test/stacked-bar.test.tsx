// The catalogue's DistributionBar examples in Chromium: which parts have room for their names is layout, which
// happy-dom does not compute.
import type { Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, type Catalogue } from "./catalogue";

let catalogue: Catalogue;
let page: Page;

beforeAll(async () => {
  catalogue = await openCatalogue("data/stacked-bar");
  page = catalogue.page;
}, 60_000);

afterAll(async () => {
  await catalogue?.close();
});

const funds = () => page.locator('[data-slot="card"]', { hasText: "Two funds hold 44% of the pot" });

/** The names written on the bar, the ones listed under it in view, and how far any name runs past its own part. */
const read = () =>
  funds().evaluate((card) => {
    const parts = [...card.querySelectorAll('[data-slot="distribution-segment"]')];
    const overruns = parts.flatMap((part) =>
      [...part.querySelectorAll("span")].map(
        (text) => text.getBoundingClientRect().right - part.getBoundingClientRect().right,
      ),
    );
    const listed = [...card.querySelectorAll("li:not(.sr-only)")];
    return {
      named: parts.filter((part) => part.textContent).length,
      listed: listed.length,
      lengths: listed.map((li) =>
        Math.round(li.querySelector('[data-slot="distribution-length"]')?.getBoundingClientRect().width ?? 0),
      ),
      overrun: Math.max(0, ...overruns),
    };
  });

describe("DistributionBar", { timeout: 60_000 }, () => {
  it("names each part it has room for, inside the part, and lists the rest", async () => {
    await funds().waitFor();
    await expect.poll(async () => (await read()).named).toBeGreaterThan(5);
    const { named, listed, overrun } = await read();
    expect(named + listed).toBe(8);
    expect(overrun).toBe(0);
  });

  it("lists every part on a phone, telling like-coloured ones apart by their own lengths", async () => {
    await page.setViewportSize({ width: 390, height: 900 });
    await expect.poll(async () => (await read()).listed).toBe(8);
    const { named, lengths } = await read();
    expect(named).toBe(0);
    expect(lengths.every((length) => length > 0)).toBe(true);
    expect(lengths).toEqual(lengths.toSorted((a, b) => b - a));
  });

  it("writes no name where a marker's line would cross it", async () => {
    await page.setViewportSize({ width: 390, height: 900 });
    const budget = page.locator('[data-slot="card"]', { hasText: "The agents group's budget" });
    await budget.scrollIntoViewIfNeeded();
    const crossed = () =>
      budget.evaluate((card) => {
        const lines = [...card.querySelectorAll('[data-slot="distribution-marker"]')].map(
          (marker) => marker.getBoundingClientRect().left,
        );
        return [...card.querySelectorAll('[data-slot="distribution-segment"] span')].filter((text) => {
          const { left, right } = text.getBoundingClientRect();
          return lines.some((x) => x > left && x < right);
        }).length;
      });
    await expect
      .poll(() => budget.locator('[data-slot="distribution-segment"] span').count(), { timeout: 5000 })
      .toBeGreaterThan(0);
    expect(await crossed()).toBe(0);
  });
});
