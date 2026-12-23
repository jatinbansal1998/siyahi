// Small alignments a reader feels before they can name: laid out only by a real browser.
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, type Catalogue } from "./catalogue";

let catalogue: Catalogue;

beforeAll(async () => {
  catalogue = await openCatalogue("data/data-table", { viewport: { width: 1440, height: 900 } });
}, 60_000);

afterAll(async () => catalogue?.close());

const example = (file: string) =>
  catalogue.page.locator('[data-slot="example"]', { hasText: `examples/${file}.tsx` }).first();

describe("a table's craft", { timeout: 60_000 }, () => {
  it("keeps the arrow an unsorted column shows on hover out of its heading, so a help icon sits by the name", async () => {
    const table = example("data-table").locator('[data-slot="table"]').first();
    await table.waitFor();
    const gaps = await table.evaluate((el) =>
      [...el.querySelectorAll('thead th:not([data-numeric]) [data-slot="sort-icon-idle"]')].map(
        (icon) =>
          icon.getBoundingClientRect().left - icon.closest("th")!.firstElementChild!.getBoundingClientRect().right,
      ),
    );
    expect(gaps.length).toBeGreaterThan(0);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(-0.5);
  });

  it("starts a sortable column's name where its cells start, and ends a number's where they end", async () => {
    const table = example("data-table").locator('[data-slot="table"]').first();
    await table.waitFor();
    const off = await table.evaluate((el) => {
      const cells = [...el.querySelectorAll("tbody tr:first-child td")];
      return [...el.querySelectorAll("thead th")].flatMap((head, at) => {
        const cell = cells[at];
        if (!head.querySelector('[data-slot^="sort-icon"]') || !cell) return [];
        // Where each one's own words start and end, not its box.
        const [name, figure] = [head, cell].map((of) => {
          const range = document.createRange();
          range.selectNodeContents(document.createTreeWalker(of, NodeFilter.SHOW_TEXT).nextNode() ?? of);
          return range.getBoundingClientRect();
        });
        if (!name || !figure) return [];
        return [Math.abs(head.hasAttribute("data-numeric") ? name.right - figure.right : name.left - figure.left)];
      });
    });
    expect(off.length).toBeGreaterThan(1);
    expect(Math.max(...off)).toBeLessThan(1);
  });

  it("stands every control over a table at one height", async () => {
    const heights = await example("data-table-filter-bar")
      .locator('[role="toolbar"]')
      .first()
      .evaluate((bar) =>
        [...bar.querySelectorAll('button, [data-slot="input"], [data-slot="input-group"]')]
          .filter((el) => !el.parentElement?.closest('button, [data-slot="input-group"]'))
          .map((el) => el.getBoundingClientRect().height),
      );
    expect(heights.length).toBeGreaterThan(1);
    expect(new Set(heights)).toEqual(new Set([32]));
  });
});
