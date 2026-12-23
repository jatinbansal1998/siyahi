// Controls, tables and rows of toggles against the block that holds them: laid out only by a real browser.
import { afterEach, describe, expect, it } from "vite-plus/test";
import { openCatalogue, type Catalogue } from "./catalogue";

let catalogue: Catalogue;

afterEach(async () => catalogue?.close());

async function example(file: string, width: number) {
  catalogue = await openCatalogue("data/data-table", { viewport: { width, height: 900 } });
  const card = catalogue.page
    .locator('[data-slot="example"]', { hasText: `examples/${file}.tsx` })
    .locator('[data-slot="card"]')
    .first();
  await card.locator('[data-slot="table"]').first().waitFor();
  return card;
}

describe("a block's edges", { timeout: 60_000 }, () => {
  it("starts a table's controls level with the table", async () => {
    const card = await example("data-table-filters", 1440);
    const [controls, table] = await card.evaluate((el) =>
      ['[role="toolbar"] > *', '[data-slot="table-container"]'].map(
        (part) => el.querySelector(part)!.getBoundingClientRect().left,
      ),
    );
    expect(controls).toBe(table);
  });

  it("gives a table narrower than its block that block's width on a phone", async () => {
    const card = await example("data-table-filters", 700);
    const [block, table] = await card.evaluate((el) =>
      ['[data-slot="card-content"]', '[data-slot="table-container"]'].map(
        (part) => el.querySelector(part)!.getBoundingClientRect().width,
      ),
    );
    expect(table).toBe(block);
  });

  it("scrolls a row of toggles that does not fit on its one line, a page's flex-wrap or not", async () => {
    catalogue = await openCatalogue("inputs/toggle-group", { viewport: { width: 1280, height: 900 } });
    const row = catalogue.page.locator('[data-slot="toggle-group"][data-orientation="horizontal"]').first();
    const { fits, squeezed } = await row.evaluate((el) => {
      const { height } = el.getBoundingClientRect();
      el.classList.add("flex-wrap");
      el.parentElement!.style.width = "80px";
      return {
        fits: height,
        squeezed: { height: el.getBoundingClientRect().height, width: el.clientWidth, content: el.scrollWidth },
      };
    });
    expect(squeezed.height).toBe(fits);
    expect(squeezed.width).toBeLessThanOrEqual(80);
    expect(squeezed.content).toBeGreaterThan(squeezed.width);
  });

  it("scrolls tabs that do not fit a phone, each as wide as its label and a 44px target", async () => {
    catalogue = await openCatalogue("components/tabs", {
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const list = catalogue.page.locator('[data-slot="tabs-list"]').first();
    const { cut, narrowest, scrolls } = await list.evaluate((el) => {
      el.parentElement!.style.width = "100px";
      const tabs = [...el.querySelectorAll<HTMLElement>('[data-slot="tabs-trigger"]')];
      return {
        cut: tabs.filter((tab) => tab.scrollWidth > tab.clientWidth).length,
        narrowest: Math.min(...tabs.map((tab) => tab.getBoundingClientRect().width)),
        scrolls: el.scrollWidth > el.clientWidth,
      };
    });
    expect(cut).toBe(0);
    expect(narrowest).toBeGreaterThanOrEqual(44);
    expect(scrolls).toBe(true);
  });
});
