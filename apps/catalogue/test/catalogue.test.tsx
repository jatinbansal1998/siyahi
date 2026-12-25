import { type BrowserContext } from "playwright";
import { afterEach, expect, it, onTestFinished, vi } from "vite-plus/test";
import { openCatalogue } from "./catalogue";

afterEach(() => {
  vi.restoreAllMocks();
});

it("opens a page from the shared catalogue server", async () => {
  const catalogue = await openCatalogue("overview");
  onTestFinished(catalogue.close);
  // The front page's own masthead comes first; its "At a glance" example is an app page with a masthead of its own.
  expect(await catalogue.page.getByRole("heading", { level: 1 }).first().innerText()).toBe("Siyahi");
}, 60_000);

it("fails on close when the page threw or logged a console error", async () => {
  const catalogue = await openCatalogue("overview");
  const thrown = catalogue.page.waitForEvent("pageerror");
  await catalogue.page.evaluate(() => {
    console.error("no rows for the chart");
    setTimeout(() => {
      throw new Error("chart failed to load");
    });
  });
  await thrown;
  const closing = catalogue.close();
  await expect(closing).rejects.toThrow("console error: no rows for the chart");
  await expect(closing).rejects.toThrow("page error: chart failed to load");
}, 60_000);

it("closes the context when navigation fails, and reports the failure over any browser error before it", async () => {
  const warmup = await openCatalogue("overview");
  const browser = warmup.page.context().browser()!;
  await warmup.close();

  const newContext = browser.newContext.bind(browser);
  let context: BrowserContext | undefined;
  let closeSpy: ReturnType<typeof vi.spyOn> | undefined;
  const failure = new Error("test navigation failure");
  vi.spyOn(browser, "newContext").mockImplementationOnce(async (options) => {
    context = await newContext(options);
    closeSpy = vi.spyOn(context, "close");
    const newPage = context.newPage.bind(context);
    vi.spyOn(context, "newPage").mockImplementationOnce(async () => {
      const page = await newPage();
      vi.spyOn(page, "goto").mockImplementationOnce(async () => {
        await page.evaluate(() => console.error("logged before the failure"));
        throw failure;
      });
      return page;
    });
    return context;
  });

  await expect(openCatalogue("overview")).rejects.toThrow(failure);
  expect(closeSpy).toHaveBeenCalledTimes(1);
  expect(browser.contexts()).not.toContain(context);
  expect(browser.isConnected()).toBe(true);
}, 60_000);
