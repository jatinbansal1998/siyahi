// @vitest-environment happy-dom
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { FlowChartCard } from "../src/components/siyahi/flow-chart";
import { flowLayout } from "../src/lib/flow";
import { mount, stubResizeObserver } from "./render";

const items = [
  { from: "Kite", to: "Equity", value: 200 },
  { from: "Dhan", to: "Equity", value: 300 },
  { from: "Kite", to: "Funds", value: 100 },
  { from: "Kite", to: "Funds", value: 150 },
];

describe("flowLayout", () => {
  it("puts the largest first, adds up repeated rows, and draws both columns on one scale", () => {
    const { total, sources, targets, bands } = flowLayout(items, 170, 20);
    expect(total).toBe(750);
    expect(sources.map(({ name, value }) => [name, value])).toEqual([
      ["Kite", 450],
      ["Dhan", 300],
    ]);
    expect(targets.map(({ name, value }) => [name, value])).toEqual([
      ["Equity", 500],
      ["Funds", 250],
    ]);
    expect(bands).toHaveLength(3);
    // 750 on 150px of bands: 0.2px each.
    expect(bands.find(({ to }) => to === "Funds")?.height).toBeCloseTo(50);
  });

  it("stacks bands without a gap or an overlap at both ends", () => {
    const { sources, targets, bands } = flowLayout(items, 170, 20);
    for (const [nodes, side, at] of [
      [sources, "from", "y0"],
      [targets, "to", "y1"],
    ] as const) {
      for (const node of nodes) {
        const ends = bands.filter((band) => band[side] === node.name).toSorted((a, b) => a[at] - b[at]);
        let y = node.y;
        for (const band of ends) {
          expect(band[at]).toBeCloseTo(y);
          y += band.height;
        }
        expect(y).toBeCloseTo(node.y + node.height);
      }
    }
  });

  it("leaves out amounts that are not above zero, and draws nothing from nothing", () => {
    const odd = [0, -5, Number.NaN, Number.POSITIVE_INFINITY].map((value) => ({ from: "A", to: "B", value }));
    expect(flowLayout(odd, 200, 16)).toEqual({ total: 0, sources: [], targets: [], bands: [] });
  });
});

const readout = () => document.querySelector('[data-slot="flow-readout"]')?.textContent;
const mark = (label: string) => document.querySelector(`[aria-label="${label}"]`)!;
const press = (target: Element, key: string) =>
  act(async () => target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
const click = (target: Element) => act(async () => target.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const chart = () => (
  <FlowChartCard title="Where it went" items={items} totalLabel="Bought in all" valueFormatter={(v) => `₹${v}`} />
);

describe("FlowChartCard", () => {
  let restoreResizeObserver: (() => void) | undefined;
  beforeEach(() => {
    restoreResizeObserver = stubResizeObserver(600);
  });
  afterEach(() => {
    restoreResizeObserver?.();
  });

  it("writes a picked band's or name's amount and share, and the total again once it is let go", async () => {
    await mount(chart());
    expect(readout()).toBe("₹750Bought in all");
    await click(mark("from Kite to Funds, ₹250"));
    expect(readout()).toBe("₹250Kite → Funds, 33%");
    await click(mark("from Kite, ₹450"));
    expect(readout()).toBe("₹450Kite, 60%");
    await click(mark("from Kite, ₹450"));
    expect(readout()).toBe("₹750Bought in all");
  });

  it("walks every mark from one tab stop, picks with Enter and lets go with Escape", async () => {
    await mount(chart());
    const marks = [...document.querySelectorAll("[data-flow-mark]")];
    expect(marks.map((each) => each.getAttribute("aria-label"))).toEqual([
      "from Kite, ₹450",
      "from Dhan, ₹300",
      "from Kite to Equity, ₹200",
      "from Kite to Funds, ₹250",
      "from Dhan to Equity, ₹300",
      "to Equity, ₹500",
      "to Funds, ₹250",
    ]);
    const stops = () => marks.map((each) => each.getAttribute("tabindex")).join();
    expect(stops()).toBe("0,-1,-1,-1,-1,-1,-1");
    await press(marks[0]!, "End");
    expect(stops()).toBe("-1,-1,-1,-1,-1,-1,0");
    await press(marks[6]!, "Enter");
    expect(readout()).toBe("₹250Funds, 33%");
    await press(marks[6]!, "Escape");
    expect(readout()).toBe("₹750Bought in all");
  });

  it("reserves the chart height before width is measured so content below does not shift on mount", async () => {
    const html = renderToStaticMarkup(chart());
    expect(html).toContain("height:200px");

    let reportWidth: ((width: number) => void) | undefined;
    const original = globalThis.ResizeObserver;
    class DeferredResizeObserver {
      constructor(private readonly callback: ResizeObserverCallback) {
        reportWidth = (width: number) => {
          this.callback(
            [{ contentRect: { width, height: 200 } } as ResizeObserverEntry],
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
      await mount(chart());
      const box = document.querySelector<HTMLElement>('[data-slot="flow-chart"] > div:last-child');
      expect(box?.style.height).toBe("200px");
      expect(document.querySelector('[data-slot="flow-chart"] svg')).toBeNull();

      await act(async () => reportWidth?.(600));
      const svg = document.querySelector('[data-slot="flow-chart"] svg');
      expect(svg?.getAttribute("width")).toBe("600");
      expect(svg?.getAttribute("height")).toBe("200");
    } finally {
      Object.defineProperty(globalThis, "ResizeObserver", {
        configurable: true,
        writable: true,
        value: original,
      });
    }
  });
});
