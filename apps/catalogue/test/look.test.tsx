// Reads the front page's "At a glance" app page in Chromium: the look comes from the theme's CSS, which happy-dom
// does not apply.
import type { Locator, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, themeColor, type Catalogue } from "./catalogue";

let catalogue: Catalogue;
let page: Page;

beforeAll(async () => {
  // Wide enough for the masthead's line and its actions to share a row, as on a laptop page without the sidebar.
  catalogue = await openCatalogue("overview/at-a-glance", { viewport: { width: 1600, height: 900 } });
  page = catalogue.page;
}, 60_000);

afterAll(async () => {
  await catalogue?.close();
});

const example = (): Locator => page.locator('[data-slot="example-preview"]').first();

const style = (locator: Locator, ...names: string[]): Promise<string[]> =>
  locator.evaluate((el, props) => props.map((prop) => getComputedStyle(el).getPropertyValue(prop)), names);

const token = (name: string): Promise<string> => themeColor(page, name);

const TRANSPARENT = "rgba(0, 0, 0, 0)";

describe("the look", { timeout: 60_000 }, () => {
  it("opens on a masthead: a 30px title, the actions at the right and a hairline under it", async () => {
    const masthead = example().locator('[data-slot="page-header"]');
    expect(await style(masthead, "border-bottom-width", "border-radius", "background-color")).toEqual([
      "1px",
      "0px",
      TRANSPARENT,
    ]);
    expect(await style(masthead.locator("h1"), "font-size")).toEqual(["30px"]);
    const right = await masthead.evaluate((el) => {
      const actions = el.lastElementChild as Element;
      return Math.round(el.getBoundingClientRect().right - actions.getBoundingClientRect().right);
    });
    expect(right).toBe(0);
  });

  it("draws no counter numbers before PanelGrid card titles", async () => {
    const titles = example().locator('[data-slot="panel"] [data-slot="card-title"]');
    expect(await titles.count()).toBeGreaterThan(0);
    const contents = await titles.evaluateAll((els) => els.map((el) => getComputedStyle(el, "::before").content));
    expect(contents.every((content) => content === "none")).toBe(true);
  });

  it("anchors CardHeader with a top hairline and sets CardTitle 16px semibold in the foreground colour", async () => {
    const header = example().locator('[data-slot="panel"] [data-slot="card-header"]').first();
    const title = header.locator('[data-slot="card-title"]');
    expect(await style(header, "border-top-width", "border-top-color", "padding-top", "border-bottom-width")).toEqual([
      "1px",
      await token("--border"),
      "12px",
      "0px",
    ]);
    expect(await style(title, "font-size", "font-weight", "color")).toEqual([
      "16px",
      "600",
      await token("--foreground"),
    ]);
  });

  it("fills the selected toggle with the text colour, so the reader sees which one is on", async () => {
    const items = example().getByRole("group", { name: "Period" }).locator('[data-slot="toggle-group-item"]');
    const drawn = await items.evaluateAll((els) =>
      els.map((el) => [el.getAttribute("aria-pressed"), getComputedStyle(el).backgroundColor]),
    );
    const ink = await token("--foreground");
    expect(drawn.map(([pressed, fill]) => [pressed, fill === ink])).toEqual([
      ["false", false],
      ["true", true],
      ["false", false],
    ]);
  });

  it("sets the page in the Apple system face, then Geist, and its column heads in small muted mono capitals", async () => {
    const font = async (locator: Locator) => ((await style(locator, "font-family"))[0] ?? "").replace(/"/g, "");
    const sans = /^-apple-system, BlinkMacSystemFont, Geist Variable, Geist Fallback,/;
    const header = example().locator('[data-slot="page-header"]');
    expect(await font(header.locator("h1"))).toMatch(sans);
    expect(await font(example().getByRole("button", { name: "Export" }))).toMatch(sans);
    expect(await font(page.locator('[data-sidebar="menu-button"]').first())).toMatch(sans);
    expect(await font(header.locator('[data-slot="page-header-description"]'))).toMatch(sans);
    const head = example().locator('[data-slot="table-head"]').first();
    const [family, transform, size, color] = await style(head, "font-family", "text-transform", "font-size", "color");
    expect([family?.replace(/"/g, "").startsWith("JetBrains Mono"), transform, size, color]).toEqual([
      true,
      "uppercase",
      "11px",
      await token("--muted-foreground"),
    ]);
  });

  it("sets a MetricStrip figure's label in small monospaced capitals", async () => {
    const label = example().locator('[data-slot="metric-strip-label"]').first();
    const [font, transform, size] = await style(label, "font-family", "text-transform", "font-size");
    expect([font?.startsWith('"JetBrains Mono'), transform, size]).toEqual([true, "uppercase", "11px"]);
  });

  it("draws an amount in JetBrains Mono and its rupee sign, which JetBrains Mono lacks, in Geist Mono a digit wide", async () => {
    const widths = await example().evaluate(
      async (el, texts) => {
        const spans = texts.map((text) => {
          const span = document.createElement("span");
          span.className = "font-mono text-xs";
          span.dataset.probe = text;
          span.textContent = text;
          el.append(span);
          return span;
        });
        await document.fonts.ready;
        return spans.map((span) => span.getBoundingClientRect().width);
      },
      ["₹1,53,110", "₹".repeat(10), "0".repeat(10)],
    );
    expect(widths[1]).toBe(widths[2]);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument");
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: '[data-probe^="₹1"]' });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    await page.locator("[data-probe]").evaluateAll((spans) => spans.forEach((span) => span.remove()));
    expect(fonts.map((font) => [font.familyName, font.glyphCount])).toEqual([
      ["JetBrains Mono", 8],
      ["Geist Mono", 1],
    ]);
  });

  it("filters the holdings as the reader searches, and totals the rows shown", async () => {
    const search = example().getByRole("searchbox", { name: "Search holdings" });
    await search.fill("small cap");
    const body = example().locator('[data-slot="table-body"] [data-slot="table-row"]');
    await expect.poll(() => body.count()).toBe(1);
    expect(await example().locator('[data-slot="table-footer"]').innerText()).toContain("₹3,18,200");
    await search.fill("");
    await expect.poll(() => body.count()).toBe(5);
  });

  it("washes only the figure and the rows the page marks, and outlines the figure", async () => {
    const figures = example().locator('[data-slot="metric-strip-item"]');
    const fills = await figures.evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor));
    // The middle figure, cash flow, is marked negative; the others show the page through.
    expect(fills.map((fill) => fill === TRANSPARENT)).toEqual([true, false, true]);
    const outline = await figures
      .nth(1)
      .evaluate((el) => [getComputedStyle(el).outlineWidth, getComputedStyle(el).outlineColor]);
    expect(outline[0]).toBe("1px");
    expect(outline[1]).not.toBe(TRANSPARENT);
    const rows = example().locator('[data-slot="table-body"] [data-slot="table-row"]');
    const rowFills = await rows.evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor));
    // Gold bonds (warning) and the small cap fund (negative) are marked; rows on track stay clear.
    expect(rowFills.map((fill) => fill !== TRANSPARENT)).toEqual([false, false, true, false, true]);
  });
});
