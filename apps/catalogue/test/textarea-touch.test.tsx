// A phone's textarea in both engines: Chrome grows an empty one to fit its placeholder's lines, Safari does not.
import { describe, expect, it } from "vite-plus/test";
import { openCatalogue } from "./catalogue";

describe.each(["chromium", "webkit"] as const)("Textarea on a phone, in %s", (engine) => {
  it("shows both lines of a long placeholder", { timeout: 90_000 }, async () => {
    const { page, close } = await openCatalogue(
      "inputs/field",
      { viewport: { width: 390, height: 844 }, hasTouch: true },
      engine,
    );
    const textarea = page.locator('[data-slot="textarea"]').first();
    await textarea.waitFor();
    await page.evaluate(() => document.fonts.ready);
    const box = await textarea.evaluate((el) => ({ shown: el.clientHeight, needed: el.scrollHeight }));
    expect(box.shown).toBeGreaterThanOrEqual(box.needed);
    await close();
  });
});
