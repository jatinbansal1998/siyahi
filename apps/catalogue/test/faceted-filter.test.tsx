import type { Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, type Catalogue } from "./catalogue";

let catalogue: Catalogue;
let page: Page;

beforeAll(async () => {
  catalogue = await openCatalogue("data/data-table");
  page = catalogue.page;
}, 60_000);

afterAll(async () => {
  await catalogue?.close();
});

describe("faceted filter labels", { timeout: 60_000 }, () => {
  it("shows full labels and counts within the viewport, and still searches and selects", async () => {
    const example = page.locator('#data-table [data-slot="example"]').first();
    for (const width of [1280, 390, 280]) {
      await page.setViewportSize({ width, height: 900 });
      await example.locator('[data-slot="popover-trigger"]').filter({ hasText: "Category" }).click();
      const popup = page.locator('[data-slot="popover-content"]');
      const option = popup.getByRole("option", { name: /Kitchen, Dining & Tableware/ });
      await option.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const layout = await option.evaluate((item) => {
        const label = [...item.querySelectorAll("span")].find(
          (span) => span.textContent === "Kitchen, Dining & Tableware",
        );
        if (!label) throw new Error("missing category label");
        const popupElement = item.closest('[data-slot="popover-content"]');
        if (!popupElement) throw new Error("missing filter popup");
        const box = popupElement.getBoundingClientRect();
        const count = label.nextElementSibling;
        return {
          clipped: label.scrollWidth > label.clientWidth || getComputedStyle(label).textOverflow === "ellipsis",
          left: box.left,
          right: box.right,
          count: count?.textContent,
          countFits: !!count && count.getBoundingClientRect().right <= box.right,
        };
      });
      expect(layout.clipped).toBe(false);
      expect(layout.left).toBeGreaterThanOrEqual(0);
      expect(layout.right).toBeLessThanOrEqual(width);
      expect(layout.count).toBe("1");
      expect(layout.countFits).toBe(true);
      await popup.getByRole("combobox").fill("Dining");
      expect(await popup.getByRole("option").count()).toBe(1);
      await option.click();
      expect(await example.locator("tbody tr").count()).toBe(1);
      expect(await example.locator("tbody tr").textContent()).toContain("Dinner set");
      // Clear the filter in place instead of reloading the catalogue for the next viewport width.
      await popup.waitFor({ state: "hidden" });
      await example.getByRole("button", { name: "Clear Category filter", exact: true }).click();
      expect(await example.locator("tbody tr").count()).toBe(6);
    }
  });
});
