// @vitest-environment happy-dom
import { act } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { FloatingBar, FloatingBarRow } from "../src/components/siyahi/floating-bar";
import { ToggleGroup, ToggleGroupItem } from "../src/components/ui/toggle-group";
import { mount } from "./render";

describe("FloatingBar", () => {
  it("renders a labelled horizontal toolbar with an optional scope label and vertical separator", async () => {
    await mount(
      <FloatingBar aria-label="Dashboard timeframe" aria-controls="dashboard-body" label="Nifty 50">
        <ToggleGroup defaultValue={["1Y"]} size="sm" spacing={0} aria-label="Timeframe">
          <ToggleGroupItem value="1D">1D</ToggleGroupItem>
          <ToggleGroupItem value="1Y">1Y</ToggleGroupItem>
        </ToggleGroup>
      </FloatingBar>,
    );
    const toolbar = document.querySelector('[role="toolbar"]') as HTMLElement | null;
    expect(toolbar).not.toBeNull();
    expect(toolbar?.getAttribute("data-slot")).toBe("floating-bar");
    expect(toolbar?.getAttribute("aria-label")).toBe("Dashboard timeframe");
    expect(toolbar?.getAttribute("aria-controls")).toBe("dashboard-body");
    expect(toolbar?.getAttribute("aria-orientation")).toBe("horizontal");
    expect(toolbar?.querySelector('[data-slot="floating-bar-label"]')?.textContent).toBe("Nifty 50");
    const separator = toolbar?.querySelector('[role="separator"]');
    expect(separator?.getAttribute("aria-orientation")).toBe("vertical");
  });

  it("omits the label and separator when no label is given", async () => {
    await mount(
      <FloatingBar aria-label="Timeframe">
        <ToggleGroup defaultValue={["1M"]} size="sm" spacing={0} aria-label="Timeframe">
          <ToggleGroupItem value="1M">1M</ToggleGroupItem>
        </ToggleGroup>
      </FloatingBar>,
    );
    expect(document.querySelector('[data-slot="floating-bar-label"]')).toBeNull();
    expect(document.querySelector('[data-slot="floating-bar-separator"]')).toBeNull();
  });

  it("keeps one roving tab stop across a ToggleGroup and notifies changes on click", async () => {
    const onChange = vi.fn();
    await mount(
      <FloatingBar aria-label="Timeframe" label="Nifty 50">
        <ToggleGroup value={["1M"]} onValueChange={([next]) => next && onChange(next)} size="sm" spacing={0}>
          <ToggleGroupItem value="1D">1D</ToggleGroupItem>
          <ToggleGroupItem value="1M">1M</ToggleGroupItem>
          <ToggleGroupItem value="1Y">1Y</ToggleGroupItem>
        </ToggleGroup>
      </FloatingBar>,
    );
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-slot="toggle-group-item"]')];
    expect(buttons.map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true", "false"]);
    // Base UI Toolbar + ToggleGroup shares one roving tab stop: exactly one item has tabIndex 0.
    expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1);
    await act(async () => {
      buttons[2]!.click();
    });
    expect(onChange).toHaveBeenCalledWith("1Y");
  });

  it("floats at the foot by default and docks across the head with placement top", async () => {
    await mount(
      <>
        <FloatingBar aria-label="Foot">
          <span>1M</span>
        </FloatingBar>
        <FloatingBar aria-label="Head" placement="top">
          <span>1M</span>
        </FloatingBar>
      </>,
    );
    const [foot, head] = [...document.querySelectorAll<HTMLElement>('[data-slot="floating-bar"]')];
    expect(foot?.getAttribute("data-placement")).toBe("foot");
    expect(foot?.className).toContain("bottom-4");
    expect(head?.getAttribute("data-placement")).toBe("top");
    // A strip of the page's own colour across the container, edged only below: it covers no block.
    expect(head?.className.split(" ")).toEqual(
      expect.arrayContaining(["top-0", "w-full", "border-b", "bg-background"]),
    );
    expect(head?.className).not.toContain("bottom-4");
  });

  it("docks where it stands with placement bar outside an AppShell", async () => {
    await mount(
      <FloatingBar aria-label="Head" placement="bar">
        <span>1M</span>
      </FloatingBar>,
    );
    const bar = document.querySelector<HTMLElement>('[data-slot="floating-bar"]');
    expect(bar?.className.split(" ")).toEqual(expect.arrayContaining(["sticky", "top-0", "border-b"]));
  });

  it("gives each FloatingBarRow its own label and scrolling strip, and wraps plain children in one", async () => {
    await mount(
      <FloatingBar aria-label="Page controls" label="ignored beside rows">
        <FloatingBarRow label="Horizon">
          <span>1Y</span>
        </FloatingBarRow>
        <FloatingBarRow>
          <button type="button">Compare</button>
        </FloatingBarRow>
      </FloatingBar>,
    );
    const bar = document.querySelector<HTMLElement>('[data-slot="floating-bar"]');
    const strips = [...(bar?.querySelectorAll<HTMLElement>('[data-slot="floating-bar-content"]') ?? [])];
    expect(strips.map((strip) => strip.textContent)).toEqual(["1Y", "Compare"]);
    // Only the labelled row has a label; the bar's own label is for a bar of one row.
    expect([...(bar?.querySelectorAll('[data-slot="floating-bar-label"]') ?? [])].map((l) => l.textContent)).toEqual([
      "Horizon",
    ]);
    // A row never scrolls up and down, and one without a label spans the label's column too.
    for (const strip of strips) expect(strip.className).toContain("overflow-y-hidden");
    expect(strips[1]?.className).toContain("col-span-full");
    expect(strips[0]?.className).not.toContain("col-span-full");
  });
});
