// The TimeSeriesChart example in Chromium: Lightweight Charts lays its panes out and moves its crosshair on real
// pointer events, which happy-dom has neither of.
import type { Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { openCatalogue, type Catalogue } from "./catalogue";

let catalogue: Catalogue;
let page: Page;

beforeAll(async () => {
  catalogue = await openCatalogue("data/time-series-chart");
  page = catalogue.page;
  // The examples load before their charts draw; with other suites' browsers running, a chart can take seconds.
  for (const drawn of await page
    .locator('[data-slot="time-series-chart"]:not(:has([data-slot="chart-placeholder"]))')
    .all()) {
    await drawn.locator("table tr").first().waitFor({ state: "attached", timeout: 30_000 });
  }
}, 60_000);

afterAll(async () => {
  await catalogue?.close();
});

/** The page's chart cards, in the order of its examples: panes, price, candles, live, stale and loading, waves, edge, trade, equity, sessions, then strategies. */
const card = (index: number) =>
  page
    .locator("main [data-slot=card]")
    .filter({ has: page.locator('[data-slot="time-series-chart"]') })
    .nth(index);
const plot = (index: number) => card(index).locator('[data-slot="time-series-chart"]');
const chart = () => plot(0);
const legends = () => chart().locator('[data-slot="time-series-chart-legend"]');
/** Each pane's legend as [label, value] pairs, top pane first. */
const legendValues = (index = 0) =>
  plot(index)
    .locator('[data-slot="time-series-chart-legend"]')
    .evaluateAll((lists) =>
      lists.map((list) => [...list.querySelectorAll("li")].map((item) => item.innerText.split("\n"))),
    );
/** Everything the chart drew, as pixels. */
const pixels = (index: number) =>
  plot(index)
    .locator("canvas")
    .evaluateAll((canvases) => canvases.map((canvas) => (canvas as HTMLCanvasElement).toDataURL()).join());
const pressed = (index: number) => card(index).locator('[aria-pressed="true"]').allInnerTexts();

/** A label the chart wrote on an axis, in the axis canvas's pixels, centred on `x` and `y`. */
interface AxisLabel {
  axis: "price" | "time";
  pane: number;
  text: string;
  x: number;
  y: number;
  width: number;
  canvasWidth: number;
}

/** Resizes the viewport and waits until Lightweight Charts has laid out `plot(index)` at the new container width. */
async function resizeAndWait(index: number, viewport: { width: number; height: number }): Promise<void> {
  const before = await plot(index).evaluate((root) => root.querySelector("table")?.clientWidth ?? 0);
  await page.setViewportSize(viewport);
  await expect
    .poll(
      () =>
        plot(index).evaluate((root, previousWidth) => {
          const table = root.querySelector("table");
          const containerWidth = table?.parentElement?.clientWidth ?? root.clientWidth;
          return table != null && table.clientWidth === containerWidth && table.clientWidth !== previousWidth;
        }, before),
      { timeout: 10_000 },
    )
    .toBe(true);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  // Allow Lightweight Charts' asynchronous post-resize paint frame to flush on busy CI runners.
  await page.waitForTimeout(100);
}

/** Every label a chart writes on its axes when it next draws in full, as it does after a resize. */
async function axisLabels(index = 0): Promise<AxisLabel[]> {
  await page.mouse.move(0, 0);
  const viewport = page.viewportSize() ?? { width: 1280, height: 900 };
  await resizeAndWait(index, { ...viewport, width: viewport.width + 2 });
  await plot(index).evaluate(() => {
    // Each label in its canvas's bitmap pixels, as the canvas's transform places it when written.
    const drawn: {
      canvas: HTMLCanvasElement;
      canvasWidth: number;
      text: string;
      x: number;
      y: number;
      width: number;
    }[] = [];
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (this: CanvasRenderingContext2D, text, x, y, ...rest) {
      const { a, d, e, f } = this.getTransform();
      drawn.push({
        canvas: this.canvas,
        canvasWidth: this.canvas.width,
        text,
        x: a * x + e,
        y: d * y + f,
        width: a * this.measureText(text).width,
      });
      fillText.call(this, text, x, y, ...rest);
    };
    Object.assign(window, { drawn, fillText });
  });
  await resizeAndWait(index, viewport);
  return plot(index).evaluate((root) => {
    const { drawn, fillText } = window as unknown as {
      drawn: {
        canvas: HTMLCanvasElement;
        canvasWidth: number;
        text: string;
        x: number;
        y: number;
        width: number;
      }[];
      fillText: CanvasRenderingContext2D["fillText"];
    };
    CanvasRenderingContext2D.prototype.fillText = fillText;
    const rows = [...root.querySelectorAll("table tr")];
    const timeRow = rows.at(-1);
    const panes = rows.filter((row) => row !== timeRow && row.clientHeight > 1);
    // Keep only labels painted at each canvas's final bitmap width (filtering out any stray pre-resize paint).
    const labels = new Map(
      drawn
        .filter(({ canvas, canvasWidth }) => canvasWidth === canvas.width)
        .map((label) => [`${label.text}@${label.x},${label.y}`, label]),
    );
    return [...labels.values()].flatMap(({ canvas, text, x, y, width }): AxisLabel[] => {
      const row = canvas.closest("tr");
      const cell = canvas.closest("td");
      if (!text || !row || !cell) return [];
      const ratio = canvas.width / canvas.clientWidth;
      const label = { text, x: x / ratio, y: y / ratio, width: width / ratio, canvasWidth: canvas.clientWidth };
      // The time axis is the bottom row's widest cell; a price axis, the last cell of a pane's row.
      const cells = [...row.children];
      const widest = cells.reduce((wide, next) => (next.clientWidth > wide.clientWidth ? next : wide));
      if (row === timeRow && cell === widest) return [{ axis: "time", pane: -1, ...label }];
      if (panes.includes(row) && cell === cells.at(-1)) return [{ axis: "price", pane: panes.indexOf(row), ...label }];
      return [];
    });
  });
}

/** A note's text as a chart wrote it on its first pane, in CSS pixels from the pane's top left. */
interface NoteText {
  text: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * What a chart draws on its first pane at its final width, after a resize: the notes' texts, the lines it strokes 2px
 * or wider (its series; gridlines and levels are 1px) as lists of points, the pane's width and its legend's bottom.
 */
async function paneDrawing(index: number, texts: string[]) {
  await page.mouse.move(0, 0);
  const viewport = page.viewportSize() ?? { width: 1280, height: 900 };
  await resizeAndWait(index, { ...viewport, width: viewport.width + 2 });
  await plot(index).evaluate(() => {
    type Point = [number, number];
    const drawn: { canvas: HTMLCanvasElement; canvasWidth: number; text: string; box: number[] }[] = [];
    const strokes: { canvas: HTMLCanvasElement; canvasWidth: number; points: Point[] }[] = [];
    let path: Point[][] = [];
    const proto = CanvasRenderingContext2D.prototype;
    const original = {
      clearRect: proto.clearRect,
      fillRect: proto.fillRect,
      fillText: proto.fillText,
      beginPath: proto.beginPath,
      moveTo: proto.moveTo,
      lineTo: proto.lineTo,
      stroke: proto.stroke,
    };
    const clearCanvas = (canvas: HTMLCanvasElement) => {
      for (let i = drawn.length - 1; i >= 0; i--) if (drawn[i]!.canvas === canvas) drawn.splice(i, 1);
      for (let i = strokes.length - 1; i >= 0; i--) if (strokes[i]!.canvas === canvas) strokes.splice(i, 1);
    };
    proto.clearRect = function (this: CanvasRenderingContext2D, x, y, w, h) {
      const { a, d } = this.getTransform();
      if (a * w >= this.canvas.width - 1 && d * h >= this.canvas.height - 1) clearCanvas(this.canvas);
      original.clearRect.call(this, x, y, w, h);
    };
    proto.fillRect = function (this: CanvasRenderingContext2D, x, y, w, h) {
      const { a, d } = this.getTransform();
      // Lightweight Charts clears its main pane canvas with a full-size fillRect rather than clearRect.
      if (a * w >= this.canvas.width - 1 && d * h >= this.canvas.height - 1) clearCanvas(this.canvas);
      original.fillRect.call(this, x, y, w, h);
    };
    proto.fillText = function (this: CanvasRenderingContext2D, text, x, y, ...rest) {
      const { a, d, e, f } = this.getTransform();
      const size = this.measureText(text);
      const top = y - size.actualBoundingBoxAscent;
      const bottom = y + size.actualBoundingBoxDescent;
      drawn.push({
        canvas: this.canvas,
        canvasWidth: this.canvas.width,
        text,
        box: [a * x + e, a * (x + size.width) + e, d * top + f, d * bottom + f],
      });
      original.fillText.call(this, text, x, y, ...rest);
    };
    proto.beginPath = function (this: CanvasRenderingContext2D) {
      path = [];
      original.beginPath.call(this);
    };
    proto.moveTo = function (this: CanvasRenderingContext2D, x, y) {
      const { a, d, e, f } = this.getTransform();
      path.push([[a * x + e, d * y + f]]);
      original.moveTo.call(this, x, y);
    };
    proto.lineTo = function (this: CanvasRenderingContext2D, x, y) {
      const { a, d, e, f } = this.getTransform();
      path.at(-1)?.push([a * x + e, d * y + f]);
      original.lineTo.call(this, x, y);
    };
    proto.stroke = function (this: CanvasRenderingContext2D, shape?: Path2D) {
      const ratio = this.canvas.width / this.canvas.clientWidth;
      if (this.lineWidth * this.getTransform().a >= 2 * ratio) {
        strokes.push(...path.map((points) => ({ canvas: this.canvas, canvasWidth: this.canvas.width, points })));
      }
      Reflect.apply(original.stroke, this, shape ? [shape] : []);
    };
    Object.assign(window, { drawn, strokes, original });
  });
  await resizeAndWait(index, viewport);
  return plot(index).evaluate((root, names) => {
    type Point = [number, number];
    const { drawn, strokes, original } = window as unknown as {
      drawn: { canvas: HTMLCanvasElement; canvasWidth: number; text: string; box: number[] }[];
      strokes: { canvas: HTMLCanvasElement; canvasWidth: number; points: Point[] }[];
      original: Record<string, unknown>;
    };
    Object.assign(CanvasRenderingContext2D.prototype, original);
    // The first pane's plot is the widest cell of the layout's first row.
    const cells = [...(root.querySelector("table tr")?.children ?? [])];
    const cell = cells.reduce((wide, next) => (next.clientWidth > wide.clientWidth ? next : wide));
    const inPane = ({ canvas, canvasWidth }: { canvas: HTMLCanvasElement; canvasWidth: number }) =>
      canvas.closest("td") === cell && canvasWidth === canvas.width;
    // Bitmap pixels to CSS pixels.
    const css = (value: number) => (value / (cell.querySelector("canvas")?.width ?? 1)) * cell.clientWidth;
    const written = new Map(
      drawn
        .filter((item) => inPane(item) && names.includes(item.text))
        .map(({ text, box: [left = 0, right = 0, top = 0, bottom = 0] }) => {
          const at = { text, left: css(left), right: css(right), top: css(top), bottom: css(bottom) };
          return [`${text}@${left},${top}`, at];
        }),
    );
    const legend = root.querySelector<HTMLElement>('[data-slot="time-series-chart-legend"]');
    const cellRect = cell.getBoundingClientRect();
    const legendRect = legend?.getBoundingClientRect();
    return {
      texts: [...written.values()],
      lines: strokes.filter(inPane).map(({ points }) => points.map(([x, y]): Point => [css(x), css(y)])),
      width: cell.clientWidth,
      legendBottom: legendRect ? Math.max(0, legendRect.bottom - cellRect.top) : 0,
    };
  }, texts);
}

/** Whether a line from `a` to `b` passes through a note's text, walked a pixel at a time. */
function crosses(text: NoteText, [ax, ay]: [number, number], [bx, by]: [number, number]): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
  return Array.from({ length: steps + 1 }, (_, step) => step / steps).some((t) => {
    const x = ax + (bx - ax) * t;
    const y = ay + (by - ay) * t;
    // The line is 2px wide: a pixel either side of its path.
    return x > text.left && x < text.right && y > text.top - 1 && y < text.bottom + 1;
  });
}

/**
 * How many 1px-wide rules a chart fills down the whole of pane `pane` (first by default) in its last full draw, after
 * a resize; a draw clears the pane first, which forgets the rules of the draw before.
 */
async function paneRules(index: number, pane = 0): Promise<number> {
  await plot(index).scrollIntoViewIfNeeded();
  const viewport = page.viewportSize() ?? { width: 1280, height: 900 };
  await resizeAndWait(index, { ...viewport, width: viewport.width + 2 });
  await plot(index).evaluate(() => {
    const rules = new Map<HTMLCanvasElement, { canvasWidth: number; x: number }[]>();
    const proto = CanvasRenderingContext2D.prototype;
    const original = { fillRect: proto.fillRect, clearRect: proto.clearRect };
    proto.fillRect = function (this: CanvasRenderingContext2D, x, y, w, h) {
      const { a, d, e } = this.getTransform();
      const ratio = this.canvas.width / this.canvas.clientWidth;
      if (Math.abs(a * w - ratio) < 0.5 && d * h >= this.canvas.height - 1) {
        rules.set(this.canvas, [
          ...(rules.get(this.canvas) ?? []),
          { canvasWidth: this.canvas.width, x: Math.round(a * x + e) },
        ]);
      }
      original.fillRect.call(this, x, y, w, h);
    };
    proto.clearRect = function (this: CanvasRenderingContext2D, x, y, w, h) {
      const { a, d } = this.getTransform();
      if (a * w >= this.canvas.width - 1 && d * h >= this.canvas.height - 1) rules.set(this.canvas, []);
      original.clearRect.call(this, x, y, w, h);
    };
    Object.assign(window, { rules, original });
  });
  await resizeAndWait(index, viewport);
  return plot(index).evaluate((root, paneIndex) => {
    const { rules, original } = window as unknown as {
      rules: Map<HTMLCanvasElement, { canvasWidth: number; x: number }[]>;
      original: Record<string, unknown>;
    };
    Object.assign(CanvasRenderingContext2D.prototype, original);
    const rows = [...root.querySelectorAll("table tr")];
    const timeRow = rows.at(-1);
    const paneRows = rows.filter((row) => row !== timeRow && row.clientHeight > 1);
    const cells = [...(paneRows[paneIndex]?.children ?? [])];
    const cell = cells.reduce((wide, next) => (next.clientWidth > wide.clientWidth ? next : wide));
    const canvas = cell.querySelector("canvas");
    return new Set(
      canvas
        ? (rules.get(canvas) ?? []).filter(({ canvasWidth }) => canvasWidth === canvas.width).map(({ x }) => x)
        : [],
    ).size;
  }, pane);
}

/** The plot's box on screen, after scrolling it into view. */
async function box(index: number) {
  await plot(index).scrollIntoViewIfNeeded();
  const bounds = await plot(index).boundingBox();
  if (!bounds) throw new Error("not laid out");
  return bounds;
}

/** The first series' value under a point `x` pixels into the plot: what the reader sees there. */
async function valueAt(index: number, x: number): Promise<string | undefined> {
  const { x: left, y: top } = await box(index);
  // Off and back on, so the crosshair reads the plot as it is now.
  await page.mouse.move(left + x, top - 30);
  await page.mouse.move(left + x, top + 60);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return (await legendValues(index))[0]?.[0]?.[1];
}

const rangeChanges = (index: number) =>
  plot(index).locator('[data-slot="time-series-chart-range-change"]').allInnerTexts();

describe("TimeSeriesChart", { timeout: 60_000 }, () => {
  it("draws each pane at the height the page gives it, over one time axis, with pane 0's legend above the plot and lower panes' at their top", async () => {
    // The library lays out a table: a row per pane, a 1px divider between them, and the time axis last.
    await expect
      .poll(() =>
        chart()
          .locator("table tr")
          .evaluateAll((rows) => rows.map((row) => row.clientHeight)),
      )
      .toEqual([180, 1, 120, 1, 120, 28]);
    // Pane 0's legend sits cleanly above the chart canvas (never over its lines); lower panes sit at their top.
    const topLegend = await legends().first().boundingBox();
    const canvasTop = (await chart().locator("table").boundingBox())!.y;
    expect(topLegend!.y + topLegend!.height).toBeLessThanOrEqual(canvasTop);
    expect(
      await legends().evaluateAll((lists) => lists.slice(1).map((list) => (list as HTMLElement).offsetTop)),
    ).toEqual([185, 306]);
  });

  it("gives every line's latest value, the hovered date's in every pane, and the latest again off the chart", async () => {
    await expect.poll(async () => (await legendValues())[2]?.[1]?.[1]).toBe("62%");
    const latest = await legendValues();
    expect(latest).toEqual([
      [["Nifty 50 close", "25,820"]],
      [
        ["Foreign net contracts", "−59,476"],
        ["Retail net contracts", "+46,955"],
      ],
      [
        ["Foreign share long", "30%"],
        ["Retail share long", "62%"],
      ],
    ]);
    const { x, y, width } = await box(0);
    // In the bottom pane, a third of the way along: every pane's legend follows the one crosshair.
    await page.mouse.move(x + width / 3, y + 360);
    await expect.poll(async () => (await legendValues())[0]?.[0]?.[1]).not.toBe("25,820");
    const hovered = (await legendValues()).flat();
    for (const [index, [label, value]] of hovered.entries()) {
      expect(value, label).not.toBe(latest.flat()[index]?.[1]);
    }
    await page.mouse.move(x + width / 3, y - 40);
    await expect.poll(() => legendValues()).toEqual(latest);
  });

  it("shows the picked range up to the last point, and no range once the reader zooms by hand", async () => {
    expect(await pressed(0)).toEqual(["All"]);
    const whole = await valueAt(0, 200);
    await card(0).getByRole("button", { name: "1M" }).click();
    await expect.poll(() => pressed(0)).toEqual(["1M"]);
    // 250 sessions fill the plot on All; a month of them puts a later, higher close under the same point.
    await expect.poll(() => valueAt(0, 200)).not.toBe(whole);
    const { x, y } = await box(0);
    await page.mouse.move(x + 300, y + 60);
    await page.mouse.down();
    await page.mouse.move(x + 500, y + 60, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => pressed(0)).toEqual([]);
    await card(0).getByRole("button", { name: "All" }).click();
    await expect.poll(() => valueAt(0, 200)).toBe(whole);
  });

  it("leaves the wheel to the page until the reader clicks into the chart", async () => {
    const { x, y } = await box(0);
    const scrolled = () => page.evaluate(() => document.scrollingElement?.scrollTop ?? 0);
    const before = await valueAt(0, 500);
    const top = await scrolled();
    await page.mouse.wheel(0, 100);
    await expect.poll(scrolled).toBe(top + 100);
    await page.mouse.wheel(0, -100);
    await expect.poll(scrolled).toBe(top);
    expect(await valueAt(0, 500)).toBe(before);
    await page.mouse.move(x + 200, y + 60);
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.wheel(0, -300);
    await expect.poll(() => valueAt(0, 500)).not.toBe(before);
    expect(await scrolled()).toBe(top);
    await card(0).getByRole("button", { name: "All" }).click();
  });

  it("opens on the page's range and draws the first pane on a log axis when the reader switches Log scale on", async () => {
    await expect.poll(() => pressed(1)).toEqual(["1Y"]);
    await card(1).getByRole("button", { name: "All" }).click();
    await page.mouse.move(0, 0);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const linear = await pixels(1);
    await card(1).getByRole("switch").click();
    try {
      await expect.poll(() => pixels(1)).not.toBe(linear);
    } finally {
      await card(1).getByRole("switch").click();
      await card(1).getByRole("button", { name: "1Y" }).click();
    }
  });

  it("writes a candlestick's open, high, low and close in its legend", async () => {
    await expect
      .poll(() => legendValues(2))
      .toEqual([
        [["Price", "O ₹1,664 H ₹1,684 L ₹1,640 C ₹1,656"]],
        [["Shares traded", "11,93,942"]],
        [["Gain on 100 shares", "+₹17,621"]],
      ]);
  });

  it("keeps the reader's view when new data arrives, and gives no value where one is missing", async () => {
    const { x, y, width } = await box(3);
    // Readings 50 to 59 of 95 are missing: check the gap before zooming/panning so no page reload is needed.
    let foundGap = false;
    for (let at = 0.4; at < 0.75; at += 0.02) {
      if ((await valueAt(3, (width - 70) * at)) === "—") {
        foundGap = true;
        break;
      }
    }
    expect(foundGap).toBe(true);
    // Zoom in around the middle, then drag the latest reading out of view, so a new one cannot shift the view.
    await page.mouse.move(x + width / 2, y + 60);
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.wheel(0, -600);
    await page.mouse.down();
    await page.mouse.move(x + width / 2 + 250, y + 60, { steps: 5 });
    await page.mouse.up();
    const held = await valueAt(3, 200);
    expect(held).toMatch(/^\d/);
    await card(3).getByRole("button", { name: "Add 5 minutes" }).click();
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    expect(await valueAt(3, 200)).toBe(held);
  });

  it("greys a stale card's chart and draws a placeholder in the chart's place, at its height", async () => {
    await plot(4).scrollIntoViewIfNeeded();
    expect(await plot(4).evaluate((element) => getComputedStyle(element).filter)).toBe("grayscale(1)");
    await expect.poll(() => plot(4).locator("canvas").count()).toBeGreaterThan(0);
    expect(await plot(5).locator("canvas").count()).toBe(0);
    expect(await plot(5).evaluate((element) => element.clientHeight)).toBe(
      await plot(4).evaluate((element) => element.clientHeight),
    );
  });

  it("writes no axis tick where a value tag covers it, in every pane", async () => {
    await box(0);
    const labels = (await axisLabels()).filter(({ axis }) => axis === "price");
    const latest = await legendValues();
    // The example's levels: zero in the second pane, half long in the third.
    const levels = [[], ["0"], ["50%"]];
    // A 12px tick's text against a tag 17px tall, the library's padding round a 12px font.
    const reach = (12 + 17) / 2;
    for (const [pane, values] of latest.entries()) {
      const tags = [...values.map(([, value]) => value), ...(levels[pane] ?? [])];
      const onPane = labels.filter((label) => label.pane === pane);
      const tagged = onPane.filter(({ text }) => tags.includes(text));
      expect(tagged.length, `pane ${pane}`).toBe(tags.length);
      for (const tick of onPane.filter(({ text }) => !tags.includes(text))) {
        for (const tag of tagged)
          expect(Math.abs(tick.y - tag.y), `${tick.text} under ${tag.text}`).toBeGreaterThanOrEqual(reach);
      }
    }
  });

  it("writes the dates at the data's first and last points whole", async () => {
    // Where the example's end dates were cut: "ec" for Dec on a laptop, "12 No" for 12 Nov on a phone. A range's
    // left edge falls mid-data, where a cut date says there is more to pan to. The library pulls an edge date in to
    // a whole pixel plus a half (Math.floor(x - width / 2) + 0.5), so with a font whose letters are a fraction of a
    // pixel wide the date may sit up to half a pixel past the edge, which no reader sees.
    const SNAP = 0.5;
    try {
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        for (const range of ["All", "1M"]) {
          await box(0);
          await card(0).getByRole("button", { name: range }).click();
          const labels = (await axisLabels()).filter(({ axis }) => axis === "time").toSorted((a, b) => a.x - b.x);
          const first = labels.at(0);
          const last = labels.at(-1);
          if (!first || !last) throw new Error(`${width} ${range}: no dates`);
          if (range === "All")
            expect(first.x - first.width / 2, `${width}: ${first.text}`).toBeGreaterThanOrEqual(-SNAP);
          expect(last.x + last.width / 2, `${width} ${range}: ${last.text}`).toBeLessThanOrEqual(
            last.canvasWidth + SNAP,
          );
        }
      }
    } finally {
      await page.setViewportSize({ width: 1280, height: 900 });
      await card(0).getByRole("button", { name: "All" }).click();
    }
  });

  it("writes each note clear of the line, inside the plot and apart from the others, and lists under the chart those with no room", async () => {
    // The price example's notes, and those in its last year, which ends in August 2026.
    const events = [
      "rate rise",
      "bank failure abroad",
      "election results",
      "budget raises tax on gains",
      "market high",
      "fees cut",
      "budget",
    ];
    const inView = { All: events, "1Y": ["budget"] };
    try {
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 900 });
        for (const range of ["All", "1Y"] as const) {
          await box(1);
          await card(1).getByRole("button", { name: range }).click();
          const { texts, lines, width: plotWidth, legendBottom } = await paneDrawing(1, events);
          const listed = await card(1).locator('[data-slot="time-series-chart-notes"] li').allInnerTexts();
          const where = `${width} ${range}`;
          expect(lines.length, `${where}: the line`).toBeGreaterThan(0);
          for (const text of texts) {
            const name = `${where}: ${text.text}`;
            expect(text.left, name).toBeGreaterThanOrEqual(0);
            expect(text.right, name).toBeLessThanOrEqual(plotWidth);
            expect(text.top, `${name} under the legend`).toBeGreaterThanOrEqual(legendBottom);
            const struck = lines.some((points) =>
              points.some((point, i) => i > 0 && crosses(text, points[i - 1]!, point)),
            );
            expect(struck, `${name} struck by the line`).toBe(false);
            for (const other of texts.filter((candidate) => candidate !== text)) {
              const apart =
                other.right <= text.left ||
                text.right <= other.left ||
                other.bottom <= text.top ||
                text.bottom <= other.top;
              expect(apart, `${name} on ${other.text}`).toBe(true);
            }
          }
          // A note with no room is written out with its date, so every note in view can be read.
          const written = new Set(texts.map(({ text }) => text));
          const unwritten = inView[range].filter((event) => !written.has(event));
          expect(
            listed.map((item) => item.replace(/^.*\d{4}\s+/s, "")),
            where,
          ).toEqual(unwritten);
          if (width === 390 && range === "All")
            expect(unwritten.length, "seven notes in a phone's five years").toBeGreaterThan(0);
        }
      }
    } finally {
      await page.setViewportSize({ width: 1280, height: 900 });
      await card(1).getByRole("button", { name: "1Y" }).click();
    }
  });

  it("writes a pane's axis ticks with its tick format and its legend with its format", async () => {
    await box(1);
    const ticks = (await axisLabels(1)).filter(({ axis }) => axis === "price").map(({ text }) => text);
    const [[[, latest = ""] = []] = []] = await legendValues(1);
    expect(latest).toMatch(/^₹[\d,]+\.\d\d$/);
    // The latest value's tag keeps its paise; every tick is a whole number of rupees.
    const rest = ticks.filter((text) => text !== latest);
    expect(rest.length).toBeGreaterThan(2);
    for (const tick of rest) expect(tick).toMatch(/^₹[\d,]+$/);
  });

  it("gives a leading chart's first pane its least height on a phone, and its width's height on a wider screen", async () => {
    const paneHeight = () =>
      plot(1)
        .locator("table tr")
        .first()
        .evaluate((row) => row.clientHeight);
    await box(1);
    const wide = await plot(1).evaluate((root) => root.clientWidth);
    // Lightweight Charts shares the chart's whole height among its panes in whole pixels, so one may be a pixel off.
    const off = (await paneHeight()) - Math.round(Math.min(420, wide * 0.45));
    expect(Math.abs(off)).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 390, height: 844 });
    try {
      await box(1);
      await expect.poll(paneHeight).toBe(360);
    } finally {
      await page.setViewportSize({ width: 1280, height: 900 });
    }
  });

  it("gives a candlestick's close alone in its legend on a phone, where all four prices would wrap", async () => {
    await box(6);
    expect((await legendValues(6))[0]?.[0]).toEqual(["Price", "O ₹167 H ₹169 L ₹166 C ₹168"]);
    await page.setViewportSize({ width: 390, height: 844 });
    try {
      await box(6);
      await expect.poll(async () => (await legendValues(6))[0]?.[0]).toEqual(["Price", "C ₹168"]);
    } finally {
      await page.setViewportSize({ width: 1280, height: 900 });
    }
  });

  it("writes a line's labels above its highs and below its lows, keeps its levels in view and leaves room after the last bar", async () => {
    await box(6);
    const labels = ["(2)", "1", "2", "3", "4", "5"];
    const { texts, lines, width } = await paneDrawing(6, labels);
    const label = (name: string) => texts.find(({ text }) => text === name);
    for (const name of labels) expect(label(name), name).toBeDefined();
    // Each wave's end is a turn: a low's label sits lower on screen than the highs either side of it.
    expect(label("2")!.top).toBeGreaterThan(label("1")!.bottom);
    expect(label("2")!.top).toBeGreaterThan(label("3")!.bottom);
    expect(label("4")!.top).toBeGreaterThan(label("3")!.bottom);
    expect(label("4")!.top).toBeGreaterThan(label("5")!.bottom);
    // Eight empty bars after the last: the running wave ends short of the plot's right edge.
    const right = Math.max(...lines.flat().map(([x]) => x));
    expect(right).toBeLessThan(width - 40);
    // A target above every price is still drawn, with its tag on the price axis.
    const tags = (await axisLabels(6)).filter(({ axis }) => axis === "price").map(({ text }) => text);
    expect(tags).toContain("₹189");
  });

  it("shades a period from its start to the last point and names it at its right end, at the plot's foot under the line", async () => {
    await box(7);
    const { texts, lines, width } = await paneDrawing(7, ["last 4 weeks"]);
    const [label] = texts;
    expect(label).toBeDefined();
    expect(label!.top).toBeGreaterThan(Math.max(...lines.flat().map(([, y]) => y)));
    expect(label!.right).toBeGreaterThan(width - 20);
    // At the plot's foot, where no line, fill or gridline reaches: shaded inside the last four weeks, bare before.
    const alpha = await plot(7).evaluate((root) => {
      const cells = [...(root.querySelector("table tr")?.children ?? [])];
      const cell = cells.reduce((wide, next) => (next.clientWidth > wide.clientWidth ? next : wide));
      const canvas = cell.querySelector("canvas")!;
      const context = canvas.getContext("2d")!;
      const at = (x: number) => context.getImageData(Math.round(x * canvas.width), canvas.height - 4, 1, 1).data[3];
      return { inside: at(0.97), before: at(0.5) };
    });
    expect(alpha.inside).toBeGreaterThan(0);
    expect(alpha.before).toBe(0);
  });

  it("draws a stepped line only flat and upright, never across a change", async () => {
    await box(7);
    const { lines } = await paneDrawing(7, []);
    const segments = lines.flatMap((points) => points.slice(1).map((point, i) => [points[i]!, point] as const));
    expect(segments.length).toBeGreaterThan(0);
    for (const [[ax, ay], [bx, by]] of segments) {
      expect(Math.min(Math.abs(bx - ax), Math.abs(by - ay))).toBeLessThan(0.5);
    }
  });

  it("writes a trade's arrows at its bars and names its range box and entry window", async () => {
    await box(8);
    const names = ["in", "out", "range", "entries allowed"];
    const { texts, legendBottom } = await paneDrawing(8, names);
    const text = (name: string) => texts.find((item) => item.text === name);
    for (const name of names) expect(text(name), name).toBeDefined();
    // Bought low, sold higher: "in" under its bar sits lower on screen than "out" over its own.
    expect(text("in")!.top).toBeGreaterThan(text("out")!.bottom);
    // The box's name sits on the plot, clear of the legend's prices; the window's, at the foot under every bar.
    expect(text("range")!.top).toBeGreaterThanOrEqual(legendBottom);
    expect(text("entries allowed")!.top).toBeGreaterThan(text("in")!.bottom);
  });

  it("rules a line at each new day on intraday bars, and none on daily data", async () => {
    // Three sessions: a rule where the second day starts and one where the third does.
    expect(await paneRules(10)).toBe(2);
    expect(await paneRules(7)).toBe(0);
  });

  it("draws a vertical divider across every pane, labelled below the first pane's legend, and toggles series visibility across panes", async () => {
    await box(11);
    expect(await paneRules(11, 0)).toBe(1);
    expect(await paneRules(11, 1)).toBe(1);
    const { texts, width, legendBottom } = await paneDrawing(11, ["live paper start"]);
    const [label] = texts;
    expect(label).toBeDefined();
    expect(label!.top).toBeGreaterThanOrEqual(legendBottom);
    expect(label!.left).toBeGreaterThanOrEqual(0);
    expect(label!.right).toBeLessThanOrEqual(width);

    // Toggle Momentum off from the top legend: both panes' Momentum buttons flip to unpressed and the canvas redraws.
    const momentum = plot(11).locator('[data-slot="time-series-chart-legend"] button', { hasText: "Momentum" });
    expect(await momentum.count()).toBe(2);
    expect(await momentum.nth(0).getAttribute("aria-pressed")).toBe("true");
    expect(await momentum.nth(1).getAttribute("aria-pressed")).toBe("true");
    const before = await pixels(11);
    await momentum.first().click();
    await expect.poll(() => momentum.nth(0).getAttribute("aria-pressed")).toBe("false");
    await expect.poll(() => momentum.nth(1).getAttribute("aria-pressed")).toBe("false");
    await expect.poll(() => pixels(11)).not.toBe(before);
    await momentum.first().click();
    await expect.poll(() => momentum.nth(0).getAttribute("aria-pressed")).toBe("true");
    await expect.poll(() => pixels(11)).toBe(before);
  });

  it("shows live visible-range percentage changes in the legend and updates them on range toggle and pan", async () => {
    await box(12);
    await expect.poll(async () => (await rangeChanges(12)).length).toBe(4);
    const all = await rangeChanges(12);
    // All four Base=100 indices start at 100 and show signed percentage changes.
    for (const change of all) expect(change).toMatch(/^[+−]?\d+\.\d%$/);

    // Switching to 1M narrows the viewport to the last month where Information Technology drifted down.
    await card(12).getByRole("button", { name: "1M" }).click();
    await expect.poll(() => rangeChanges(12)).not.toEqual(all);
    const oneMonth = await rangeChanges(12);
    expect(oneMonth[1]).toMatch(/^−\d+\.\d%$/);

    // Panning by hand changes the visible bars and updates the legend changes live.
    const { x, y } = await box(12);
    await page.mouse.move(x + 250, y + 80);
    await page.mouse.down();
    await page.mouse.move(x + 480, y + 80, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => rangeChanges(12)).not.toEqual(oneMonth);

    await card(12).getByRole("button", { name: "All" }).click();
    await expect.poll(() => rangeChanges(12)).toEqual(all);
  });

  it("draws both left and right price axes with stacked bars and a diverging histogram", async () => {
    await box(13);
    const values = await legendValues(13);
    expect(values).toHaveLength(2);
    expect(values[0]).toEqual([
      ["Futures long (left)", expect.stringMatching(/\d/)],
      ["Futures short (left)", expect.stringMatching(/\d/)],
      ["Nifty 50 close (right)", expect.stringMatching(/^\d{2},\d{3}$/)],
    ]);
    expect(values[1]).toEqual([["Net liquidity flow", expect.stringMatching(/^[+−]?₹/)]]);
    // Both left and right price-axis cells have non-zero widths (left axis visible alongside right axis).
    const axisWidths = await plot(13).evaluate((root) => {
      const cells = [...(root.querySelector("table tr")?.children ?? [])];
      return { left: cells[0]?.clientWidth ?? 0, right: cells.at(-1)?.clientWidth ?? 0 };
    });
    expect(axisWidths.left).toBeGreaterThan(20);
    expect(axisWidths.right).toBeGreaterThan(20);
  });

  it("credits TradingView under a card's chart, not with a logo over its lines", async () => {
    expect(await card(0).getByRole("link", { name: "TradingView Lightweight Charts" }).isVisible()).toBe(true);
    expect(await card(0).locator("#tv-attr-logo").count()).toBe(0);
  });

  it("lists a crowded pane's series beside the plot, highest latest value first, and under it on a phone", async () => {
    const ranked = page
      .locator("main [data-slot=card]")
      .filter({ has: page.getByText("Growth of $100 in nine indices", { exact: true }) });
    await ranked.scrollIntoViewIfNeeded();
    const list = ranked.locator('[data-slot="time-series-chart-legend"][data-placement="side"]');
    const rows = () =>
      list
        .locator("li")
        .evaluateAll((items) => items.map((item) => [...item.children].map((cell) => cell.textContent?.trim() ?? "")));
    await expect.poll(async () => (await rows()).every(([, value]) => /\d/.test(value ?? ""))).toBe(true);
    const read = await rows();
    // One row a series, each name in full, with its value and its change over the visible range.
    expect(read).toHaveLength(9);
    expect(read.map(([name]) => name)).toContain("MSCI Emerging Markets");
    for (const [, , change] of read) expect(change).toMatch(/^[+−]\d/);
    // Ordered as the lines end on the plot, so a grey line is found by its place.
    const latest = read.map(([, value]) => Number(value));
    expect(latest).toEqual(latest.toSorted((a, b) => b - a));
    // The list stands in for the name strip above the plot.
    expect(await ranked.locator('[data-slot="time-series-chart-legend"]').count()).toBe(1);
    const boxes = async () => {
      const drawn = await ranked.locator('[data-slot="time-series-chart"] table').first().boundingBox();
      const listed = await list.boundingBox();
      if (!drawn || !listed) throw new Error("not laid out");
      return { drawn, listed };
    };
    const wide = await boxes();
    expect(wide.listed.x).toBeGreaterThanOrEqual(wide.drawn.x + wide.drawn.width);
    await page.setViewportSize({ width: 390, height: 844 });
    try {
      // The chart lays its panes out again at the new width, which takes a moment under load.
      await expect
        .poll(
          async () => {
            const { drawn, listed } = await boxes();
            return listed.y >= drawn.y + drawn.height && Math.abs(listed.x - drawn.x) <= 1;
          },
          { timeout: 15_000 },
        )
        .toBe(true);
    } finally {
      await page.setViewportSize({ width: 1280, height: 900 });
    }
  });
});
