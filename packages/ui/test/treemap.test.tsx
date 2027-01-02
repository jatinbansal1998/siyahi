// @vitest-environment happy-dom
import { Treemap, TreemapLegend, type TreemapItem, type TreemapProps } from "../src/components/siyahi/treemap";
import { act, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { captureConsoleErrors, mount, stubResizeObserver, unmount } from "./render";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

// happy-dom never measures, so every observed box reports 600px wide.
let restoreResizeObserver: (() => void) | undefined;
beforeEach(() => {
  restoreResizeObserver = stubResizeObserver(600);
});

afterEach(() => {
  restoreResizeObserver?.();
});

async function render<T extends TreemapItem>(props: TreemapProps<T>): Promise<void> {
  await mount(<Treemap {...props} />);
}

const written = () => document.querySelector('[data-slot="treemap-unlabelled"]');
const tiles = () => [...document.querySelectorAll<SVGSVGElement>('[data-slot="treemap-tile"]')];
const tile = (name: string) => tiles().find((t) => t.querySelector("tspan")?.textContent === name);
const fill = (name: string) => tile(name)?.querySelector("rect")?.style.fill;
const box = (el: Element | undefined) => ({
  x: Number(el?.getAttribute("x")),
  y: Number(el?.getAttribute("y")),
  right: Number(el?.getAttribute("x")) + Number(el?.getAttribute("width")),
});

// A browser fires pointerout on the element left and pointerover on the
// one entered; React derives onPointerEnter and onPointerLeave from them.
const move = async (from: Element | null | undefined, to: Element | null | undefined, pointerType = "mouse") =>
  act(async () => {
    from?.dispatchEvent(
      new PointerEvent("pointerout", { bubbles: true, pointerType, relatedTarget: to ?? document.body }),
    );
    to?.dispatchEvent(
      new PointerEvent("pointerover", { bubbles: true, pointerType, relatedTarget: from ?? document.body }),
    );
  });

const tap = (el: Element | null | undefined) =>
  act(async () => {
    el?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    el?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
const ringed = () =>
  tiles()
    .filter((t) => t.querySelectorAll("rect").length === 2)
    .map((t) => t.querySelector("tspan")?.textContent);

describe("Treemap", () => {
  it("offers one keyboard entry, arrow navigation and the same selection action as touch", async () => {
    const items = [
      { name: "INFY", weight: 300, change: 0.01 },
      { name: "TCS", weight: 200, change: -0.01 },
    ];
    const selected: (TreemapItem | null)[] = [];
    await render({ height: 300, items, onSelect: (item) => selected.push(item) });
    const [first, second] = tiles();
    expect(first?.getAttribute("role")).toBe("button");
    expect(first?.getAttribute("tabindex")).toBe("0");
    expect(second?.getAttribute("tabindex")).toBe("-1");
    await act(async () => first?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(selected.at(-1)).toBe(items[0]);
    await act(async () => first?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })));
    expect(second?.getAttribute("tabindex")).toBe("0");
    await act(async () => second?.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true })));
    expect(selected.at(-1)).toBe(items[1]);
    await act(async () => second?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(selected.at(-1)).toBeNull();
  });

  it("draws each group's name above its own tiles", async () => {
    await render({
      height: 300,
      items: [
        { name: "INFY", group: "IT", weight: 300, change: 0.01 },
        { name: "TCS", group: "IT", weight: 200, change: 0.01 },
        { name: "HDFCBANK", group: "Banks", weight: 400, change: 0.01 },
      ],
    });
    const groups = [...document.querySelectorAll('[data-slot="treemap-group"]')];
    expect(groups.map((g) => g.querySelector("text")?.textContent)).toEqual(["IT", "Banks"]);
    const itGroup = box(groups[0]);
    for (const name of ["INFY", "TCS"]) {
      const t = box(tile(name));
      expect(t.x).toBeGreaterThanOrEqual(itGroup.x);
      expect(t.right).toBeLessThanOrEqual(itGroup.right);
      expect(t.y).toBeGreaterThanOrEqual(itGroup.y + 18);
    }
  });

  it("drops a group's name that its column cannot hold to the tooltip, never cutting it short", async () => {
    await render({
      height: 300,
      items: [
        { name: "INFY", group: "IT", weight: 950, change: 0.01 },
        { name: "LT", group: "Construction", weight: 50, change: 0.01 },
      ],
    });
    const narrow = [...document.querySelectorAll('[data-slot="treemap-group"]')].find(
      (g) => g.querySelector("title")?.textContent === "Construction",
    );
    expect(Number(narrow?.getAttribute("width"))).toBeLessThan("Construction".length * 6.6);
    expect(narrow?.querySelector("text")).toBeNull();
  });

  it("writes no text on a tile too narrow or too short to hold it", async () => {
    await render({
      height: 300,
      items: [
        { name: "BIG", weight: 940, change: 0.01 },
        { name: "SLIM", weight: 60, change: 0.01 },
      ],
    });
    const slim = tiles().find((t) => t.getAttribute("aria-label")?.startsWith("SLIM"));
    expect(Number(slim?.getAttribute("width"))).toBeLessThan(56);
    expect(slim?.querySelector("text")).toBeNull();
  });

  it("leaves a name its tile cannot hold whole to the list under the map, never cutting it short", async () => {
    const long = "A NAME NO TILE OF THIS WIDTH CAN HOLD AT EITHER SIZE, HOWEVER THE BROWSER SETS ITS LETTERS";
    await render({
      height: 300,
      items: [
        { name: "BIG", weight: 700, change: 0.01 },
        { name: long, weight: 300, change: 0.02 },
      ],
    });
    const wide = tiles().find((t) => t.getAttribute("aria-label")?.startsWith(long));
    expect(Number(wide?.getAttribute("width"))).toBeGreaterThan(56);
    expect(wide?.querySelector("text")).toBeNull();
    expect(written()?.textContent).toContain(long);
  });

  it("writes out under the map each tile too small for its name and change, so a phone reads it without hovering", async () => {
    await render({
      height: 300,
      items: [
        { name: "BIG", weight: 940, change: 0.01 },
        { name: "SLIM", weight: 60, change: -0.2 },
        { name: "NEW", weight: 30, change: null },
      ],
    });
    expect(document.querySelector('[data-slot="treemap-unlabelled"]')?.textContent).toBe(
      "Too small to label: SLIM\u00a0\u221220.0%, NEW\u00a0—",
    );
  });

  it("ranks many small tiles as what fell and rose most, with the rest one press away", async () => {
    // Twenty slivers beside one large tile, from −10% to +9%.
    const small = Array.from({ length: 20 }, (_, i) => ({ name: `S${i}`, weight: 1, change: (i - 10) / 100 }));
    await render({ height: 300, items: [{ name: "BIG", weight: 5000, change: 0.01 }, ...small] });
    const lists = () =>
      [...(written()?.querySelectorAll("ul") ?? [])].map((ul) => [...ul.children].map((li) => li.textContent));
    expect(lists().map((list) => list.length)).toEqual([8, 8]);
    expect(lists().map((list) => list[0])).toEqual(["S0\u221210.0%", "S19+9.0%"]);
    const button = written()?.querySelector("button");
    expect(button?.textContent).toBe("Show all 20");
    await act(async () => button?.click());
    expect(lists().map((list) => list.length)).toEqual([10, 10]);
  });

  it("paints the smallest change at the first heat step, whose share each scheme sets", async () => {
    await render({ height: 300, items: [{ name: "INFY", weight: 100, change: 0.001 }] });
    expect(fill("INFY")).toBe("color-mix(in oklab, var(--positive) var(--heat-1), var(--card))");
  });

  it("keys tiles by key, so one name at two brokers draws two tiles", async () => {
    await captureConsoleErrors(async (errors) => {
      await render({
        height: 300,
        items: [
          { name: "INFY", key: "INFY-kite", weight: 300, change: 0.02 },
          { name: "INFY", key: "INFY-dhan", weight: 200, change: -0.01 },
        ],
      });
      expect(tiles()).toHaveLength(2);
      expect(errors).toEqual([]);
    });
  });

  it("marks an unknown change with — on a muted tile", async () => {
    await render({ height: 300, items: [{ name: "LT", weight: 100, change: null }] });
    expect(tile("LT")?.textContent).toBe("LT—");
    expect(fill("LT")).toBe("var(--muted)");
  });

  it("spreads the heat steps across range", async () => {
    const items = [
      { name: "HALF", weight: 100, change: 0.3 },
      { name: "PAST", weight: 100, change: -0.9 },
    ];
    await render({ height: 300, items, range: 0.6 });
    expect(fill("HALF")).toContain("var(--positive) var(--heat-3)");
    expect(fill("PAST")).toContain("var(--negative) var(--heat-5)");
  });

  it("falls back to ±5% when range is not a positive number", async () => {
    for (const range of [0, -0.05, Number.NaN, Number.POSITIVE_INFINITY]) {
      await render({ height: 300, items: [{ name: "INFY", weight: 100, change: 0.03 }], range });
      expect(fill("INFY")).toContain("var(--positive) var(--heat-3)");
      await unmount();
    }
  });

  it("keeps every tile inside the box when weights are negative or infinite", async () => {
    await render({
      height: 300,
      items: [
        { name: "INFY", weight: 100, change: 0.01 },
        { name: "TCS", weight: -40, change: 0.01 },
        { name: "ITC", weight: 50, change: 0.01 },
        { name: "SBIN", weight: Number.POSITIVE_INFINITY, change: 0.01 },
        { name: "LT", weight: Number.NaN, change: 0.01 },
      ],
    });
    expect(tiles().map((t) => t.querySelector("tspan")?.textContent)).toEqual(["INFY", "ITC"]);
    for (const t of tiles()) {
      const at = (name: string) => Number(t.getAttribute(name));
      expect(at("x")).toBeGreaterThanOrEqual(0);
      expect(at("y")).toBeGreaterThanOrEqual(0);
      expect(at("x") + at("width")).toBeLessThanOrEqual(600);
      expect(at("y") + at("height")).toBeLessThanOrEqual(300);
    }
  });

  it("reports each tile the pointer moves onto, then null on a group's name and off the map", async () => {
    const hovered: (TreemapItem | null)[] = [];
    const items = [
      { name: "INFY", key: "INFY-kite", group: "IT", weight: 300, change: 0.01 },
      { name: "INFY", key: "INFY-dhan", group: "IT", weight: 200, change: -0.01 },
    ];
    await render({ height: 300, items, onHover: (item) => hovered.push(item) });
    const [kite, dhan] = tiles().map((t) => t.querySelector("rect"));
    const label = document.querySelector('[data-slot="treemap-group"] rect');
    await move(undefined, kite);
    await move(kite, dhan);
    await move(dhan, label);
    await move(label, undefined);
    expect(hovered.map((item) => item?.key ?? null)).toEqual(["INFY-kite", "INFY-dhan", null, null]);
    expect(hovered[1]).toBe(items[1]);
  });

  it("reports no hover for a finger, so a page's hover card does not open where it landed", async () => {
    const hovered: (TreemapItem | null)[] = [];
    await render({
      height: 300,
      items: [{ name: "INFY", group: "IT", weight: 300, change: 0.01 }],
      onHover: (item) => hovered.push(item),
    });
    const infy = tiles()[0]?.querySelector("rect");
    await move(undefined, infy, "touch");
    await move(infy, undefined, "touch");
    expect(hovered).toEqual([]);
  });

  it("selects a tapped tile with a ring, and clears on a second tap or a tap anywhere else", async () => {
    const picks: (TreemapItem | null)[] = [];
    const items = [
      { name: "INFY", group: "IT", weight: 300, change: 0.01 },
      { name: "TCS", group: "IT", weight: 200, change: -0.01 },
    ];
    // The page owns the selection, as the catalogue example does.
    function Page() {
      const [selected, setSelected] = useState<TreemapItem | null>(null);
      const select = (item: TreemapItem | null) => {
        picks.push(item);
        setSelected(item);
      };
      return <Treemap height={300} items={items} selected={selected} onSelect={select} />;
    }
    await mount(<Page />);
    await tap(tile("INFY")?.querySelector("rect"));
    expect(ringed()).toEqual(["INFY"]);
    await tap(tile("TCS")?.querySelector("text"));
    expect(ringed()).toEqual(["TCS"]);
    await tap(tile("TCS")?.querySelector("rect"));
    expect(ringed()).toEqual([]);
    await tap(tile("INFY")?.querySelector("rect"));
    await tap(document.querySelector('[data-slot="treemap-group"] rect'));
    expect(ringed()).toEqual([]);
    await tap(tile("INFY")?.querySelector("rect"));
    await tap(document.body);
    expect(ringed()).toEqual([]);
    expect(picks.map((item) => item?.name ?? null)).toEqual(["INFY", "TCS", null, "INFY", null, "INFY", null]);
  });

  it("omits SmallTiles before width is measured while keeping tiles accessible, then renders the measured unlabelled list", async () => {
    let reportWidth: ((width: number) => void) | undefined;
    const original = globalThis.ResizeObserver;
    class DeferredResizeObserver {
      constructor(private readonly callback: ResizeObserverCallback) {
        reportWidth = (width: number) => {
          this.callback(
            [{ contentRect: { width, height: 300 } } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          );
        };
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      writable: true,
      value: DeferredResizeObserver,
    });
    try {
      const items = [
        { name: "BIG", weight: 940, change: 0.01 },
        { name: "SLIM", weight: 60, change: -0.2 },
        { name: "NEW", weight: 30, change: null },
      ];
      await render({ height: 300, items, onSelect: () => {} });
      expect(written()).toBeNull();
      expect(document.querySelector('[data-slot="treemap"] > svg')?.getAttribute("height")).toBe("300");
      expect(tiles().map((t) => t.getAttribute("aria-label"))).toEqual(["BIG, +1.0%", "SLIM, −20.0%", "NEW, —"]);
      expect(tiles()[0]?.getAttribute("tabindex")).toBe("0");

      await act(async () => reportWidth?.(600));
      expect(tile("BIG")?.querySelector("tspan")?.textContent).toBe("BIG");
      expect(written()?.textContent).toBe("Too small to label: SLIM\u00a0\u221220.0%, NEW\u00a0—");
    } finally {
      Object.defineProperty(globalThis, "ResizeObserver", {
        configurable: true,
        writable: true,
        value: original,
      });
    }
  });

  it("omits SmallTiles during server rendering while preserving SVG height and accessible tiles", () => {
    const html = renderToStaticMarkup(
      <Treemap
        height={300}
        items={[
          { name: "INFY", weight: 300, change: 0.01 },
          { name: "TCS", weight: 200, change: -0.01 },
        ]}
      />,
    );
    expect(html).not.toContain('data-slot="treemap-unlabelled"');
    expect(html).toContain('height="300"');
    expect(html).toContain('data-slot="treemap-tile"');
    expect(html).toContain('aria-label="INFY, +1.0%"');
  });
});

const swatch = (title: string) =>
  [...document.querySelectorAll('[data-slot="treemap-legend-swatch"]')]
    .find((s) => s.querySelector("title")?.textContent === title)
    ?.querySelector("rect")?.style.fill;

describe("TreemapLegend", () => {
  // Each swatch is titled with its span; a tile inside that span must take its colour.
  it("paints each step the colour of a tile whose change falls in its span", async () => {
    const items = [
      { name: "DEEP", weight: 100, change: -0.7 },
      { name: "MID", weight: 100, change: 0.3 },
      // 2.17 steps: ceil puts it in step 3 with MID, where rounding would drop it to step 2.
      { name: "EDGE", weight: 100, change: 0.26 },
      { name: "FLAT", weight: 100, change: 0 },
    ];
    await mount(
      <>
        <Treemap items={items} height={300} range={0.6} />
        <TreemapLegend range={0.6} />
      </>,
    );
    expect(swatch("down over 48%")).toBe(fill("DEEP"));
    expect(swatch("up 24%–36%")).toBe(fill("MID"));
    expect(swatch("up 24%–36%")).toBe(fill("EDGE"));
    expect(swatch("no change, or unknown")).toBe(fill("FLAT"));
    expect(document.querySelector('[data-slot="treemap-legend"]')?.textContent).toContain("12% a step");
  });

  it("with rise bad, tints a rise red and a fall green, and names the red steps as rises", async () => {
    const items = [
      { name: "RENT", weight: 100, change: 0.3 },
      { name: "WAGES", weight: 100, change: -0.7 },
    ];
    await mount(
      <>
        <Treemap items={items} height={300} range={0.6} rise="bad" />
        <TreemapLegend range={0.6} rise="bad" />
      </>,
    );
    expect(fill("RENT")).toContain("var(--negative) var(--heat-3)");
    expect(fill("WAGES")).toContain("var(--positive) var(--heat-5)");
    expect(swatch("up 24%–36%")).toBe(fill("RENT"));
    expect(swatch("down over 48%")).toBe(fill("WAGES"));
  });

  it("clamps a selected tiny tile's highlight rect dimensions to at least 0", async () => {
    const items = [
      { name: "GIANT", weight: 10000, change: 0.05 },
      { name: "TINY", weight: 0.0001, change: -0.05 },
    ];
    await mount(<Treemap items={items} height={120} selected={items[1]} />);
    const ring = tiles()
      .map((t) => t.querySelectorAll<SVGRectElement>("rect")[1])
      .find(Boolean);
    expect(ring).toBeTruthy();
    expect(Number(ring?.getAttribute("width"))).toBeGreaterThanOrEqual(0);
    expect(Number(ring?.getAttribute("height"))).toBeGreaterThanOrEqual(0);
  });
});
