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

  it("fills its block once it needs two thirds of it, and hugs its columns below that", async () => {
    const box = example("data-table").locator('[data-slot="table-container"]').first();
    const widths = (block: number) =>
      box.evaluate((el, width) => {
        el.parentElement!.style.width = `${width}px`;
        const taken = el.getBoundingClientRect().width;
        el.parentElement!.style.width = "";
        return taken;
      }, block);
    const natural = await widths(3000);
    expect(natural).toBeLessThan(1500);
    expect(await widths(Math.round(natural / 0.8))).toBe(Math.round(natural / 0.8));
    expect(await widths(Math.round(natural / 0.5))).toBeCloseTo(natural, 0);
  });
});
