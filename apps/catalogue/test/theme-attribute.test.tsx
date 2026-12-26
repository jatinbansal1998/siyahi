import { describe, expect, it, onTestFinished } from "vite-plus/test";
import type { Page } from "playwright";
import { openCatalogue } from "./catalogue";

type Scheme = "light" | "dark";

const OPPOSITE: Record<Scheme, Scheme> = { light: "dark", dark: "light" };

/** Names the scheme on `<html>`, as a host does. */
const nameScheme = (page: Page, theme: Scheme) =>
  page.evaluate((value) => {
    document.documentElement.dataset.theme = value;
  }, theme);

/** The page on a device in the other scheme, told by `data-theme` to use this one. */
async function openOverridden(route: string, theme: Scheme) {
  const catalogue = await openCatalogue(route, { colorScheme: OPPOSITE[theme] });
  await nameScheme(catalogue.page, theme);
  return catalogue;
}

/** The canvas colour and the scheme native controls take. */
function look(page: Page): Promise<{ background: string; colorScheme: string }> {
  return page.evaluate(() => ({
    background: getComputedStyle(document.body).backgroundColor,
    colorScheme: getComputedStyle(document.documentElement).colorScheme,
  }));
}

/** Every canvas a Lightweight Charts chart draws, as pixels, once its fonts have loaded and it has drawn in them. */
async function chartPixels(page: Page, slot: string): Promise<string> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    // The library draws on the next frame, so a redraw asked for just now has landed after two.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  return page
    .locator(`[data-slot="${slot}"] canvas`)
    .evaluateAll((canvases) => canvases.map((canvas) => (canvas as HTMLCanvasElement).toDataURL()).join());
}

// A host that frames the page, such as a Claude artifact, names the scheme on <html>; the device's setting loses.
describe("data-theme on <html>", { timeout: 60_000 }, () => {
  it.each<Scheme>(["light", "dark"])("data-theme=%s looks as that scheme does on the device", async (theme) => {
    const [device, overridden] = await Promise.all([
      openCatalogue("overview", { colorScheme: theme }),
      openOverridden("overview", theme),
    ]);
    onTestFinished(device.close);
    onTestFinished(overridden.close);
    const [overriddenLook, deviceLook] = await Promise.all([look(overridden.page), look(device.page)]);
    expect(overriddenLook.colorScheme).toBe(theme);
    expect(overriddenLook).toEqual(deviceLook);
  });

  // A canvas keeps what it drew: a chart first drawn in the fallback face must redraw, and measure its labels
  // again, when the page's own face arrives. Otherwise two pages differ by when their font happened to load.
  it("draws the time-series-chart the same when the page's font loads after the chart", async () => {
    const slot = "time-series-chart";
    const fontsGate = Promise.withResolvers<void>();
    const [prompt, late] = await Promise.all([
      openCatalogue(`data/${slot}`),
      openCatalogue(`data/${slot}`, {}, "chromium", async (page) => {
        await page.route("**/*.woff2", async (route) => {
          await fontsGate.promise;
          await route.continue();
        });
      }),
    ]);
    onTestFinished(prompt.close);
    onTestFinished(late.close);
    const charts = (page: Page) => page.locator(`[data-slot="${slot}"] table`).count();
    try {
      await Promise.all([
        expect.poll(() => charts(prompt.page), { timeout: 30_000 }).toBe(14),
        expect.poll(() => charts(late.page), { timeout: 30_000 }).toBe(14),
      ]);
      // Let the late page paint all 14 charts in the fallback font before releasing the web font.
      await late.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    } finally {
      fontsGate.resolve();
    }
    await expect
      .poll(async () => (await chartPixels(late.page, slot)) === (await chartPixels(prompt.page, slot)), {
        timeout: 10_000,
      })
      .toBe(true);
  });

  it("redraws the time-series-chart in the attribute's scheme", async () => {
    const slot = "time-series-chart";
    const [device, overridden] = await Promise.all([
      openCatalogue(`data/${slot}`, { colorScheme: "dark" }),
      openCatalogue(`data/${slot}`, { colorScheme: "light" }),
    ]);
    onTestFinished(device.close);
    onTestFinished(overridden.close);
    // The page's charts draw over several frames, each page at its own pace; once both have drawn, they must match.
    const charts = (page: Page) => page.locator(`[data-slot="${slot}"] table`).count();
    await Promise.all([
      expect.poll(() => charts(device.page), { timeout: 30_000 }).toBe(14),
      expect.poll(() => charts(overridden.page), { timeout: 30_000 }).toBe(14),
    ]);
    // Drawn in light first: named any sooner, the scheme is there for a chart's first draw or its redraw when the
    // font loads, and the page would match without the redraw this is about.
    await chartPixels(overridden.page, slot);
    await nameScheme(overridden.page, "dark");
    // Compared once, not polled: on a busy runner reading both pages' canvases takes longer than a poll's
    // default second, which failed two pages that matched.
    const [overriddenPixels, devicePixels] = await Promise.all([
      chartPixels(overridden.page, slot),
      chartPixels(device.page, slot),
    ]);
    expect(overriddenPixels === devicePixels, "the two pages' charts are the same pixels").toBe(true);
  });
});
