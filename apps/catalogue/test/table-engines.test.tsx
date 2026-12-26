// A data table's width and lines, in Chrome's engine and in Safari's: the two draw collapsed borders differently, and
// Safari lacks some of the newer CSS sizes.
import type { Locator, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, type Catalogue } from "./catalogue";

const dataTable = (page: Page) =>
  page
    .locator('[data-slot="example"]', { hasText: "examples/data-table.tsx" })
    .first()
    .locator('[data-slot="table-container"]')
    .first();

/** The table's width in a block of the given width. */
const widthIn = (table: Locator, block: number) =>
  table.evaluate((el, width) => {
    const frame = el.parentElement!;
    frame.style.width = `${width}px`;
    const taken = el.getBoundingClientRect().width;
    frame.style.width = "";
    return taken;
  }, block);

/** The darkest red value within 3px of each point, in the page as the browser paints it. */
async function darkestAt(page: Page, at: { x: number; y: number }[]): Promise<number[]> {
  const png = (await page.screenshot({ animations: "disabled" })).toString("base64");
  return page.evaluate(
    async (sample) => {
      const image = new Image();
      image.src = `data:image/png;base64,${sample.png}`;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      canvas.drawImage(image, 0, 0);
      return sample.at.map(({ x, y }) => {
        const { data } = canvas.getImageData(x, y - 3, 1, 6);
        return Math.min(...[0, 1, 2, 3, 4, 5].map((row) => data[row * 4]!));
      });
    },
    { png, at },
  );
}

describe.concurrent.each(["chromium", "webkit"] as const)("a data table in %s", { timeout: 60_000 }, (engine) => {
  let catalogue: Catalogue;

  beforeAll(async () => {
    catalogue = await openCatalogue("data/data-table", { viewport: { width: 1710, height: 950 } }, engine);
  }, 60_000);

  afterAll(async () => catalogue?.close());

  it("fills its block once it needs two thirds of it, and hugs its columns below that", async () => {
    const table = dataTable(catalogue.page);
    const natural = await widthIn(table, 3000);
    expect(natural).toBeLessThan(1500);
    expect(await widthIn(table, Math.round(natural / 0.8))).toBeCloseTo(Math.round(natural / 0.8), 0);
    expect(await widthIn(table, Math.round(natural / 0.5))).toBeCloseTo(natural, 0);
  });

  it("draws every line once, in one shade, under a pinned column's cells too", async () => {
    const table = dataTable(catalogue.page);
    await table.scrollIntoViewIfNeeded();
    // Sampled in the blank left padding of the first column's cells.
    const at = await table.evaluate((el) => {
      const [head, first, second] = el.querySelectorAll("tr");
      const cells = [head, first, second].map((row) => row!.cells[0]!);
      // As a table with a pinned first column paints it: an opaque cell, stuck to the left edge.
      for (const cell of cells) Object.assign(cell.style, { position: "sticky", left: "0", background: "#fff" });
      return cells.map((cell) => {
        const { left, bottom } = cell.getBoundingClientRect();
        return { x: Math.round(left) + 3, y: Math.round(bottom) };
      });
    });
    const shades = await darkestAt(catalogue.page, at);
    expect(shades[0]).toBeLessThan(230);
    expect(Math.max(...shades) - Math.min(...shades)).toBeLessThanOrEqual(2);
  });
});
