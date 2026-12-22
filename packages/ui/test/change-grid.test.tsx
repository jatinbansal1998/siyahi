// @vitest-environment happy-dom
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { ChangeGrid, type ChangeGridRow } from "../src/components/siyahi/change-grid";
import { heatFill } from "../src/lib/heat";
import { mount } from "./render";

/** Each cell's text and background, in reading order, from the rendered table. */
function cells(rows: ChangeGridRow[], format?: "pct" | "money"): { text: string; fill: string }[] {
  const html = renderToStaticMarkup(
    <ChangeGrid label="Growth" columns={["Apr", "May", "Jun"]} rows={rows} format={format} />,
  );
  return [...html.matchAll(/data-slot="change-grid-cell"[^>]*style="background-color:([^"]*)"[^>]*>([^<]*)</g)].map(
    ([, fill = "", text = ""]) => ({ text, fill }),
  );
}

/** Each cell's tint and text in a grid whose columns differ in size, a week's change beside a year's. */
const drawnBy = (scale?: "grid" | "column") =>
  [
    ...renderToStaticMarkup(
      <ChangeGrid
        label="Change"
        columns={["Week", "Year"]}
        rows={[
          { label: "North", values: [4_000, 900_000] },
          { label: "South", values: [-2_000, -450_000] },
        ]}
        format="money"
        scale={scale}
      />,
    ).matchAll(/data-slot="change-grid-cell"[^>]*style="background-color:([^"]*)"[^>]*>([^<]*)</g),
  ].map(([, fill, text]) => [fill, text]);

const bodyOrder = () => [...document.querySelectorAll("tbody tr > th")].map((th) => th.textContent);

describe("ChangeGrid", () => {
  it("tints each cell by its sign and its size against the grid's largest", () => {
    const [big, small, loss] = cells([{ label: "FY25", values: [0.05, 0.01, -0.02] }]);
    expect(big?.fill).toBe(heatFill("positive", 5));
    expect(small?.fill).toBe(heatFill("positive", 1));
    expect(loss?.fill).toBe(heatFill("negative", 2));
    expect([big?.text, small?.text, loss?.text]).toEqual(["+5.0%", "+1.0%", "−2.0%"]);
  });

  it("with rise bad, tints a rise in the loss colour and a fall in the gain colour, keeping the signs", () => {
    const html = renderToStaticMarkup(
      <ChangeGrid
        label="Costs"
        columns={["Apr", "May"]}
        rows={[{ label: "FY25", values: [0.05, -0.01] }]}
        rise="bad"
      />,
    );
    const [rise, fall] = [
      ...html.matchAll(/data-slot="change-grid-cell"[^>]*style="background-color:([^"]*)"[^>]*>([^<]*)</g),
    ];
    expect([rise?.[1], rise?.[2]]).toEqual([heatFill("negative", 5), "+5.0%"]);
    expect([fall?.[1], fall?.[2]]).toEqual([heatFill("positive", 1), "−1.0%"]);
  });

  it('with scale="column", tints each column against its own largest and writes money in its own unit', () => {
    // On one scale a week's change is the faintest tint, and a fraction of a lakh.
    expect(drawnBy()[0]).toEqual([heatFill("positive", 1), "+₹0.04L"]);
    expect(drawnBy("column")).toEqual([
      [heatFill("positive", 5), "+₹4,000"],
      [heatFill("positive", 5), "+₹9L"],
      [heatFill("negative", 3), "−₹2,000"],
      [heatFill("negative", 3), "−₹4.5L"],
    ]);
  });

  it("marks a month with no figure — and a month with no change 0, both muted", () => {
    const [, none, zero] = cells([{ label: "FY26", values: [0.03, null, 0] }]);
    expect(none).toEqual({ text: "—", fill: "var(--muted)" });
    expect(zero).toEqual({ text: "0.0%", fill: "var(--muted)" });
  });

  it("writes every amount in the grid's largest unit", () => {
    const texts = cells([{ label: "Koramangala", values: [520_000, -42_000, 0] }], "money").map(({ text }) => text);
    expect(texts).toEqual(["+₹5.2L", "−₹0.42L", "₹0"]);
  });

  it("treats NaN as no figure, so it neither shows nor spoils the grid's unit", () => {
    const texts = cells([{ label: "Koramangala", values: [Number.NaN, 520_000, -42_000] }], "money");
    expect(texts).toEqual([
      { text: "—", fill: "var(--muted)" },
      expect.objectContaining({ text: "+₹5.2L" }),
      expect.objectContaining({ text: "−₹0.42L" }),
    ]);
  });

  it("draws the total column only when a row has a total, untinted", () => {
    const without = renderToStaticMarkup(
      <ChangeGrid label="Growth" columns={["Apr"]} rows={[{ label: "FY25", values: [0.01] }]} />,
    );
    expect(without).not.toContain(">Total</th>");
    const html = renderToStaticMarkup(
      <ChangeGrid
        label="Growth"
        columns={["Apr"]}
        rows={[{ label: "FY25", values: [0.01], total: 0.124 }]}
        totalLabel="Year"
      />,
    );
    expect(html).toContain(">Year</th>");
    expect(html).toMatch(/<td[^>]*class="[^"]*font-medium[^"]*">\+12\.4%<\/td>/);
  });

  it("draws a footer row of each column's figure under the grid, untinted, with its total under the total column", () => {
    const html = renderToStaticMarkup(
      <ChangeGrid
        label="Growth"
        columns={["FY25", "FY26"]}
        rows={[{ label: "Apr", values: [0.03, -0.01] }]}
        footer={{ label: "Year", values: [0.124, -0.051], total: 0.067 }}
        totalLabel="Both years"
      />,
    );
    const footer = /<tfoot[^>]*>(.*)<\/tfoot>/.exec(html)?.[1] ?? "";
    expect([...footer.matchAll(/<t[hd][^>]*>([^<]*)</g)].map(([, text]) => text)).toEqual([
      "Year",
      "+12.4%",
      "−5.1%",
      "+6.7%",
    ]);
    expect(footer).not.toContain("background-color");
    expect(html).toContain(">Both years</th>");
  });

  it("formats cells with valueFormatter and keeps zero-rounding cells muted", () => {
    const html = renderToStaticMarkup(
      <ChangeGrid
        label="Strategy correlation"
        columns={["Momentum", "Breakout", "Carry"]}
        rows={[
          { label: "Momentum", values: [null, 0.84, -0.32] },
          { label: "Carry", values: [-0.32, 0.002, null] },
        ]}
        range={1}
        valueFormatter={(value) => value.toFixed(2)}
      />,
    );
    const drawn = [
      ...html.matchAll(/data-slot="change-grid-cell"[^>]*style="background-color:([^"]*)"[^>]*>([^<]*)</g),
    ].map(([, fill = "", text = ""]) => ({ text, fill }));
    expect(drawn).toEqual([
      { text: "—", fill: "var(--muted)" },
      { text: "+0.84", fill: heatFill("positive", 5) },
      { text: "−0.32", fill: heatFill("negative", 2) },
      { text: "−0.32", fill: heatFill("negative", 2) },
      { text: "0.00", fill: "var(--muted)" },
      { text: "—", fill: "var(--muted)" },
    ]);
  });

  it("renders a dedicated status column with StatusBadge for toned rows and outline Badge for neutral rows", () => {
    const without = renderToStaticMarkup(
      <ChangeGrid label="Returns" columns={["1M"]} rows={[{ label: "Health Care", values: [0.05] }]} />,
    );
    expect(without).not.toContain('data-slot="change-grid-status"');

    const html = renderToStaticMarkup(
      <ChangeGrid
        label="Returns"
        columns={["1M"]}
        statusLabel="Quadrant"
        headerRows={[{ label: "Nifty 50", status: { label: "Benchmark" }, values: [0.02] }]}
        rows={[
          { label: "Health Care", status: { label: "Leading", tone: "positive" }, values: [0.05] },
          { label: "Real Estate", values: [-0.03] },
        ]}
      />,
    );
    expect(html).toContain(">Quadrant</th>");
    expect(html).toContain('data-tone="positive"');
    expect(html).toContain(">Leading</span>");
    expect(html).toContain(">Benchmark</span>");
    // The benchmark headerRow is untinted and excluded from the heat colour scale.
    const headerRow = /data-slot="change-grid-header-row"[^>]*>(.*?)<\/tr>/.exec(html)?.[1] ?? "";
    expect(headerRow).not.toContain("background-color");
  });

  it("sorts rows on column click while keeping headerRows at top, footer at bottom, and nulls last", async () => {
    await mount(
      <ChangeGrid
        label="Sector returns"
        columns={["1M", "1Y"]}
        headerRows={[{ label: "Nifty 50", values: [0.02, 0.14], total: 0.11 }]}
        rows={[
          { label: "Energy", values: [-0.02, 0.08], total: 0.01 },
          { label: "Health Care", values: [0.05, 0.24], total: 0.21 },
          { label: "Metals", values: [null, 0.04], total: null },
        ]}
        footer={{ label: "Average", values: [0.015, 0.12], total: 0.11 }}
        sortable
      />,
    );
    const button = document.querySelector<HTMLButtonElement>("thead th:nth-child(2) button")!;
    expect(bodyOrder()).toEqual(["Nifty 50", "Energy", "Health Care", "Metals"]);

    // First click: descending (largest first, Nifty 50 pinned at top, null last).
    await act(async () => button.click());
    expect(document.querySelector("thead th:nth-child(2)")?.getAttribute("aria-sort")).toBe("descending");
    expect(bodyOrder()).toEqual(["Nifty 50", "Health Care", "Energy", "Metals"]);

    // Second click: ascending (smallest first, null still last).
    await act(async () => button.click());
    expect(document.querySelector("thead th:nth-child(2)")?.getAttribute("aria-sort")).toBe("ascending");
    expect(bodyOrder()).toEqual(["Nifty 50", "Energy", "Health Care", "Metals"]);

    // Third click: resets sort and removes aria-sort.
    await act(async () => button.click());
    expect(document.querySelector("thead th:nth-child(2)")?.getAttribute("aria-sort")).toBeNull();
    expect(document.querySelector("tfoot th")?.textContent).toBe("Average");
  });
});
