// FloatingBar in Chromium: sticky placement while scrolling, flat square popover surface, keyboard navigation, and
// 390px phone layout without document overflow.
import type { Locator, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, themeColor, type Catalogue } from "./catalogue";

let catalogue: Catalogue;
let page: Page;

beforeAll(async () => {
  catalogue = await openCatalogue("layout/floating-bar", { viewport: { width: 1280, height: 900 } });
  page = catalogue.page;
}, 60_000);

afterAll(async () => {
  await catalogue?.close();
});

const section = (): Locator => page.locator("#floating-bar");
const firstBar = (): Locator => section().locator('[data-slot="floating-bar"]').first();

describe("FloatingBar", { timeout: 60_000 }, () => {
  it("draws a flat square popover bar with a 1px hairline and monochrome pressed toggle", async () => {
    const bar = firstBar();
    await bar.waitFor();
    const drawn = await bar.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        position: style.position,
        background: style.backgroundColor,
        borderTopWidth: style.borderTopWidth,
        borderRadius: style.borderRadius,
        boxShadow: style.boxShadow,
      };
    });
    expect(drawn).toEqual({
      position: "sticky",
      background: await themeColor(page, "--popover"),
      borderTopWidth: "1px",
      borderRadius: "0px",
      boxShadow: "none",
    });
    const active = bar.getByRole("button", { name: "1Y", exact: true });
    expect(await active.getAttribute("aria-pressed")).toBe("true");
    expect(await active.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
      await themeColor(page, "--foreground"),
    );
  });

  it("stays pinned near the bottom of its scroll container while scrolling and updates the scope", async () => {
    const scroller = page.locator("#nifty-scope");
    const bar = scroller.locator('[data-slot="floating-bar"]');
    const metrics = () =>
      bar.evaluate((el) => {
        const container = el.parentElement!;
        const box = container.getBoundingClientRect();
        const rect = el.getBoundingClientRect();
        return {
          scrollTop: container.scrollTop,
          scrollHeight: container.scrollHeight,
          clientHeight: container.clientHeight,
          gapFromBottom: Math.round(box.bottom - rect.bottom),
        };
      });
    const before = await metrics();
    expect(before.scrollHeight).toBeGreaterThan(before.clientHeight);
    expect(before.gapFromBottom).toBeGreaterThanOrEqual(16);
    expect(before.gapFromBottom).toBeLessThanOrEqual(40);

    await scroller.evaluate((el) => {
      el.scrollTop = 120;
    });
    const whileScrolling = await metrics();
    expect(whileScrolling.scrollTop).toBeGreaterThan(0);
    expect(Math.abs(whileScrolling.gapFromBottom - before.gapFromBottom)).toBeLessThanOrEqual(2);

    await bar.getByRole("button", { name: "3M", exact: true }).click();
    await expect.poll(() => scroller.innerText()).toContain("Last 3 months");
    expect(await bar.getByRole("button", { name: "3M", exact: true }).getAttribute("aria-pressed")).toBe("true");
  });

  it("moves between timeframe buttons with arrow keys on a single tab stop", async () => {
    const bar = firstBar();
    const oneDay = bar.getByRole("button", { name: "1D", exact: true });
    await oneDay.focus();
    await page.keyboard.press("ArrowRight");
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("1W");
    await page.keyboard.press("ArrowLeft");
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("1D");
  });

  it("fits a 390px phone without sideways document scroll", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    try {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    } finally {
      await page.setViewportSize({ width: 1280, height: 900 });
    }
  });

  it("docks across its container's head, and leaves the black fill to it: a card's own toggle is quiet", async () => {
    const scope = page.locator("#flows-scope");
    await scope.scrollIntoViewIfNeeded();
    const bar = scope.locator('[data-slot="floating-bar"]');
    const placed = await bar.evaluate((el) => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const container = el.parentElement!;
      return {
        position: style.position,
        top: style.top,
        // Flush with the container's head and as wide as its content box, so it covers no block.
        fromHead: Math.round(box.top - container.getBoundingClientRect().top - container.clientTop),
        spans: Math.round(box.width) >= container.clientWidth - 2 * 16 - 1,
      };
    });
    expect(placed).toEqual({ position: "sticky", top: "0px", fromHead: 0, spans: true });
    const foreground = await themeColor(page, "--foreground");
    // What changes the whole page fills black.
    const horizon = bar.getByRole("button", { name: "3M", exact: true });
    expect(await horizon.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(foreground);
    // What changes one block is plain words: the chosen one in the text colour, heavier, over a 2px rule.
    const look = (name: string) =>
      scope.getByRole("button", { name, exact: true }).evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          pressed: el.getAttribute("aria-pressed"),
          fill: style.backgroundColor,
          color: style.color,
          weight: style.fontWeight,
          rule: style.backgroundImage !== "none",
        };
      });
    expect(await look("Long buildup")).toEqual({
      pressed: "true",
      fill: "rgba(0, 0, 0, 0)",
      color: foreground,
      weight: "600",
      rule: true,
    });
    expect(await look("Short buildup")).toEqual({
      pressed: "false",
      fill: "rgba(0, 0, 0, 0)",
      color: await themeColor(page, "--muted-foreground"),
      weight: "500",
      rule: false,
    });
  });
});
