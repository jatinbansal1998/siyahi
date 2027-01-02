// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { DistributionBar } from "../src/components/registry/dashboardcn/distribution-bar";
import { DataTablePagination } from "../src/components/registry/niko-table/components/data-table-pagination";
import { DataTableRoot } from "../src/components/registry/niko-table/core/data-table-root";
import { DataTableBody, DataTableHeader } from "../src/components/registry/niko-table/core/data-table-structure";
import { DataTable } from "../src/components/registry/niko-table/core/data-table";
import { DataTableSearchFilter } from "../src/components/registry/niko-table/components/data-table-search-filter";
import type { DataTableColumnDef } from "../src/components/registry/niko-table/types";
import { LocalTime } from "../src/components/siyahi/local-time";
import { BarChartCard } from "../src/components/registry/charts/bar-chart-card";
import { barFill } from "../src/lib/bar-fill";
import { fitColumns, sameFittedColumns } from "../src/lib/compact-columns";
import { fit, textWidth } from "../src/lib/fit-text";
import { money, pct, signedParts } from "../src/lib/format";
import { useHeatmapNavigation } from "../src/lib/heatmap-navigation";
import type { UTCTimestamp } from "lightweight-charts";
import { visibleRangeChange } from "../src/lib/lightweight-chart";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

class FixedWidth {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe() {
    this.callback(
      [{ contentRect: { width: 600, height: 32 } } as ResizeObserverEntry],
      this as unknown as ResizeObserver,
    );
  }
  unobserve() {}
  disconnect() {}
}

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FixedWidth);
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.render(null));
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("text measurement caching and binary search", () => {
  it("reuses computed styles within a synchronous render pass instead of calling getComputedStyle per textWidth call", () => {
    const styleSpy = vi.spyOn(window, "getComputedStyle");
    for (let i = 0; i < 100; i += 1) {
      textWidth(`Series ${i % 10}`);
    }
    // At most one read for documentElement.fontSize and one for body.fontFamily (0 if already cached in this tick).
    expect(styleSpy.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it("fits long truncated strings in O(log N) width checks instead of linear character scans", () => {
    const longText = "A very long financial series label that definitely exceeds a narrow chart column width";
    const result = fit(longText, 80, { face: "mono", size: 12 });
    expect(result.endsWith("…")).toBe(true);
    expect(textWidth(result, { face: "mono", size: 12 })).toBeLessThanOrEqual(80);
    // One character longer would exceed the target width.
    const rawPrefix = result.slice(0, -1);
    const nextChar = longText.slice(0, rawPrefix.length + 1).trimEnd();
    if (nextChar.length > rawPrefix.length) {
      expect(textWidth(`${nextChar}…`, { face: "mono", size: 12 })).toBeGreaterThan(80);
    }
  });
});

describe("formatter caching and fast paths", () => {
  it("uses Intl.NumberFormat.format directly for positive numbers without formatToParts allocations", () => {
    const spy = vi.spyOn(Intl.NumberFormat.prototype, "formatToParts");
    expect(money(153110)).toBe("₹1,53,110");
    expect(pct(0.1234)).toBe("12.3%");
    expect(spy).not.toHaveBeenCalled();
  });

  it("computes sign and text in one pass via signedParts", () => {
    const write = vi.fn((n: number) => `${n.toFixed(1)}%`);
    expect(signedParts(2.5, write)).toEqual({ sign: 1, text: "+2.5%" });
    expect(write).toHaveBeenCalledTimes(2); // once for abs(2.5), once for 0
  });

  it("reuses viewer Intl.DateTimeFormat across repeated LocalTime renders", async () => {
    // Prime any first-time cached formatters outside the assertion window, then count constructions across 15 renders.
    await act(async () => root.render(<LocalTime value="2026-06-26T04:11:00Z" />));
    const spy = vi.spyOn(Intl, "DateTimeFormat");
    await act(async () =>
      root.render(
        <div>
          {Array.from({ length: 15 }, (_, i) => (
            <LocalTime key={i} value={`2026-06-${String(10 + i).padStart(2, "0")}T04:11:00Z`} />
          ))}
        </div>,
      ),
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it("reuses DistributionBar default NumberFormat across segments and highlight changes", async () => {
    const segments = [
      { name: "Equity", value: 45 },
      { name: "Debt", value: 30 },
      { name: "Cash", value: 25 },
    ];
    const spy = vi.spyOn(Intl, "NumberFormat");
    await act(async () => root.render(<DistributionBar segments={segments} max={100} highlighted={null} />));
    const afterMount = spy.mock.calls.length;
    await act(async () => root.render(<DistributionBar segments={segments} max={100} highlighted="Equity" />));
    expect(afterMount).toBeLessThanOrEqual(2);
    expect(spy.mock.calls.length).toBe(afterMount);
  });
});

describe("compact column equality across 1px resizes", () => {
  it("reports equal FittedColumns when a small width change keeps the exact same hidden columns", () => {
    const columns: DataTableColumnDef<{ a: string; b: string; c: string }>[] = [
      { accessorKey: "a", size: 200, meta: { compact: true } },
      { accessorKey: "b", size: 200 },
      { accessorKey: "c", size: 200 },
    ];
    const at450 = fitColumns(columns, [], {}, 450, true);
    const at455 = fitColumns(columns, [], {}, 455, true);
    const at250 = fitColumns(columns, [], {}, 250, true);
    expect(sameFittedColumns(at450, at455)).toBe(true);
    expect(sameFittedColumns(at450, at250)).toBe(false);
  });
});

describe("DataTablePagination avoids redundant page-0 resets on filter change", () => {
  it("does not trigger an extra pagination state update when already on page 0", async () => {
    const onPaginationChange = vi.fn();
    const data = Array.from({ length: 25 }, (_, i) => ({ name: `Row ${i}` }));
    const columns: DataTableColumnDef<{ name: string }>[] = [{ accessorKey: "name", header: "Name" }];

    function Harness() {
      const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
      return (
        <DataTableRoot
          data={data}
          columns={columns}
          config={{ enablePagination: true }}
          state={{ pagination }}
          onPaginationChange={(updater) => {
            onPaginationChange();
            setPagination(updater);
          }}
        >
          <DataTableSearchFilter />
          <DataTable>
            <DataTableHeader />
            <DataTableBody />
          </DataTable>
          <DataTablePagination />
        </DataTableRoot>
      );
    }

    await act(async () => root.render(<Harness />));
    onPaginationChange.mockClear();
    const input = container.querySelector<HTMLInputElement>("input")!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, "Row 1");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(onPaginationChange).not.toHaveBeenCalled();
  });
});

function HeatmapGrid() {
  const { ref, onKeyDown } = useHeatmapNavigation();
  return (
    <div ref={ref} onKeyDown={onKeyDown}>
      <svg width={100} height={60}>
        <g>
          <rect role="button" x={0} y={0} width={10} height={10} data-cell="0,0" />
          <rect role="button" x={16} y={0} width={10} height={10} data-cell="1,0" />
          <rect role="button" x={0} y={16} width={10} height={10} data-cell="0,1" />
          <rect role="button" x={16} y={16} width={10} height={10} data-cell="1,1" />
        </g>
      </svg>
    </div>
  );
}

describe("useHeatmapNavigation avoids per-cell getBoundingClientRect reflows in single-group grids", () => {
  it("navigates with arrow keys using SVG coordinates without calling getBoundingClientRect", async () => {
    await act(async () => root.render(<HeatmapGrid />));
    const first = container.querySelector<SVGRectElement>('[data-cell="0,0"]')!;
    const right = container.querySelector<SVGRectElement>('[data-cell="1,0"]')!;
    first.focus();
    const rectSpy = vi.spyOn(Element.prototype, "getBoundingClientRect");
    await act(async () => {
      first.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(document.activeElement).toBe(right);
    expect(rectSpy).not.toHaveBeenCalled();
  });
});

describe("visibleRangeChange binary search", () => {
  it("computes the exact percentage change over a slice of a large daily series", () => {
    const start = Date.UTC(2020, 0, 1) / 1000;
    const data = Array.from({ length: 1500 }, (_, i) => ({
      time: (start + i * 86400) as UTCTimestamp,
      value: 100 + i,
    }));
    const from = start + 1000 * 86400; // value = 1100
    const to = start + 1220 * 86400; // value = 1320
    expect(visibleRangeChange(data, from, to)).toBeCloseTo(220 / 1100, 10);
  });
});

describe("DataTableRoot skips redundant re-renders on no-op resize ticks", () => {
  it("does not re-render table children when width changes without altering fitted columns", async () => {
    let fireResize: ((width: number) => void) | undefined;
    class ControlledResizeObserver {
      constructor(private readonly callback: ResizeObserverCallback) {
        fireResize = (width: number) => {
          this.callback(
            [{ contentRect: { width, height: 320 } } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          );
        };
      }
      observe() {
        fireResize?.(900);
      }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", ControlledResizeObserver);

    let bodyRenders = 0;
    function Spy() {
      bodyRenders += 1;
      return null;
    }
    const data = [{ a: "Alpha", b: "Beta" }];
    const columns: DataTableColumnDef<{ a: string; b: string }>[] = [
      { accessorKey: "a", header: "A", size: 120, meta: { compact: true } },
      { accessorKey: "b", header: "B", size: 120 },
    ];
    await act(async () =>
      root.render(
        <DataTableRoot data={data} columns={columns}>
          <Spy />
          <DataTable>
            <DataTableHeader />
            <DataTableBody />
          </DataTable>
        </DataTableRoot>,
      ),
    );
    const settled = bodyRenders;
    await act(async () => fireResize?.(901));
    await act(async () => fireResize?.(899));
    expect(bodyRenders).toBe(settled);
  });
});

describe("barFill", () => {
  it("mixes with --bar-tint when active and --bar-dim-tint when dimmed", () => {
    expect(barFill("var(--chart-1)", false)).toBe("color-mix(in oklab, var(--chart-1) var(--bar-tint), var(--card))");
    expect(barFill("var(--chart-1)", true)).toBe(
      "color-mix(in oklab, var(--chart-1) var(--bar-dim-tint), var(--card))",
    );
  });
});

describe("ChartFrame avoids unmeasured mount reflow storms and body style tags", () => {
  it("skips unmeasured 320px mount, injects no <style> tag, and avoids per-tick getBoundingClientRect calls", async () => {
    class ChartSizedResizeObserver {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe() {
        this.callback(
          [{ contentRect: { width: 900, height: 260 } } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", ChartSizedResizeObserver);
    const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 900,
    });
    const rectSpy = vi.spyOn(Element.prototype, "getBoundingClientRect");
    const data = Array.from({ length: 120 }, (_, i) => ({
      day: `2026-01-${String((i % 28) + 1).padStart(2, "0")}-${i}`,
      value: 100 + (i % 50) * 10,
    }));

    try {
      await act(async () =>
        root.render(
          <BarChartCard
            title="Daily flow"
            data={data}
            xKey="day"
            series={[{ key: "value", label: "Flow", color: "var(--chart-1)" }]}
            height={260}
          />,
        ),
      );
      expect(container.querySelectorAll("style")).toHaveLength(0);
      // Skipping unmeasured mount + disabled/known CartesianGrid generators eliminates Recharts' DOM
      // measureTextWithDOM span reflows completely (0 HTMLSpanElement getBoundingClientRect calls).
      const spanRectCalls = rectSpy.mock.instances.filter((el) => el instanceof HTMLSpanElement);
      expect(spanRectCalls).toHaveLength(0);
      expect(rectSpy.mock.calls.length).toBeLessThan(10);
      expect(container.querySelector('[data-slot="chart"] svg')).not.toBeNull();
      expect(container.querySelectorAll(".recharts-cartesian-grid-horizontal line").length).toBeGreaterThanOrEqual(4);
      expect(container.querySelectorAll(".recharts-cartesian-grid-vertical line")).toHaveLength(0);
    } finally {
      if (originalClientWidth) {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", originalClientWidth);
      } else {
        delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
      }
    }
  });
});
