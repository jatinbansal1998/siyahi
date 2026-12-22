// The quadrants example in Chromium: dot sizes, draw order and where the corner names land come from laid-out
// boxes, which happy-dom does not compute.
import type { Locator, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { chartDrawn, openCatalogue, type Catalogue } from "./catalogue";

let catalogue: Catalogue;
let page: Page;
let chart: Locator;

beforeAll(async () => {
  catalogue = await openCatalogue("data/scatter-chart");
  page = catalogue.page;
  chart = page.locator('[data-slot="card"]', { hasText: "Products by price and sales" });
  await chart.locator('[data-slot="scatter-quadrant-names"] text').first().waitFor();
}, 60_000);

afterAll(async () => {
  await catalogue?.close();
});

/** Each dot's key and radius, in the order they are painted. */
const dots = () =>
  chart
    .locator('[data-slot="scatter-point"]')
    .evaluateAll((els) => els.map((el) => ({ key: el.getAttribute("data-key"), r: Number(el.getAttribute("r")) })));

/**
 * Resizes the page and waits until the chart has redrawn at the new width. A poll for four corner names, which the
 * old layout already had, passed before the redraw.
 */
async function resize(width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await chartDrawn(chart, '[data-slot="scatter-quadrant-names"] text');
}

/** The corner names', points' names' and dots' boxes, read at one moment, so no redraw falls between them. */
const layout = () =>
  chart.evaluate((card) => {
    const of = (selector: string) =>
      [...card.querySelectorAll(selector)].map((el) => el.getBoundingClientRect().toJSON() as DOMRect);
    return {
      corners: of('[data-slot="scatter-quadrant-names"] text'),
      names: of('[data-slot="scatter-labels"] text'),
      circles: of('[data-slot="scatter-point"]'),
    };
  });

const overlap = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

describe("ScatterChartCard with size and quadrants", { timeout: 60_000 }, () => {
  it("sizes each dot's area by its weight and paints the largest first", async () => {
    const painted = await dots();
    expect(painted[0]).toEqual({ key: "Basmati rice 5 kg", r: 20 });
    // Full-cream milk sells ₹13.1L against basmati's ₹18.4L: its area, not its radius, is that share.
    const milk = painted.find(({ key }) => key === "Full-cream milk")!;
    expect((milk.r / 20) ** 2).toBeCloseTo(1_310_000 / 1_840_000, 2);
  });

  for (const width of [1920, 390]) {
    it(`keeps the four corner names apart and clear of the points' names and dots at ${width} wide`, async () => {
      await resize(width);
      const { corners, names, circles } = await layout();
      expect(corners).toHaveLength(4);
      const clashes = corners.flatMap((a, i) => [...corners.slice(i + 1), ...names].filter((b) => overlap(a, b)));
      expect(clashes).toEqual([]);
      // Nor do the corner names sit on any dot: they keep to the bands the axis leaves above and below the data.
      expect(corners.flatMap((a) => circles.filter((b) => overlap(a, b)))).toEqual([]);
    });
  }

  it("rings each sized dot in the card colour, so overlapping dots keep their outlines", async () => {
    const rings = await chart
      .locator('[data-slot="scatter-point"]')
      .evaluateAll((points) =>
        points.map((dot) => [
          dot.previousElementSibling?.getAttribute("stroke"),
          dot.previousElementSibling?.getAttribute("fill"),
        ]),
      );
    expect(rings.length).toBeGreaterThan(0);
    expect(new Set(rings.map((ring) => ring.join(" ")))).toEqual(new Set(["var(--card) none"]));
  });

  it("selects a tapped dot and prints its figures under the chart", async () => {
    await page.setViewportSize({ width: 390, height: 1000 });
    const milk = chart.locator('[data-slot="scatter-point"][data-key="Full-cream milk"]');
    await milk.click();
    await expect.poll(() => milk.getAttribute("aria-pressed")).toBe("true");
    expect(await chart.locator('[data-slot="scatter-selection"]').innerText()).toBe(
      "Full-cream milk · price +3.0% · units +5.0% · ₹13.1L revenue",
    );
  });

  // Last, as it reloads the page. A name is placed by its width measured on a canvas; one measured in the fallback
  // before Geist arrived stayed cached for the page's life, and the names were drawn in Geist about 8px short (#83).
  it("places the corner names by Geist's widths when Geist arrives late", async () => {
    await page.route(/\.woff2$/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    try {
      await page.reload();
      await resize(390);
      // A right-hand name is placed at the plot's right edge less 6px and its measured width, so its drawn right
      // edge lands on that line only if it was measured in the face it is drawn in.
      const gaps = await chart.evaluate((card) => {
        const plot = card.querySelector(".recharts-cartesian-grid")!.getBoundingClientRect();
        // Drawn top left, top right, bottom left, bottom right.
        return [...card.querySelectorAll('[data-slot="scatter-quadrant-names"] text')]
          .filter((_, i) => i % 2 === 1)
          .map((text) => Math.round(plot.right - 6 - text.getBoundingClientRect().right));
      });
      expect(gaps).toEqual([0, 0]);
    } finally {
      await page.unrouteAll();
    }
  });
});

const trailsCard = () => page.locator('[data-slot="card"]', { hasText: "Sector rotation against Nifty 50" });

describe("ScatterChartCard with trails and quadrant washes", { timeout: 60_000 }, () => {
  // For a reader who asks for less motion, Recharts' own axis width came out short on a page opened from another, and the
  // title ran over the figures.
  it("keeps the vertical axis' figures clear of its title on a page opened from another", async () => {
    const other = await openCatalogue("data/histogram-chart", { reducedMotion: "reduce" });
    try {
      await chartDrawn(other.page.locator('[data-slot="card"]').first(), ".recharts-yAxis-tick-labels text");
      await other.page.evaluate(() => {
        location.hash = "#/data/scatter-chart";
      });
      const card = other.page.locator('[data-slot="card"]', { hasText: "Sector rotation against Nifty 50" });
      await chartDrawn(card, '[data-slot="scatter-point"]');
      const { title, figures } = await card.evaluate((el) => ({
        title: [...el.querySelectorAll("svg text")]
          .find((text) => text.textContent === "Relative strength momentum")
          ?.getBoundingClientRect().right,
        figures: [...el.querySelectorAll(".recharts-yAxis-tick-labels text")].map(
          (text) => text.getBoundingClientRect().left,
        ),
      }));
      expect(figures.length).toBeGreaterThan(2);
      for (const left of figures) expect(left).toBeGreaterThan(title ?? Number.NaN);
    } finally {
      await other.close();
    }
  });

  it("draws four toned quadrant washes, connected trails with progressive dots, and dims other trails on selection", async () => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    const card = trailsCard();
    await card.scrollIntoViewIfNeeded();
    await chartDrawn(card, '[data-slot="scatter-labels"] text');

    const washes = await card
      .locator('[data-slot="scatter-quadrant-wash"]')
      .evaluateAll((els) => els.map((el) => [el.getAttribute("data-quadrant"), el.getAttribute("data-tone")]));
    expect(washes).toEqual([
      ["topLeft", "accent"],
      ["topRight", "positive"],
      ["bottomLeft", "negative"],
      ["bottomRight", "warning"],
    ]);

    expect(await card.locator('[data-slot="scatter-trail"]').count()).toBe(8);
    expect(await card.locator('[data-slot="scatter-trail-dot"]').count()).toBe(32);
    // By default, zero dots or trails are dimmed or selected.
    expect(await card.locator("[data-dimmed]").count()).toBe(0);
    expect(await card.locator("[data-selected]").count()).toBe(0);

    // Record DOM node identities for all trails and head dots: hovering must neither reorder trails nor remount dots.
    await card.evaluate((el) => {
      const store = el as unknown as {
        trackedTrails?: Element[];
        trackedDots?: Element[];
      };
      store.trackedTrails = [...el.querySelectorAll('[data-slot="scatter-trail"]')];
      store.trackedDots = [...el.querySelectorAll('[data-slot="scatter-point"]')];
    });
    const nodesStable = () =>
      card.evaluate((el) => {
        const store = el as unknown as {
          trackedTrails?: Element[];
          trackedDots?: Element[];
        };
        const trailsNow = [...el.querySelectorAll('[data-slot="scatter-trail"]')];
        const dotsNow = [...el.querySelectorAll('[data-slot="scatter-point"]')];
        return {
          trailsSameOrder:
            store.trackedTrails?.length === trailsNow.length &&
            trailsNow.every((node, i) => node === store.trackedTrails?.[i]),
          dotsSameNodes:
            store.trackedDots?.length === dotsNow.length && dotsNow.every((node, i) => node === store.trackedDots?.[i]),
        };
      });

    // Empty corner of the plot (top-right inside the grid, clear of dots and trail stops).
    const emptyPlotSpot = async () => {
      const grid = await card.locator(".recharts-cartesian-grid").boundingBox();
      if (!grid) throw new Error("no plot grid");
      return { x: grid.x + 8, y: grid.y + 8 };
    };

    // Hovering Health Care dims the other seven trails and dots without reordering or remounting nodes;
    // moving onto empty plot area or outside the chart clears dimming and hides tooltips.
    const healthCare = card.locator('[data-slot="scatter-point"][data-key="Health Care"]');
    await healthCare.hover();
    await expect.poll(() => card.locator('[data-slot="scatter-trail"][data-dimmed="true"]').count()).toBe(7);
    expect(await card.locator('[data-slot="scatter-point"][data-dimmed="true"]').count()).toBe(7);
    expect(
      await card.locator('[data-slot="scatter-trail"][data-key="Health Care"]').getAttribute("data-dimmed"),
    ).toBeNull();
    expect(await nodesStable()).toEqual({ trailsSameOrder: true, dotsSameNodes: true });

    const empty = await emptyPlotSpot();
    await page.mouse.move(empty.x, empty.y);
    await expect.poll(() => card.locator("[data-dimmed]").count()).toBe(0);
    await expect.poll(() => card.locator(".recharts-tooltip-wrapper").innerText()).toBe("");

    await healthCare.hover();
    await expect.poll(() => card.locator('[data-slot="scatter-trail"][data-dimmed="true"]').count()).toBe(7);
    await page.mouse.move(0, 0);
    await expect.poll(() => card.locator("[data-dimmed]").count()).toBe(0);

    // Selecting Health Care keeps other trails dimmed even after the pointer leaves; a second click clears it.
    await healthCare.click();
    await page.mouse.move(0, 0);
    await expect.poll(() => card.locator('[data-slot="scatter-trail"][data-dimmed="true"]').count()).toBe(7);
    await healthCare.click();
    await page.mouse.move(0, 0);
    await expect.poll(() => card.locator("[data-dimmed]").count()).toBe(0);

    // Hovering an individual trail stop surfaces its date label and coordinates in a tooltip and dims other trails,
    // without moving DOM nodes; moving off onto empty plot area hides the tooltip and clears dimming.
    const oldestStop = card.locator('[data-slot="scatter-trail-stop"][data-key="Health Care"][data-step="0"]');
    await oldestStop.hover();
    const trailTooltip = card.locator('[data-slot="scatter-trail-tooltip"]');
    await expect.poll(() => trailTooltip.innerText()).toContain("13 Nov");
    expect(await trailTooltip.innerText()).toContain("100.1");
    expect(await trailTooltip.innerText()).toContain("100.8");
    expect(await card.locator('[data-slot="scatter-trail"][data-dimmed="true"]').count()).toBe(7);
    expect(await nodesStable()).toEqual({ trailsSameOrder: true, dotsSameNodes: true });

    await page.mouse.move(empty.x, empty.y);
    await expect.poll(() => trailTooltip.count()).toBe(0);
    await expect.poll(() => card.locator("[data-dimmed]").count()).toBe(0);

    // Clicking that trail stop fires onSelect before onSelectTrailPoint and selects the stop;
    // moving the pointer away hides the hover tooltip while keeping the selected trail highlighted.
    await oldestStop.click();
    const readout = card.locator('[data-slot="scatter-trail-selection"]');
    await expect.poll(() => readout.innerText()).toContain("13 Nov: ratio 100.1, momentum 100.8");
    expect(await readout.innerText()).toContain("13 Nov (100.1, 100.8) → 20 Nov");
    await page.mouse.move(empty.x, empty.y);
    await expect.poll(() => trailTooltip.count()).toBe(0);
    expect(await card.locator('[data-slot="scatter-trail"][data-dimmed="true"]').count()).toBe(7);
    expect(await card.locator('[data-slot="scatter-point"][data-selected="true"]').count()).toBe(1);

    // Clicking empty plot area clears both selection and dimming.
    await page.mouse.click(empty.x, empty.y);
    await expect.poll(() => card.locator("[data-dimmed]").count()).toBe(0);
    expect(await card.locator("[data-selected]").count()).toBe(0);
    expect(await card.locator('[data-slot="scatter-trail-dot"][data-active="true"]').count()).toBe(0);

    // Clicking a trail stop and pressing Escape also clears both selection and dimming.
    await oldestStop.click();
    await expect.poll(() => card.locator('[data-slot="scatter-point"][data-selected="true"]').count()).toBe(1);
    await page.mouse.move(0, 0);
    await page.keyboard.press("Escape");
    await expect.poll(() => card.locator("[data-dimmed]").count()).toBe(0);
    expect(await card.locator("[data-selected]").count()).toBe(0);
    expect(await trailTooltip.count()).toBe(0);

    // Switching trail length (5W -> 3W -> 5W) while a stop is selected clears stale hover and trail state cleanly.
    await oldestStop.click();
    await expect.poll(() => card.locator('[data-slot="scatter-trail"][data-dimmed="true"]').count()).toBe(7);
    await card.getByRole("button", { name: "3W" }).click();
    await expect.poll(() => card.locator('[data-slot="scatter-trail-dot"]').count()).toBe(16);
    await expect.poll(() => card.locator("[data-dimmed]").count()).toBe(0);
    expect(await card.locator("[data-selected]").count()).toBe(0);
    expect(await trailTooltip.count()).toBe(0);
    expect(await readout.innerText()).toContain("Hover or tap a sector");

    // Returning to 5W restores all 32 dots without resurrecting previous hover/selection state.
    await card.getByRole("button", { name: "5W" }).click();
    await expect.poll(() => card.locator('[data-slot="scatter-trail-dot"]').count()).toBe(32);
    expect(await card.locator("[data-dimmed]").count()).toBe(0);
    expect(await card.locator("[data-selected]").count()).toBe(0);
  });

  for (const width of [1280, 390]) {
    it(`places full-name labels without overlapping each other or corner names at ${width}px`, async () => {
      await page.setViewportSize({ width, height: 1000 });
      const card = trailsCard();
      await card.scrollIntoViewIfNeeded();
      await chartDrawn(card, '[data-slot="scatter-labels"] text');
      const { corners, names } = await card.evaluate((el) => {
        const of = (selector: string) =>
          [...el.querySelectorAll(selector)].map((node) => node.getBoundingClientRect().toJSON() as DOMRect);
        return {
          corners: of('[data-slot="scatter-quadrant-names"] text'),
          names: of('[data-slot="scatter-labels"] text'),
        };
      });
      expect(corners).toHaveLength(4);
      expect(names.length).toBeGreaterThanOrEqual(4);
      const all = [...corners, ...names];
      const clashes = all.flatMap((a, i) => all.slice(i + 1).filter((b) => overlap(a, b)));
      expect(clashes).toEqual([]);
    });
  }
});
