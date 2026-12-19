// Sideways and stacked bars, ticks at the domain's ends, mark names, waterfalls and legends.
import { describe, expect, it } from "vite-plus/test";
import type { Locator } from "playwright";
import { card, center, onePlot, page, settled, show, tooltipAt, useChartPage } from "./chart-page";

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Hovers bar `index`, waits for its category's tooltip to come to rest, and gives the tooltip's and every bar's box. */
async function hoverBar(chart: Locator, index: number, heading: string) {
  await chart.scrollIntoViewIfNeeded();
  const bars = chart.locator(".recharts-bar-rectangle");
  await settled(bars);
  const { x, y } = await center(bars.nth(index));
  await tooltipAt(chart, x, y, heading);
  const tooltip = chart.locator(".recharts-tooltip-wrapper");
  await settled(tooltip);
  const boxes = await bars.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as Box));
  return { tooltip: (await tooltip.boundingBox())!, card: (await chart.boundingBox())!, bars: boxes };
}

useChartPage();

describe("chart cards", { timeout: 60_000 }, () => {
  it("horizontal bars put the categories down the left, each name beside its own bars", async () => {
    await show("bar-chart");
    const chart = card("Spend by team against plan or last year");
    await chart.scrollIntoViewIfNeeded();
    const names = chart.locator(".recharts-yAxis-tick-labels text.recharts-cartesian-axis-tick-value");
    await settled(names);
    expect(await names.evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")))).toEqual([
      "Engineering and Infrastructure",
      "Sales and Business Development",
      "Finance, Legal & Compliance",
      "Marketing and Communications",
      "Customer Support and Success",
      "Operations",
    ]);
    const bars = chart.locator(".recharts-bar").first().locator(".recharts-bar-rectangle path");
    const lefts = new Set<number>();
    for (let i = 0; i < 6; i++) {
      const bar = await bars.nth(i).boundingBox();
      const name = await names.nth(i).boundingBox();
      if (!bar || !name) throw new Error("not laid out");
      // Bars grow rightwards from one baseline, right of the names; a team's bar sits by its name's first line.
      lefts.add(Math.round(bar.x));
      expect(bar.x).toBeGreaterThanOrEqual(name.x + name.width);
      expect(Math.abs(bar.y - name.y)).toBeLessThan(24);
    }
    expect(lefts.size).toBe(1);
  });

  it("two-line ticks remain readable and do not overlap in a narrow scrolling chart", async () => {
    await show("bar-chart");
    const chart = card("Profit by financial year");
    const fill = (selector: string) =>
      chart
        .locator(selector)
        .first()
        .evaluate((el) => getComputedStyle(el).fill);
    await chart.scrollIntoViewIfNeeded();
    await settled(chart.locator(".recharts-xAxis-tick-labels text"));
    // Every tick takes the theme's muted colour, not Recharts' fixed #666, so it follows the scheme.
    const muted = await chart.evaluate((el) => {
      const probe = el.appendChild(document.createElement("span"));
      probe.style.color = "var(--muted-foreground)";
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    expect(await fill(".recharts-xAxis-tick-labels text")).toBe(muted);
    expect(await fill(".recharts-yAxis-tick-labels text")).toBe(muted);
    // Exact ticks retain their natural glyph width; the chart scrolls when they need more space.
    await page.setViewportSize({ width: 320, height: 900 });
    try {
      await chart.scrollIntoViewIfNeeded();
      const lines = chart.locator(".recharts-xAxis-tick-labels tspan");
      await settled(lines);
      const boxes = await lines.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
      // tspans alternate name, detail, name, detail…; neighbouring years' lines must not overlap.
      for (const row of [0, 1]) {
        const line = boxes.filter((_, i) => i % 2 === row);
        for (let i = 1; i < line.length; i++) expect(line[i].left).toBeGreaterThanOrEqual(line[i - 1].right);
      }
    } finally {
      await page.setViewportSize({ width: 1280, height: 900 });
    }
  });

  it("stacked bars put negative values below zero, not hanging from the positive stack", async () => {
    await show("bar-chart");
    const chart = card("Cash in and out by month");
    await chart.scrollIntoViewIfNeeded();
    const layers = chart.locator(".recharts-bar");
    await settled(chart.locator(".recharts-bar-rectangle"));
    const zero = await chart.locator(".recharts-reference-line-line").first().boundingBox();
    if (!zero) throw new Error("no zero line");
    const ins = await layers
      .nth(0)
      .locator(".recharts-bar-rectangle path")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    const outs = await layers
      .nth(1)
      .locator(".recharts-bar-rectangle path")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    // Within a pixel and a half: bar edges and the zero line round to different half pixels.
    for (const bar of ins) expect(Math.abs(bar.bottom - zero.y)).toBeLessThanOrEqual(1.5);
    for (const bar of outs) expect(Math.abs(bar.top - zero.y)).toBeLessThanOrEqual(1.5);
  });

  it("sideways, a value level runs down the plot at its value on the fixed axis", async () => {
    await show("bar-chart");
    const chart = card("Spend by team against plan or last year");
    await chart.scrollIntoViewIfNeeded();
    // The dashed rule is the level; the solid one is the zero line the bars stand on.
    const line = chart.locator(".recharts-reference-line-line[stroke-dasharray]");
    await settled(line);
    const cap = await line.boundingBox();
    const bars = await chart
      .locator(".recharts-bar-rectangle path")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    if (!cap || bars.length === 0) throw new Error("not laid out");
    // The value axis starts where every bar does and runs 0 to 40%; the 30% cap sits three quarters along it.
    const start = Math.min(...bars.map((bar) => bar.left));
    const grid = await chart.locator(".recharts-cartesian-grid").boundingBox();
    if (!grid) throw new Error("not laid out");
    expect(cap.height).toBeGreaterThan(cap.width);
    expect(await line.getAttribute("stroke-dasharray")).toBeTruthy();
    expect(Math.abs(cap.x - (start + 0.75 * (grid.x + grid.width - start)))).toBeLessThanOrEqual(1.5);
    expect(await chart.locator("text.recharts-text.fill-muted-foreground.text-xs").allTextContents()).toEqual([
      "cap 30%",
    ]);
  });

  it("a value formatter is called with the value alone, so its own second parameter keeps its default", async () => {
    await show("line-chart");
    const chart = card("Sales growth against the category");
    await chart.scrollIntoViewIfNeeded();
    const ticks = chart.locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
    await settled(ticks);
    // pct(value, fractionDigits = 1): handed Recharts' tick index as its second argument it would print 0, 1, 2… decimals.
    for (const tick of await ticks.allTextContents()) expect(tick).toMatch(/^−?\d+\.\d%$/);
  });

  it("draws every explicit x tick inside the chart, the ones at both ends of the domain included", async () => {
    await show("limits-and-events");
    const chart = card("Memory in use, GiB");
    const all = ["15:00", "15:10", "15:20", "15:30", "15:40", "15:50", "16:00", "16:10"];
    const ticks = chart.locator(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value");
    // At 1920 the dash Dell page lost its first label; check there and at a phone's width.
    for (const width of [1920, 390]) {
      await page.setViewportSize({ width, height: 900 });
      try {
        await chart.scrollIntoViewIfNeeded();
        await settled(ticks);
        expect(await ticks.allTextContents(), `at ${width}px`).toEqual(all);
        // The last label sits on the domain's right end; it must end inside the chart, not be cut at its edge.
        const last = await ticks.last().boundingBox();
        const surface = await chart.locator("svg.recharts-surface").boundingBox();
        if (!last || !surface) throw new Error("not laid out");
        expect(last.x + last.width, `at ${width}px`).toBeLessThanOrEqual(surface.x + surface.width);
      } finally {
        await page.setViewportSize({ width: 1280, height: 900 });
      }
    }
  });

  it("sideways, the value axis keeps only ticks whose labels fit apart, the last centred on the plot's end", async () => {
    await show("bar-chart");
    const chart = card("Foreign buying by sector");
    const ticks = chart.locator(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value");
    // At 390 the crore labels ran into each other; at every width the last ran 7px past the chart.
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      try {
        await chart.scrollIntoViewIfNeeded();
        await settled(ticks);
        const boxes = await ticks.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as Box));
        expect(boxes.length, `at ${width}px`).toBeGreaterThanOrEqual(2);
        for (const [i, box] of boxes.slice(1).entries()) {
          expect(box.x, `tick ${i + 1} at ${width}px`).toBeGreaterThanOrEqual(boxes[i]!.x + boxes[i]!.width);
        }
        const last = boxes.at(-1)!;
        const surface = await chart.locator("svg.recharts-surface").boundingBox();
        if (!surface) throw new Error("not laid out");
        expect(last.x + last.width, `at ${width}px`).toBeLessThanOrEqual(surface.x + surface.width);
        // Still on its gridline, the domain's end: kept inside by room past the plot, not by sliding off its value.
        const end = await chart
          .locator(".recharts-cartesian-grid-vertical line")
          .evaluateAll((lines) => Math.max(...lines.map((line) => line.getBoundingClientRect().x)));
        expect(Math.abs(last.x + last.width / 2 - end), `at ${width}px`).toBeLessThanOrEqual(1);
      } finally {
        await page.setViewportSize({ width: 1280, height: 900 });
      }
    }
  });

  it("names each mark after its series, and no mark on the page carries a name of undefined", async () => {
    await show("bar-chart");
    const chart = card("Profit by financial year");
    await chart.scrollIntoViewIfNeeded();
    const bars = chart.locator(".recharts-bar-rectangle path");
    await settled(bars);
    expect(await bars.count()).toBeGreaterThan(0);
    expect(await chart.locator('.recharts-bar-rectangle path[name="Net profit"]').count()).toBe(await bars.count());
    expect(await page.locator('.recharts-surface [name="undefined"]').count()).toBe(0);
  });

  it("a waterfall's tooltip gives the step's signed change and the running total after it", async () => {
    await show("waterfall-chart");
    const chart = card("Profit for the year, month by month");
    await chart.scrollIntoViewIfNeeded();
    const bars = chart.locator(".recharts-bar-rectangle path");
    await expect.poll(() => bars.count()).toBe(13);
    await settled(bars);
    await onePlot(chart);
    const { x, y } = await center(bars.nth(2));
    expect(await tooltipAt(chart, x, y, "Jun")).toEqual(["Jun", "Loss", "−₹12,000", "Running total", "₹68,000"]);
  });

  it("a waterfall's dashed line carries each level to the edge of the next bar", async () => {
    await show("waterfall-chart");
    const chart = card("Profit for the year, month by month");
    await chart.scrollIntoViewIfNeeded();
    const bars = chart.locator(".recharts-bar-rectangle path");
    await settled(bars);
    const lines = chart.locator(".recharts-reference-line-line");
    await expect.poll(() => lines.count()).toBe(12);
    // April rises from zero, so its line runs along April's top, where May starts.
    const geometry = await chart.evaluate((el) => {
      const [line, april, may] = [
        el.querySelector(".recharts-reference-line-line"),
        ...el.querySelectorAll(".recharts-bar-rectangle path"),
      ].map((node) =>
        Object.fromEntries(
          ["x", "y", "width", "height", "x1", "x2", "y1", "y2"].map((name) => [name, Number(node?.getAttribute(name))]),
        ),
      );
      if (!line || !april || !may) throw new Error("not drawn");
      return {
        line: { y: line.y1!, y2: line.y2!, from: line.x1!, to: line.x2! },
        april: { top: april.y!, right: april.x! + april.width! },
        may: { bottom: may.y! + may.height!, left: may.x! },
      };
    });
    expect(geometry.line.y2).toBe(geometry.line.y);
    expect(geometry.line.y).toBeCloseTo(geometry.april.top, 1);
    expect(geometry.line.y).toBeCloseTo(geometry.may.bottom, 1);
    // It spans the gap between the two bars.
    expect(geometry.line.from).toBeLessThan(geometry.april.right);
    expect(geometry.line.to).toBeGreaterThan(geometry.may.left);
  });

  it("puts a tooltip clear of the marks beside the hovered category, inside the card", async () => {
    await show("bar-chart");
    // Columns: hovering Q2's revenue, the tooltip had covered Q3's tallest bar. Bar i is quarter i % 4.
    const quarters = await hoverBar(card("Revenue by channel and quarter"), 1, "Q2");
    const others = quarters.bars.filter((_, i) => i % 4 !== 1);
    expect(others.filter((bar) => overlaps(bar, quarters.tooltip))).toEqual([]);
    expect(quarters.tooltip.x).toBeGreaterThanOrEqual(quarters.card.x);
    expect(quarters.tooltip.x + quarters.tooltip.width).toBeLessThanOrEqual(quarters.card.x + quarters.card.width);
    // Sideways bars: the tooltip goes right of the bars beside it. Bar i is team i % 6.
    const teams = await hoverBar(card("Spend by team against plan or last year"), 2, "Finance, Legal & Compliance");
    expect(teams.bars.filter((bar) => overlaps(bar, teams.tooltip))).toEqual([]);
    // A line chart's tooltip leaves the hovered points in view: at 1440 wide there is no room above July's.
    await page.setViewportSize({ width: 1440, height: 900 });
    const growth = card("Sales growth against the category");
    await show("line-chart");
    await growth.scrollIntoViewIfNeeded();
    const tick = growth.locator(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value").nth(2);
    await settled(tick);
    const grid = (await growth.locator(".recharts-cartesian-grid").boundingBox())!;
    await tooltipAt(growth, (await center(tick)).x, grid.y + grid.height / 2, "Jul");
    await settled(growth.locator(".recharts-tooltip-wrapper"));
    const tooltip = (await growth.locator(".recharts-tooltip-wrapper").boundingBox())!;
    const dots = await growth
      .locator(".recharts-active-dot")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as Box));
    expect(dots.length).toBe(2);
    expect(dots.filter((dot) => overlaps(dot, tooltip))).toEqual([]);
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  it("shows the band behind a hovered category at 40%, so a pale bar keeps 3:1 against it", async () => {
    await show("bar-chart");
    const chart = card("Orders by hour");
    await chart.scrollIntoViewIfNeeded();
    const bar = chart.locator(".recharts-bar-rectangle").nth(3);
    const { x, y } = await center(bar);
    await page.mouse.move(x, y);
    const cursor = chart.locator(".recharts-tooltip-cursor");
    await expect.poll(() => cursor.count()).toBe(1);
    expect(await cursor.evaluate((el) => getComputedStyle(el).fillOpacity)).toBe("0.4");
  });

  it("wraps a five-series legend on a phone instead of running it past the card", async () => {
    await show("bar-chart");
    await page.setViewportSize({ width: 390, height: 900 });
    const chart = card("Revenue by channel and quarter");
    await chart.scrollIntoViewIfNeeded();
    const items = chart.locator(".recharts-legend-wrapper > div > div");
    await expect.poll(() => items.count()).toBe(5);
    const frame = (await chart.boundingBox())!;
    const boxes = await items.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    expect(boxes.filter((box) => box.left < frame.x || box.right > frame.x + frame.width)).toEqual([]);
    await page.setViewportSize({ width: 1280, height: 900 });
  });
  it("draws each average as a line over its bars, keyed by a stroke, with the band behind the hovered month", async () => {
    await show("bar-chart");
    const chart = card("Orders by month, with the trend");
    await chart.scrollIntoViewIfNeeded();
    const bars = chart.locator(".recharts-bar-rectangle");
    await settled(bars);
    await onePlot(chart);
    const { x, y } = await center(bars.nth(6));
    expect(await tooltipAt(chart, x, y, "Jul")).toEqual([
      "Jul",
      "Online",
      "690",
      "In store",
      "330",
      "Online, 3-month average",
      "590",
      "In store, 3-month average",
      "310",
    ]);
    // A bar chart's band, not the hairline Recharts draws for a ComposedChart.
    expect(await chart.locator(".recharts-tooltip-cursor").getAttribute("class")).toContain("recharts-rectangle");
    expect(await chart.locator('.recharts-legend-wrapper [data-slot="line-swatch"]').count()).toBe(2);
    // Drawn after the bars, so the lines sit over them.
    expect(
      await chart.evaluate((el) => {
        const lastBars = [...el.querySelectorAll(".recharts-bar")].at(-1)!;
        const firstLine = el.querySelector(".recharts-line")!;
        return Boolean(lastBars.compareDocumentPosition(firstLine) & Node.DOCUMENT_POSITION_FOLLOWING);
      }),
    ).toBe(true);
  });

  it("draws stacked bars with a right-axis line, names negative bars in the legend, and aligns synced plot edges", async () => {
    await show("bar-chart");
    const top = card("Nifty 50 climbed as foreign index futures shorts unwound");
    const bottom = card("Foreign cash equity flows turned positive across November");
    await top.scrollIntoViewIfNeeded();
    await settled(top.locator(".recharts-bar-rectangle"));
    await settled(top.locator("path.recharts-line-curve"));
    await settled(bottom.locator(".recharts-bar-rectangle"));

    // Two value axes: left contracts from 0, right Nifty 50 fitted closely around its range (not forced to zero).
    const yTickGroups = top.locator(".recharts-yAxis-tick-labels");
    expect(await yTickGroups.count()).toBe(2);
    const leftTicks = await yTickGroups.nth(0).locator(".recharts-cartesian-axis-tick-value").allTextContents();
    const rightTicks = await yTickGroups.nth(1).locator(".recharts-cartesian-axis-tick-value").allTextContents();
    expect(leftTicks[0]).toBe("0");
    expect(Number(rightTicks[0]?.replaceAll(",", ""))).toBeGreaterThan(20_000);

    // curve="linear" draws straight line segments (M/L), not monotone cubic curves (C).
    const linePath = await top
      .locator('.recharts-line .recharts-line-curve:not([stroke="var(--card)"])')
      .getAttribute("d");
    expect(linePath).toMatch(/^M[\d.,\sL-]+$/);

    // Tooltip formats left bars as counts and the right-axis line with the right axis's formatter.
    const firstBar = top.locator(".recharts-bar").first().locator(".recharts-bar-rectangle").first();
    const { x, y } = await center(firstBar);
    expect(await tooltipAt(top, x, y, "15 Oct 2026")).toEqual([
      "15 Oct 2026",
      "Index futures long (left)",
      "42,000",
      "Index futures short (left)",
      "2,74,000",
      "Nifty 50 close (right)",
      "23,180",
    ]);

    // Shaded rally period, point callouts and top legend render cleanly.
    expect(await top.locator('[data-slot="chart-periods"] rect').count()).toBe(1);
    expect(await top.locator('[data-slot="chart-annotations"] text').allTextContents()).toEqual([
      "3.2L total",
      "down to 1.3L",
      "Nifty 25,932",
    ]);
    expect(await top.locator('[data-slot="chart-legend-top"] li').allTextContents()).toEqual([
      "Index futures long (left)",
      "Index futures short (left)",
      "Nifty 50 close (right)",
    ]);

    // Switching to 100% share normalizes the left axis to 0%–100% while keeping the right axis unchanged.
    await top.getByRole("button", { name: "100% share" }).click();
    await expect
      .poll(() => yTickGroups.nth(0).locator(".recharts-cartesian-axis-tick-value").allTextContents())
      .toEqual(["0%", "25%", "50%", "75%", "100%"]);
    await top.getByRole("button", { name: "Contracts" }).click();
    await expect
      .poll(() => yTickGroups.nth(0).locator(".recharts-cartesian-axis-tick-value").first().textContent())
      .toBe("0");

    // The signed flow chart below shows both buying and selling chips in its top legend and labels a negative day as selling.
    await bottom.scrollIntoViewIfNeeded();
    const bottomLegend = await bottom.locator('[data-slot="chart-legend-top"] li').allTextContents();
    expect(bottomLegend).toEqual(["Net cash buying", "Net cash selling"]);
    const firstNegBar = bottom.locator(".recharts-bar-rectangle").first();
    const negCenter = await center(firstNegBar);
    const bottomPlot = (await bottom.locator(".recharts-cartesian-grid").boundingBox())!;
    expect(await tooltipAt(bottom, negCenter.x, bottomPlot.y + bottomPlot.height / 2, "15 Oct 2026")).toEqual([
      "15 Oct 2026",
      "Net cash selling",
      "−₹680 Cr",
    ]);

    // Both charts share syncId, so their plots align on both left and right edges despite only the top having a right axis.
    const topGrid = (await top.locator(".recharts-cartesian-grid").boundingBox())!;
    const bottomGrid = (await bottom.locator(".recharts-cartesian-grid").boundingBox())!;
    expect(Math.abs(topGrid.x - bottomGrid.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(topGrid.x + topGrid.width - (bottomGrid.x + bottomGrid.width))).toBeLessThanOrEqual(2);
  });

  it("sideways rows sit at a table's pitch, each figure right of its bar, read against the benchmark's rule", async () => {
    await show("bar-chart");
    const chart = card("Nifty 50 trailed S&P 500 by 3.5 points a year");
    await chart.scrollIntoViewIfNeeded();
    const bars = chart.locator(".recharts-bar-rectangle path");
    await settled(bars);
    const boxes = await bars.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as Box));
    expect(boxes).toHaveLength(9);
    // Nine figures take nine 28px rows: at 70px a row they filled a laptop's screen.
    for (const [i, box] of boxes.slice(1).entries()) expect(Math.round(box.y - boxes[i]!.y)).toBe(28);
    const figures = chart.locator('[data-slot="bar-end-value"] text');
    expect(await figures.allTextContents()).toEqual([
      "18.24%",
      "13.32%",
      "12.64%",
      "12.29%",
      "11.08%",
      "10.37%",
      "9.28%",
      "8.76%",
      "7.93%",
    ]);
    const written = await figures.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as Box));
    for (const [i, text] of written.entries()) {
      const bar = boxes[i]!;
      expect(text.x, `figure ${i}`).toBeGreaterThanOrEqual(bar.x + bar.width);
      expect(Math.abs(text.y + text.height / 2 - (bar.y + bar.height / 2)), `figure ${i}`).toBeLessThanOrEqual(3);
    }
    // The figures stand in for the value axis, its gridlines and, with one series, the legend.
    expect(await chart.locator(".recharts-cartesian-grid").count()).toBe(0);
    expect(await chart.locator(".recharts-legend-wrapper").count()).toBe(0);
    // The benchmark is the fourth row: its bar alone is grey, and the rule named after it stands at that bar's end.
    expect(await bars.evaluateAll((els) => els.map((el) => el.getAttribute("stroke")))).toEqual(
      boxes.map((_, i) => (i === 3 ? "var(--muted-foreground)" : "var(--chart-1)")),
    );
    const rule = await chart.locator(".recharts-reference-line-line").last().boundingBox();
    if (!rule) throw new Error("no benchmark rule");
    expect(Math.abs(rule.x + rule.width / 2 - (boxes[3]!.x + boxes[3]!.width))).toBeLessThanOrEqual(1.5);
    // The name is written twice: beside its own row, and over the rule.
    const named = await chart
      .locator("svg.recharts-surface text")
      .evaluateAll((texts) => texts.filter((text) => text.textContent?.trim() === "S&P 500").length);
    expect(named).toBe(2);
  });

  it("writes a sideways bar below zero's figure just past the zero line, in the axis' short form", async () => {
    await show("bar-chart");
    const chart = card("Foreign buying by sector");
    await chart.scrollIntoViewIfNeeded();
    const bars = chart.locator(".recharts-bar-rectangle path");
    await settled(bars);
    const boxes = await bars.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as Box));
    const figures = chart.locator('[data-slot="bar-end-value"] text');
    // The tooltip keeps the full rupee figure; a bar's end takes the crore form the axis is written in.
    expect(await figures.allTextContents()).toEqual([
      "₹23,000 Cr",
      "₹6,100 Cr",
      "₹1,800 Cr",
      "−₹1,200 Cr",
      "−₹4,800 Cr",
    ]);
    const written = await figures.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as Box));
    // Buying and selling share the zero line: a sale's bar ends there, and its figure starts just right of it.
    const zero = boxes[0]!.x;
    for (const i of [3, 4]) {
      expect(Math.abs(boxes[i]!.x + boxes[i]!.width - zero), `bar ${i}`).toBeLessThanOrEqual(1.5);
      expect(written[i]!.x, `figure ${i}`).toBeGreaterThanOrEqual(zero);
      expect(written[i]!.x - zero, `figure ${i}`).toBeLessThanOrEqual(12);
    }
  });

  it("keeps sideways rows compact under a detail line: a row as tall as its text, each figure at its bar's end", async () => {
    await show("bar-chart");
    const chart = card("Spend by team against plan or last year");
    await chart.scrollIntoViewIfNeeded();
    const names = chart.locator(".recharts-yAxis-tick-labels text.recharts-cartesian-axis-tick-value");
    await settled(names);
    const tops = await names.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
    expect(tops).toHaveLength(6);
    // Two bars a row take 48px, and a one-line detail under the name fits inside that: a detail took 72px a row.
    // The legend and the value axis under the plot are sized by estimate, which may leave a row a pixel or two more.
    for (const [i, top] of tops.slice(1).entries()) {
      expect(top - tops[i]!, `row ${i + 1}`).toBeGreaterThanOrEqual(47.5);
      expect(top - tops[i]!, `row ${i + 1}`).toBeLessThanOrEqual(50);
    }
    // The detail says what no bar shows, the gap; each bar's own share stands at its end.
    const details = chart.locator('.recharts-yAxis-tick-labels text[aria-label$="points"]');
    expect(await details.count()).toBe(6);
    const figures = chart.locator('[data-slot="bar-end-value"] text');
    expect(await figures.count()).toBe(12);
    const bars = await chart
      .locator(".recharts-bar-rectangle path")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as Box));
    const written = await figures.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as Box));
    for (const [i, text] of written.entries())
      expect(text.x, `figure ${i}`).toBeGreaterThanOrEqual(bars[i]!.x + bars[i]!.width);
  });
});
