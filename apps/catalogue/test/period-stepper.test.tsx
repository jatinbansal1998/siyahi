// The catalogue's PeriodStepper example in Chromium: how a stopped arrow looks is the theme's and Tailwind's work,
// which happy-dom does not compute.
import type { Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, type Catalogue } from "./catalogue";

let catalogue: Catalogue;
let page: Page;

beforeAll(async () => {
  catalogue = await openCatalogue("inputs/period-stepper");
  page = catalogue.page;
}, 60_000);

afterAll(async () => {
  await catalogue?.close();
});

describe("PeriodStepper", { timeout: 60_000 }, () => {
  it("fades the arrow at the last period, and only that one, without losing focus or moving it", async () => {
    const stepper = page.locator('[data-slot="period-stepper"]').first();
    const next = stepper.getByRole("button", { name: /^Next/ });
    const opacity = (name: RegExp) =>
      stepper.getByRole("button", { name }).evaluate((button) => Number(getComputedStyle(button).opacity));
    await next.waitFor();
    const before = await next.boundingBox();
    expect(await opacity(/^Next/)).toBe(1);
    await next.click();
    await stepper.getByText("Oct 2026", { exact: true }).waitFor();
    await expect.poll(() => opacity(/^Next/)).toBe(0.5);
    expect(await opacity(/^Previous/)).toBe(1);
    expect(await next.evaluate((button) => button === document.activeElement)).toBe(true);
    expect((await next.boundingBox())?.x).toBe(before?.x);
  });
});
