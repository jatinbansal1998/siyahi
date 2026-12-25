// Stacking, axes, reference lines, curves and selection.
import { describe, expect, it } from "vite-plus/test";
import { openCatalogue } from "./catalogue";
import { card, center, page, q1Lefts, quarterLines, settled, show, tooltipAt, useChartPage } from "./chart-page";

useChartPage();

describe("chart cards", { timeout: 60_000 }, () => {
  it("the quarterly bar example starts grouped and stacks on Stacked", async () => {
    await show("bar-chart");
    // A fresh page, so the default is what this reads and not a layout an earlier test chose.
    await page.reload();
    const chart = card("Revenue by channel and quarter");
    await chart.scrollIntoViewIfNeeded();
    expect((await q1Lefts(chart)).size).toBe(5);
    await chart.getByRole("button", { name: "Stacked" }).click();
    expect((await q1Lefts(chart)).size).toBe(1);
  });

  it("the quarterly bar example's stacked tooltip lists every series at the hovered quarter", async () => {
    await show("bar-chart");
    const chart = card("Revenue by channel and quarter");
    await chart.scrollIntoViewIfNeeded();
    await chart.getByRole("button", { name: "Stacked" }).click();
    // Grouped and stacked tooltips list the same figures, so prove the bars are stacked first.
    expect((await q1Lefts(chart)).size).toBe(1);
    const q1Online = chart.locator(".recharts-bar").first().locator(".recharts-bar-rectangle").first();
    const { x, y } = await center(q1Online);
    expect(await tooltipAt(chart, x, y, "Q1")).toEqual(
      quarterLines("Q1", "₹1,20,000", "₹40,000", "₹15,000", "₹9,000", "₹4,000"),
    );
  });

  it("a numeric x axis puts each tick at its value, not in a slot per row", async () => {
    await show("limits-and-events");
    const chart = card("Memory pressure of a test group, %");
    await chart.scrollIntoViewIfNeeded();
    const ticks = chart.locator(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value");
    await settled(ticks);
    expect(await ticks.allTextContents()).toEqual(["19:34", "19:35", "19:36", "19:37", "19:38", "19:39", "19:40"]);
    const grid = await chart.locator(".recharts-cartesian-grid").boundingBox();
    if (!grid) throw new Error("not laid out");
    // The domain is [0, 390]; the ticks sit at 2, 62, … 362 seconds.
    for (const [index, value] of [2, 62, 122, 182, 242, 302, 362].entries()) {
      const { x } = await center(ticks.nth(index));
      expect(x).toBeCloseTo(grid.x + (value / 390) * grid.width, 0);
    }
  });

  it("reference lines mark limits dashed and events solid, each with its label and emphasis", async () => {
    await show("limits-and-events");
    const chart = card("Memory pressure of a test group, %");
    await chart.scrollIntoViewIfNeeded();
    const lines = chart.locator(".recharts-reference-line");
    await settled(lines);
    const drawn = await lines.evaluateAll((groups) =>
      groups.map((g) => {
        const line = g.querySelector(".recharts-reference-line-line");
        const box = line?.getBoundingClientRect();
        return {
          stroke: line?.getAttribute("stroke"),
          dashed: Boolean(line?.getAttribute("stroke-dasharray")),
          upright: box ? box.width < 1 : false,
          left: box?.left ?? Number.NaN,
        };
      }),
    );
    expect(drawn.map(({ stroke, dashed, upright }) => ({ stroke, dashed, upright }))).toEqual([
      { stroke: "var(--muted-foreground)", dashed: true, upright: false },
      { stroke: "var(--foreground)", dashed: true, upright: false },
      { stroke: "var(--muted-foreground)", dashed: false, upright: true },
      { stroke: "var(--foreground)", dashed: false, upright: true },
    ]);
    // Recharts draws the limits' labels in a layer of their own, in the lines' order; text-xs tells them from the
    // ticks. The chart places the events' notes itself, shortest first.
    expect(await chart.locator("text.recharts-text.fill-muted-foreground.text-xs").allTextContents()).toEqual([
      "old limit, 80%",
      "new limit, 50%",
    ]);
    expect(await chart.locator('[data-slot="event-notes"] text').allTextContents()).toEqual(["killed", "limit 50%"]);
    const grid = await chart.locator(".recharts-cartesian-grid").boundingBox();
    if (!grid) throw new Error("not laid out");
    // Events sit at their second on the numeric axis, between samples.
    expect(drawn[2]?.left).toBeCloseTo(grid.x + (313 / 390) * grid.width, 0);
    expect(drawn[3]?.left).toBeCloseTo(grid.x + (367 / 390) * grid.width, 0);
  });

  it("the tooltip heading can say more than the x tick", async () => {
    await show("limits-and-events");
    const chart = card("Memory pressure of a test group, %");
    await chart.scrollIntoViewIfNeeded();
    await settled(chart.locator(".recharts-line-curve"));
    const grid = await chart.locator(".recharts-cartesian-grid").boundingBox();
    if (!grid) throw new Error("not laid out");
    // The sample at 75 s: ticks read 19:35, the tooltip the whole time and its zone.
    const x = grid.x + (75 / 390) * grid.width;
    expect(await tooltipAt(chart, x, grid.y + grid.height / 2, "19:35:13 IST")).toEqual([
      "19:35:13 IST",
      "Full pressure",
      "66%",
    ]);
  });

  it("a series of losses runs down from zero, unstacked, with the negative colour in its legend", async () => {
    await show("bar-chart");
    const chart = card("Operating loss by financial year");
    await chart.scrollIntoViewIfNeeded();
    const bars = chart.locator(".recharts-bar-rectangle path");
    await settled(bars);
    const ticks = chart.locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
    // Every tick in the unit of the largest, so the axis does not switch from lakh to thousands half way down.
    expect(await ticks.allTextContents()).toEqual(["−₹1L", "−₹0.8L", "−₹0.6L", "−₹0.4L", "−₹0.2L", "₹0"]);
    // Zero ends the value axis, so every bar hangs from the plot's top edge (the grid's box adds half a stroke).
    const plot = await chart.locator(".recharts-cartesian-grid").boundingBox();
    if (!plot) throw new Error("not laid out");
    const tops = await bars.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
    expect(tops).toHaveLength(4);
    for (const top of tops) expect(Math.abs(top - plot.y)).toBeLessThanOrEqual(1);
    const chip = chart.locator(".recharts-legend-wrapper .rounded-\\[2px\\]");
    expect(await chip.evaluate((el) => (el as HTMLElement).style.backgroundColor)).toBe("var(--negative)");
  });

  // Recharts measures a label once, before the fonts of a page opened directly have loaded, and wrapped by that.
  it("writes an amount in crore on one line of the value axis, on a page opened directly", async () => {
    const direct = await openCatalogue("data/area-chart");
    try {
      const ticks = direct.page.locator(".recharts-yAxis-tick-labels text", { hasText: "Cr" });
      await ticks.first().waitFor();
      await direct.page.evaluate(() => document.fonts.ready);
      const lines = await ticks.evaluateAll((els) => els.map((el) => el.querySelectorAll("tspan").length));
      expect(lines.length).toBeGreaterThan(2);
      expect(new Set(lines)).toEqual(new Set([1]));
    } finally {
      await direct.close();
    }
  });

  it("a fixed y domain and ticks hold the value axis at 0 to 100%", async () => {
    await show("limits-and-events");
    const chart = card("Memory pressure of a test group, %");
    await chart.scrollIntoViewIfNeeded();
    const ticks = chart.locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
    await settled(ticks);
    expect(await ticks.allTextContents()).toEqual(["0%", "25%", "50%", "75%", "100%"]);
    // The 80% limit sits a fifth of the way down from the top of a 0 to 100 axis.
    const grid = await chart.locator(".recharts-cartesian-grid").boundingBox();
    const limit = await chart.locator(".recharts-reference-line-line").first().boundingBox();
    if (!grid || !limit) throw new Error("not laid out");
    expect(limit.y).toBeCloseTo(grid.y + 0.2 * grid.height, 0);
  });

  it("a linear curve joins samples with straight segments", async () => {
    await show("limits-and-events");
    const chart = card("Memory pressure of a test group, %");
    await chart.scrollIntoViewIfNeeded();
    const path = chart.locator("path.recharts-line-curve");
    await settled(path);
    // A straight-segment path has only move and line commands; a monotone one has cubic curves (C).
    expect(await path.getAttribute("d")).toMatch(/^M[\d.,\sL-]+$/);
  });

  it("axis titles sit under the x ticks and beside the y ticks, read bottom to top", async () => {
    await show("bar-chart");
    const chart = card("Orders by hour");
    await chart.scrollIntoViewIfNeeded();
    // Recharts draws an axis title as text with the class it is given, in a layer of its own.
    const titles = chart.locator("text.recharts-text.fill-muted-foreground");
    await settled(titles);
    const drawn = await titles.evaluateAll((els) =>
      els.map((el) => ({
        text: el.textContent,
        transform: el.getAttribute("transform"),
        box: el.getBoundingClientRect().toJSON(),
      })),
    );
    const x = drawn.find((t) => t.text === "Hour of day (IST)");
    const y = drawn.find((t) => t.text === "Orders");
    const xTicks = await chart.locator(".recharts-xAxis-tick-labels").boundingBox();
    const yTicks = await chart.locator(".recharts-yAxis-tick-labels").boundingBox();
    if (!x || !y || !xTicks || !yTicks) throw new Error(`titles not drawn: ${JSON.stringify(drawn)}`);
    expect(x.box.top).toBeGreaterThanOrEqual(xTicks.y + xTicks.height - 1);
    expect(y.transform).toContain("rotate(-90");
    expect(y.box.right).toBeLessThanOrEqual(yTicks.x + 1);
  });

  it("a two-line x tick prints each row's figure under its name", async () => {
    await show("bar-chart");
    const chart = card("Profit by financial year");
    await chart.scrollIntoViewIfNeeded();
    const ticks = chart.locator(".recharts-xAxis-tick-labels text");
    await settled(ticks);
    const lines = await ticks.evaluateAll((els) =>
      els.map((el) => [...el.querySelectorAll("tspan")].map((t) => t.textContent)),
    );
    expect(lines).toEqual([
      ["FY22", "+₹1.4L"],
      ["FY23", "+₹1.9L"],
      ["FY24", "−₹1.6L"],
      ["FY25", "+₹1.3L"],
      ["FY26", "−₹1.2L"],
    ]);
    // The second line sits under the first.
    const [name, detail] = await ticks
      .first()
      .locator("tspan")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
    expect(detail).toBeGreaterThan(name ?? Number.POSITIVE_INFINITY);
  });

  it("a bar below zero takes the series' negative colour, as a tint inside a full edge, and in the tooltip", async () => {
    await show("bar-chart");
    const chart = card("Profit by financial year");
    await chart.scrollIntoViewIfNeeded();
    const bars = chart.locator(".recharts-bar-rectangle path");
    await settled(bars);
    expect(await bars.evaluateAll((els) => els.map((el) => el.getAttribute("stroke")))).toEqual([
      "var(--positive)",
      "var(--positive)",
      "var(--negative)",
      "var(--positive)",
      "var(--negative)",
    ]);
    expect(await bars.nth(2).getAttribute("fill")).toBe(
      "color-mix(in oklab, var(--negative) var(--bar-tint), var(--card))",
    );
    const { x, y } = await center(bars.nth(2));
    await tooltipAt(chart, x, y, "FY24");
    const swatch = chart.locator(".recharts-tooltip-wrapper span").first();
    expect(await swatch.evaluate((el) => (el as HTMLElement).style.backgroundColor)).toBe("var(--negative)");
  });

  it("a click picks a year, fading the others, and a second click clears it", async () => {
    await show("bar-chart");
    const chart = card("Profit by financial year");
    await chart.scrollIntoViewIfNeeded();
    const bars = chart.locator(".recharts-bar-rectangle path");
    // A faded bar's interior mixes further toward the card; its outline stays at full colour, so it keeps 3:1.
    const faded = async () => {
      await settled(bars);
      return bars.evaluateAll((els) =>
        els.map((el) => (el.getAttribute("fill") ?? "").includes("var(--bar-dim-tint)")),
      );
    };
    const none = [false, false, false, false, false];
    expect(await faded()).toEqual(none);
    await bars.nth(2).click();
    expect(await faded()).toEqual([true, true, false, true, true]);
    expect(await bars.evaluateAll((els) => els.every((el) => el.getAttribute("stroke")?.startsWith("var(--")))).toBe(
      true,
    );
    await expect.poll(() => chart.locator('[data-slot="card-description"]').innerText()).toContain("FY24 picked");
    await bars.nth(2).click();
    expect(await faded()).toEqual(none);
  });

  it("selects the full highlighted category outside the bar", async () => {
    await show("bar-chart");
    const chart = card("Profit by financial year");
    await chart.scrollIntoViewIfNeeded();
    const bars = chart.locator(".recharts-bar-rectangle path");
    await settled(bars);
    const grid = await chart.locator(".recharts-cartesian-grid").boundingBox();
    if (!grid) throw new Error("not laid out");
    const { x } = await center(bars.nth(2));
    await tooltipAt(chart, x, grid.y + 2, "FY24");
    await page.mouse.click(x, grid.y + 2);
    await expect.poll(() => chart.locator('[data-slot="card-description"]').innerText()).toContain("FY24 picked");
    await page.mouse.click(x, grid.y + 2);
    await expect
      .poll(() =>
        bars.evaluateAll((els) => els.some((el) => (el.getAttribute("fill") ?? "").includes("var(--bar-dim-tint)"))),
      )
      .toBe(false);
  });

  it("marks a hovered month in the charts that share its syncId, and nowhere over quarters", async () => {
    await show("chart-panels");
    const growth = card("Growth by fund");
    const value = card("Value by kind");
    const quarters = card("Money added by kind and quarter");
    await growth.scrollIntoViewIfNeeded();
    const ticks = growth.locator(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value");
    await settled(ticks);
    const grid = await growth.locator(".recharts-cartesian-grid").boundingBox();
    if (!grid) throw new Error("not laid out");
    const { x } = await center(ticks.filter({ hasText: "Oct" }));
    await tooltipAt(growth, x, grid.y + grid.height / 2, "Oct");
    const heading = async () => (await value.locator(".recharts-tooltip-wrapper").innerText()).split("\n")[0];
    await expect.poll(heading).toBe("Oct");
    expect(await value.locator(".recharts-tooltip-cursor").count()).toBe(1);
    expect(await quarters.locator(".recharts-tooltip-cursor").count()).toBe(0);
  });

  it("settles at every phone width, where a year's note fits one axis width and not the next", async () => {
    await show("limits-and-events");
    const chart = card("Cash kept each month, by financial year");
    const size = page.viewportSize();
    try {
      // A chart that never settles throws React's "maximum update depth", which closing the catalogue reports.
      for (let width = 320; width <= 460; width += 7) {
        await page.setViewportSize({ width, height: 900 });
        await expect
          .poll(() => chart.locator("svg.recharts-surface").first().getAttribute("width"))
          .toBe(String(await chart.locator('[data-slot="chart"]').evaluate((box) => box.clientWidth)));
      }
    } finally {
      if (size) await page.setViewportSize(size);
    }
    // Each year's line stands between two bars.
    const [bars, rules] = await Promise.all(
      [".recharts-bar-rectangle path", ".recharts-reference-line-line"].map((mark) =>
        chart.locator(mark).evaluateAll((marks) =>
          marks.map((each) => {
            const { left, right } = each.getBoundingClientRect();
            return { left, right };
          }),
        ),
      ),
    );
    expect(rules).toHaveLength(2);
    for (const rule of rules ?? [])
      expect((bars ?? []).some(({ left, right }) => left < rule.left && right > rule.right)).toBe(false);
  });

  it("names every other month, evenly and with the latest, where they do not all fit", async () => {
    await show("limits-and-events");
    const ticks = card("Cash kept each month, by financial year").locator(
      ".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value",
    );
    await settled(ticks);
    const names = await ticks.allTextContents();
    expect(names.at(-1)).toBe("Oct 2026");
    const months = names.map((name) => new Date(`1 ${name}`)).map((day) => day.getFullYear() * 12 + day.getMonth());
    expect(new Set(months.slice(1).map((month, i) => month - (months[i] ?? 0))).size).toBe(1);
  });
});
