// Reads the chart picks in Chromium: names at the line ends, quiet series, forecast and today, gridlines, tinted bars,
// motion and stale blocks. Recharts lays charts out from measured sizes, which happy-dom does not have.
import type { Locator, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, themeColor, type Catalogue } from "./catalogue";

let catalogue: Catalogue;
let page: Page;

beforeAll(async () => {
  catalogue = await openCatalogue("data/chart-panels");
  page = catalogue.page;
}, 60_000);

afterAll(async () => {
  await catalogue?.close();
});

/** Goes to a family's route and waits for its page, by its title, so no locator reads the page it left. */
const open = async (route: string, title: string): Promise<Locator> => {
  await page.goto(page.url().replace(/#.*/, `#/${route}`));
  await page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();
  const preview = page.locator('[data-slot="example-preview"]').first();
  await preview.locator(".recharts-surface").first().waitFor();
  return preview;
};

const card = (scope: Locator, title: string): Locator =>
  scope.locator('[data-slot="card"]', { has: page.locator('[data-slot="card-title"]', { hasText: title }) });

const endNames = (chart: Locator): Promise<string[]> =>
  chart.locator('[data-slot="end-labels"] text').allTextContents();

/** How strongly an element draws: its opacity times every ancestor's, as the browser composites them. */
const strength = (el: Element): number => {
  let value = 1;
  for (let node: Element | null = el; node; node = node.parentElement) value *= Number(getComputedStyle(node).opacity);
  return value;
};

interface LineEnd {
  reach: number;
  dot: number;
  opacity: number;
  whole: boolean;
  laidOut: boolean;
}

/** What the motion test leaves on the page's window. */
interface LineEndProbe {
  lineEnd(): LineEnd | undefined;
  frames: LineEnd[];
  observer?: MutationObserver;
}

/** An element's fade-in: its animation's name and delay. */
const timing = (el: Element): string[] => [getComputedStyle(el).animationName, getComputedStyle(el).animationDelay];

describe("chart ink", { timeout: 60_000 }, () => {
  it("names each line at its end in a gutter, spread 14px apart where ends crowd, with no legend", async () => {
    const funds = card(await open("data/chart-panels", "Chart panels"), "Growth by fund");
    await expect.poll(() => endNames(funds)).toEqual(["Gold", "Nifty 50", "Flexi cap", "Debt", "Small cap"]);
    expect(await funds.locator(".recharts-legend-wrapper").count()).toBe(0);
    const ys = await funds
      .locator('[data-slot="end-labels"] text')
      .evaluateAll((texts) => texts.map((text) => Number(text.getAttribute("y"))));
    expect(ys.slice(1).every((y, i) => y - (ys[i] ?? 0) >= 13.99)).toBe(true);
    // The names sit right of the plot, past the last point.
    const grid = await funds.locator(".recharts-cartesian-grid").boundingBox();
    const first = await funds.locator('[data-slot="end-labels"] text').first().boundingBox();
    expect(first && grid && first.x).toBeGreaterThanOrEqual((grid?.x ?? 0) + (grid?.width ?? 0));
  });

  it("falls back to a legend below on a phone", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    try {
      const funds = card(await open("data/chart-panels", "Chart panels"), "Growth by fund");
      await expect.poll(() => funds.locator(".recharts-legend-wrapper").count()).toBe(1);
      expect(await funds.locator('[data-slot="end-labels"]').count()).toBe(0);
    } finally {
      await page.setViewportSize({ width: 1280, height: 900 });
    }
  });

  it("draws quiet series first in grey and still names every line, a grey one muted with no square", async () => {
    const funds = card(await open("data/many-series", "Many series"), "Growth by fund");
    await expect
      .poll(async () => (await endNames(funds)).toSorted())
      .toEqual(["Debt", "Flexi cap", "Gold", "International", "Liquid", "Mid cap", "Nifty 50", "Small cap"]);
    const strokes = await funds
      .locator(".recharts-line:not(.chart-forecast) .recharts-line-curve")
      .evaluateAll((paths) => paths.map((path) => path.getAttribute("stroke")));
    expect(strokes).toEqual([...Array(6).fill("var(--muted-foreground)"), "var(--chart-1)", "var(--chart-2)"]);
    // A square for each coloured series only; the grey names are muted.
    const names = funds.locator('[data-slot="end-labels"]');
    expect(await names.locator("rect").count()).toBe(2);
    expect(await names.locator("text", { hasText: "Debt" }).getAttribute("class")).toContain("fill-muted-foreground");
  });

  it("lists every series in the phone legend, and a grey name there raises its line in the text colour", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    try {
      const funds = card(await open("data/many-series", "Many series"), "Growth by fund");
      const legend = funds.locator(".recharts-legend-wrapper");
      await expect
        .poll(async () => (await legend.locator(":scope > div > *").allTextContents()).toSorted())
        .toEqual(["Debt", "Flexi cap", "Gold", "International", "Liquid", "Mid cap", "Nifty 50", "Small cap"]);
      const debt = legend.getByRole("button", { name: "Debt" });
      const raised = funds.locator(".recharts-line.chart-raised:not(.chart-forecast) .recharts-line-curve");
      expect(await raised.count()).toBe(0);
      await debt.click();
      expect(await debt.getAttribute("aria-pressed")).toBe("true");
      // Pressing a name raises its line; it does not open the tooltip over the lines.
      await page.mouse.move(0, 0);
      expect(await funds.locator(".recharts-tooltip-wrapper").evaluate((el) => getComputedStyle(el).visibility)).toBe(
        "hidden",
      );
      await expect.poll(() => raised.getAttribute("stroke")).toBe("var(--foreground)");
      // The same path as Debt's grey line (second in draw order), drawn over every other line.
      const grey = funds.locator(".recharts-line:not(.chart-forecast, .chart-raised) .recharts-line-curve").nth(1);
      // The grey lines ease into the phone's layout over the 350ms draw; the raised one does not animate.
      await expect
        .poll(async () => (await grey.getAttribute("d")) === (await raised.getAttribute("d")), { timeout: 3000 })
        .toBe(true);
      expect(
        await funds.locator(".recharts-line").evaluateAll((lines) => lines.at(-1)?.classList.contains("chart-raised")),
      ).toBe(true);
      await debt.click();
      expect(await raised.count()).toBe(0);
      // By keyboard: after moving along the plot, Enter on a legend name raises its line and opens no tooltip.
      await funds.locator(".recharts-surface").focus();
      await page.keyboard.press("ArrowRight");
      await debt.focus();
      await page.keyboard.press("Enter");
      expect(await debt.getAttribute("aria-pressed")).toBe("true");
      expect(await funds.locator(".recharts-tooltip-wrapper").evaluate((el) => getComputedStyle(el).visibility)).toBe(
        "hidden",
      );
    } finally {
      await page.setViewportSize({ width: 1280, height: 900 });
    }
  });

  it("dashes a forecast after its point over a hatched band, hollows its end dots and rules today in the link colour", async () => {
    const chart = card(await open("data/forecast-and-today", "Forecast and today"), "Growth against plan");
    // The dashed copies; each sits on a card-coloured halo copy of its own.
    const forecast = chart.locator('.recharts-line.chart-forecast .recharts-line-curve:not([stroke="var(--card)"])');
    await expect.poll(() => forecast.count()).toBe(2);
    // Recharts animates the dash while a line draws in; once drawn, the forecast copy keeps its own.
    await expect.poll(() => forecast.first().getAttribute("stroke-dasharray")).toMatch(/^5(px)?,? 4(px)?/);
    // Each copy is clipped to its side of the forecast point.
    const clips = await chart
      .locator(".recharts-line")
      .evaluateAll((lines) => lines.map((line) => getComputedStyle(line).clipPath));
    expect(clips.every((clip) => clip.startsWith("url("))).toBe(true);
    const marks = chart.locator('[data-slot="time-marks"]');
    expect(await marks.locator("rect[fill^='url(']").count()).toBe(1);
    expect(await marks.locator("text").allTextContents()).toEqual(["Forecast", "Today"]);
    expect(await marks.locator("line").last().getAttribute("stroke")).toBe("var(--link)");
    // One end dot per line, hollow: the solid copy draws none past the forecast point.
    const dots = chart.locator(".recharts-line-dots circle");
    await expect.poll(() => dots.count()).toBe(2);
    expect(await dots.evaluateAll((circles) => circles.map((circle) => circle.getAttribute("fill")))).toEqual([
      "var(--card)",
      "var(--card)",
    ]);
  });

  it("draws solid gridlines and no fill under overlapping areas", async () => {
    const panels = await open("data/chart-panels", "Chart panels");
    const grid = panels.locator(".recharts-cartesian-grid line").first();
    expect(await grid.evaluate((line) => getComputedStyle(line).strokeDasharray)).toBe("none");
    const fills = await card(panels, "Value by kind")
      .locator(".recharts-area-area")
      .evaluateAll((areas) => areas.map((area) => area.getAttribute("fill")));
    expect(fills.length).toBeGreaterThan(0);
    expect(fills.every((fill) => fill === "none")).toBe(true);
  });

  it("draws every bar as a tint inside a 1px edge of its colour, fading in", async () => {
    const bars = card(await open("data/chart-panels", "Chart panels"), "Money added by kind and quarter").first();
    const bar = bars.locator(".recharts-bar-rectangle path").first();
    await bar.waitFor();
    const [fill, stroke, width] = await bar.evaluate((path) => [
      path.getAttribute("fill"),
      path.getAttribute("stroke"),
      path.getAttribute("stroke-width"),
    ]);
    expect([fill, stroke, width]).toEqual([
      "color-mix(in oklab, var(--chart-1) var(--bar-tint), var(--card))",
      "var(--chart-1)",
      "1",
    ]);
    // The browser resolves the theme's share: most of the colour, so a chart reads filled and a thin stacked segment shows (#94).
    const [painted, half] = await bar.evaluate((path) => {
      const probe = document.createElement("div");
      path.closest('[data-slot="card"]')!.append(probe);
      probe.style.backgroundColor = "color-mix(in oklab, var(--chart-1) 70%, var(--card))";
      const expected = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return [getComputedStyle(path).fill, expected];
    });
    expect(painted).toBe(half);
    expect(
      await bars
        .locator(".recharts-bar-rectangles")
        .first()
        .evaluate((g) => getComputedStyle(g).animationName),
    ).toBe("chart-fade-in");
  });

  it("fades a line chart's names in after its lines draw, bars at once, and nothing under reduced motion", async () => {
    const panels = await open("data/chart-panels", "Chart panels");
    const names = card(panels, "Growth by fund").locator('[data-slot="end-labels"]');
    await names.waitFor();
    // The names fade in as the 350ms draw settles (200ms delay); a stack's fills reveal with their lines, so no fade can blank them on an update.
    expect(await names.evaluate(timing)).toEqual(["chart-fade-in", "0.2s"]);
    const fill = card(panels, "Value by kind").locator(".recharts-area-area").first();
    // Recharts may swap the fill's path as the chart settles; a path read as it is replaced has no style at all.
    await expect.poll(async () => (await fill.evaluate(timing))[0]).toBe("none");
    const bars = card(panels, "Money added by kind and quarter").first().locator(".recharts-bar-rectangles").first();
    expect(await bars.evaluate(timing)).toEqual(["chart-fade-in", "0s"]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    try {
      expect((await names.evaluate(timing))[0]).toBe("none");
      expect((await bars.evaluate(timing))[0]).toBe("none");
    } finally {
      await page.emulateMedia({ reducedMotion: null });
    }
  });

  it("draws a line in on its first draw only: widened, it reaches its end dot at once, and the dot does not fade again", async () => {
    await page.setViewportSize({ width: 1000, height: 900 });
    try {
      // The first line's end as the reader sees it: how far along its path Recharts' dash has drawn it, where its end
      // dot is, and how strongly the dot shows. Recorded on every change to the page from the first draw on.
      await page.evaluate(() => {
        const probe = window as unknown as LineEndProbe;
        probe.lineEnd = () => {
          const chart = [...document.querySelectorAll('[data-slot="card-title"]')]
            .find((title) => title.textContent === "Sales growth against the category")
            ?.closest('[data-slot="card"]')
            ?.querySelector('[data-slot="chart"]');
          const line = chart?.querySelector<SVGPathElement>(".recharts-line-curve");
          const dot = chart?.querySelector(".recharts-line-dots circle");
          if (!chart || !line || !dot) return undefined;
          const length = line.getTotalLength();
          const dash = line.getAttribute("stroke-dasharray");
          const drawn = dash ? Math.min(parseFloat(dash), length) : length;
          return {
            reach: line.getPointAtLength(drawn).x,
            dot: Number(dot.getAttribute("cx")),
            opacity: Number(getComputedStyle(dot.closest(".recharts-line-dots")!).opacity),
            whole: drawn >= length - 0.01,
            laidOut: chart.querySelector("svg.recharts-surface")?.getAttribute("width") === String(chart.clientWidth),
          };
        };
        probe.frames = [];
        probe.observer = new MutationObserver(() => {
          const now = probe.lineEnd();
          if (now) probe.frames.push(now);
        });
        probe.observer.observe(document.body, { subtree: true, childList: true, attributes: true });
      });
      /** Waits until the chart is laid out at the page's width with its line drawn whole and its dot shown. */
      const settled = () =>
        page.waitForFunction(() => {
          const now = (window as unknown as LineEndProbe).lineEnd();
          return now?.laidOut && now.whole && Math.abs(now.reach - now.dot) < 1 && now.opacity === 1;
        });
      const frames = () => page.evaluate(() => (window as unknown as LineEndProbe).frames.splice(0));

      await open("data/line-chart", "Line chart");
      await settled();
      // Two frames for the chart to render again once its draw-in has ended.
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      expect((await frames()).some(({ reach, dot }) => dot - reach > 50)).toBe(true);

      await page.setViewportSize({ width: 1400, height: 900 });
      await settled();
      expect((await frames()).filter(({ reach, dot, opacity }) => Math.abs(reach - dot) >= 1 || opacity < 1)).toEqual(
        [],
      );
    } finally {
      await page.evaluate(() => {
        (window as unknown as LineEndProbe).observer?.disconnect();
      });
      await page.setViewportSize({ width: 1280, height: 900 });
    }
  });

  it("lays a forecast's dashed lines and its labels on page-coloured halos over the hatching", async () => {
    const chart = card(await open("data/forecast-and-today", "Forecast and today"), "Growth against plan");
    const halos = chart.locator('.recharts-line.chart-forecast .recharts-line-curve[stroke="var(--card)"]');
    await expect.poll(() => halos.count()).toBe(2);
    // Every halo paints before every coloured line, so no series' halo covers a neighbour's dashes.
    const order = await chart
      .locator(".recharts-line-curve")
      .evaluateAll((curves) => curves.map((curve) => curve.getAttribute("stroke") === "var(--card)"));
    expect(order.slice(0, 2)).toEqual([true, true]);
    expect(order.slice(2).every((halo) => !halo)).toBe(true);
    const labels = await chart
      .locator('[data-slot="time-marks"] text')
      .evaluateAll((texts) => texts.map((text) => [getComputedStyle(text).paintOrder, getComputedStyle(text).stroke]));
    // var(--card) inside an open card is the page colour: the halos match the canvas under them, not a grey.
    const canvas = await themeColor(page, "--background");
    expect(labels).toEqual([
      ["stroke", canvas],
      ["stroke", canvas],
    ]);
  });

  it("greys a block the page marks stale and says since when", async () => {
    const stale = await open("data/stale-data", "Stale data");
    const tile = stale.locator('[data-slot="metric-strip-item"]', { hasText: "Gift cards" });
    expect(await tile.locator('[data-slot="stale-note"]').textContent()).toBe("Stale · 3 Nov");
    expect(await tile.locator('[data-slot="metric-strip-value"]').evaluate((el) => getComputedStyle(el).color)).toBe(
      await themeColor(page, "--muted-foreground"),
    );
    const fresh = stale.locator('[data-slot="metric-strip-item"]', { hasText: "Revenue" });
    expect(await fresh.locator('[data-slot="stale-note"]').count()).toBe(0);
    const chart = card(stale, "Value by kind");
    expect(await chart.locator('[data-slot="stale-note"]').textContent()).toBe("Stale · 3 Nov");
    // Grey and faded to 65%: stale reads faintly, so no dark slot's line draws heavier than a fresh one.
    expect(
      await chart
        .locator('[data-slot="chart"]')
        .evaluate((el) => [getComputedStyle(el).filter, getComputedStyle(el).opacity]),
    ).toEqual(["grayscale(1)", "0.65"]);
    expect(await tile.locator('[data-slot="sparkline"]').evaluate((el) => getComputedStyle(el).opacity)).toBe("0.65");
    // The notes and the figure keep their text contrast: drawn at full strength, nothing above them faded either.
    for (const text of [
      chart.locator('[data-slot="stale-note"]'),
      tile.locator('[data-slot="stale-note"]'),
      tile.locator('[data-slot="metric-strip-value"]'),
    ]) {
      expect(await text.evaluate(strength)).toBe(1);
    }
  });
});
