// Reads PageSection's spacing in Chromium, where Tailwind's classes are laid out.
import type { Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, type Catalogue } from "./catalogue";

let catalogue: Catalogue;
let page: Page;

beforeAll(async () => {
  catalogue = await openCatalogue("layout");
  page = catalogue.page;
}, 60_000);

afterAll(async () => {
  await catalogue?.close();
});

describe("PageSection", { timeout: 60_000 }, () => {
  it("sits 24px under its rule with 24px to its content and a 22px title", async () => {
    const section = page.locator('[data-slot="page-section"]').first();
    await section.waitFor();
    const spacing = await section.evaluate((el) => ({
      top: getComputedStyle(el).paddingTop,
      gap: getComputedStyle(el).rowGap,
      title: getComputedStyle(el.querySelector("h2") as Element).fontSize,
    }));
    expect(spacing).toEqual({ top: "24px", gap: "24px", title: "22px" });
  });

  it("draws one rule over a section, not a second over the block that opens it", async () => {
    const viewport = page.viewportSize()!;
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.evaluate(() => {
        location.hash = "#/pages/portfolio";
      });
      await expect
        .poll(() => page.locator('[data-slot="app-bar-title"]').innerText(), { timeout: 20_000 })
        .toBe("Portfolio");
      await page.getByRole("status").filter({ hasText: "Loading examples" }).waitFor({ state: "detached" });
      await page.locator('[data-slot="page-section"] [data-slot="card-header"]').first().waitFor();
      const rules = await page.evaluate(() =>
        [...document.querySelectorAll('[data-slot="page-section"]')].flatMap((section) => {
          const opens = section.children[1]?.querySelector('[data-slot="card-header"]');
          return opens ? [getComputedStyle(opens).borderTopWidth] : [];
        }),
      );
      expect(rules.length).toBeGreaterThan(0);
      expect(new Set(rules)).toEqual(new Set(["0px"]));
    } finally {
      await page.setViewportSize(viewport);
    }
  });
});
