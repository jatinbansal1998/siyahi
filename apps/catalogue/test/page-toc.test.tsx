import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, type Catalogue } from "./catalogue";

let catalogue: Catalogue;

beforeAll(async () => {
  catalogue = await openCatalogue("foundations", { viewport: { width: 390, height: 844 } });
}, 60_000);

afterAll(async () => catalogue?.close());

describe("page sections strip", () => {
  it("is part of the bar from the top of the page, so the two can't move apart", async () => {
    const { page } = catalogue;
    const strip = page.locator('[data-slot="app-bar"]').getByRole("navigation", { name: "On this page" });
    await strip.waitFor();
    expect(await strip.evaluate((el) => getComputedStyle(el).position)).toBe("static");
    for (const top of [0, 137, 2000]) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), top);
      expect(await page.evaluate(() => scrollY)).toBe(top);
      expect(await strip.evaluate((el) => el.getBoundingClientRect().top)).toBe(48);
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  }, 30_000);

  it("stays under the header and marks the section the reader is in", async () => {
    const { page } = catalogue;
    const strip = page.getByRole("navigation", { name: "On this page" });
    const current = () => strip.locator('[aria-current="location"]').innerText();
    // The strip marks Colours on its first render; under a full test run one read of it can take over the poll's
    // default second (a failing run captured the page correct, Colours marked), so this read gets the 5s the
    // next one has.
    await expect.poll(current, { timeout: 5000 }).toBe("Colours");

    await strip.getByRole("link", { name: "Type", exact: true }).click();
    await expect.poll(current, { timeout: 5000 }).toBe("Type");
    expect(await strip.evaluate((el) => el.getBoundingClientRect().top)).toBe(48);
    expect(await page.evaluate(() => location.hash)).toBe("#/foundations");
  }, 30_000);

  it("marks the section scrolled to by hand, not the one above it", async () => {
    const { page } = catalogue;
    const strip = page.getByRole("navigation", { name: "On this page" });
    await page.evaluate(() => {
      const meaning = document.getElementById("meaning")!;
      scrollTo({ top: scrollY + meaning.getBoundingClientRect().top - 120, behavior: "instant" });
    });
    await expect.poll(() => strip.locator('[aria-current="location"]').innerText()).toBe("Meaning colours");
  }, 30_000);
});
