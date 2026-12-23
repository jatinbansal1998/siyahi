// How the sidebar starts in a window too narrow or too short for an open one, and that collapsing it moves the page
// once. Both need a real browser: media queries and transitions.
import { afterEach, describe, expect, it } from "vite-plus/test";
import { openCatalogue, type Catalogue } from "./catalogue";

let catalogue: Catalogue;

afterEach(async () => catalogue?.close());

async function open(width: number, height: number) {
  catalogue = await openCatalogue("overview", { viewport: { width, height } });
  return catalogue.page.locator('[data-slot="sidebar"][data-state]').first();
}

describe("sidebar at first sight", { timeout: 60_000 }, () => {
  it.each([
    ["a phone held sideways", 844, 390, "collapsed"],
    ["a tablet held upright", 820, 1180, "collapsed"],
    ["the narrowest window with room for it", 1024, 768, "expanded"],
  ])("on %s", async (_, width, height, state) => {
    const sidebar = await open(width, height);
    expect(await sidebar.getAttribute("data-state")).toBe(state);
  });

  it("gives the page its new width at once, so its charts lay out once", async () => {
    await open(1366, 800);
    const widths = await catalogue.page.evaluate(async () => {
      const page = document.querySelector<HTMLElement>('[data-slot="sidebar-inset"]')!;
      const seen = new Set<number>();
      const before = page.offsetWidth;
      document.querySelector<HTMLElement>('[data-slot="sidebar-trigger"]')!.click();
      const end = performance.now() + 400;
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame);
        if (page.offsetWidth !== before) seen.add(page.offsetWidth);
      }
      return [...seen];
    });
    expect(widths).toEqual([1366 - 48]);
  });
});
