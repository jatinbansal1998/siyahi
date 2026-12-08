// Hovers and focuses the catalogue's signed calendar in Chromium: hover and focus styles only apply to a real pointer
// and keyboard.
import type { Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, themeColor, type Catalogue } from "./catalogue";

let catalogue: Catalogue;
let page: Page;

beforeAll(async () => {
  catalogue = await openCatalogue("data/heatmaps");
  page = catalogue.page;
}, 60_000);

afterAll(async () => {
  await catalogue?.close();
});

const calendar = () => page.locator('[data-slot="card"]', { hasText: "Profit by day" });
const paint = (selector: string) =>
  calendar()
    .locator(selector)
    .first()
    .evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        opacity: style.opacity,
        stroke: style.stroke,
        width: style.strokeWidth,
        dash: style.strokeDasharray,
      };
    });

describe("CalendarHeatmap states", { timeout: 60_000 }, () => {
  it("outlines a hovered day in the text colour without fading it", async () => {
    const day = '[data-slot="calendar-heatmap-block"][data-date="2026-05-04"]';
    await calendar().locator(day).hover();
    await expect.poll(async () => (await paint(day)).stroke).toBe(await themeColor(page, "--foreground"));
    expect((await paint(day)).opacity).toBe("1");
  });

  it("dashes a keyboard-focused day in the focus colour", async () => {
    await calendar().locator('[data-slot="calendar-heatmap-block"][tabindex="0"]').focus();
    await page.keyboard.press("ArrowRight");
    const focused = '[data-slot="calendar-heatmap-block"]:focus-visible';
    await expect.poll(async () => (await paint(focused)).dash).toBe("3px, 2px");
    expect((await paint(focused)).stroke).toBe(await themeColor(page, "--ring"));
  });

  it("dashes a picked day in the focus colour, apart from its solid picked stroke, when the keyboard comes back to it", async () => {
    const first = calendar().locator('[data-slot="calendar-heatmap-block"][tabindex="0"]');
    await first.focus();
    await page.keyboard.press("Enter");
    await expect
      .poll(() => calendar().locator('[data-slot="calendar-heatmap-block"][aria-pressed="true"]').count())
      .toBe(1);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    const focused = '[data-slot="calendar-heatmap-block"][aria-pressed="true"]:focus-visible';
    await expect.poll(async () => (await paint(focused)).dash).toBe("3px, 2px");
    expect((await paint(focused)).stroke).toBe(await themeColor(page, "--ring"));
  });
});
