import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { ChangeBar, changeBarMax } from "../src/components/siyahi/change-bar";

/** Where the fill starts and how far it runs, read from its inline style. */
function fill(html: string): string | undefined {
  return /data-slot="change-bar-fill"[^>]*style="([a-z]+:[^;]+;width:[^;]+);/.exec(html)?.[1];
}

describe("ChangeBar", () => {
  it("draws each change's size against the column's largest, from the left", () => {
    expect(fill(renderToStaticMarkup(<ChangeBar value={0.03} max={0.12} />))).toBe("left:0;width:25%");
    expect(fill(renderToStaticMarkup(<ChangeBar value={-0.12} max={0.12} />))).toBe("left:0;width:100%");
  });

  it("passes rise to its Delta, so a rise in a cost shows in the loss colour", () => {
    const html = renderToStaticMarkup(<ChangeBar value={0.03} max={0.12} rise="bad" />);
    expect(/<svg[^>]*class="([^"]+)"/.exec(html)?.[1]).toContain("text-negative");
  });

  it("grows a loss leftward and a gain rightward from the centre when diverging", () => {
    expect(fill(renderToStaticMarkup(<ChangeBar value={-0.06} max={0.12} diverging />))).toBe("right:50%;width:25%");
    expect(fill(renderToStaticMarkup(<ChangeBar value={0.12} max={0.12} diverging />))).toBe("left:50%;width:50%");
  });

  it("fills the bar and cuts its end for a change past the column's scale, and only for that", () => {
    const past = renderToStaticMarkup(<ChangeBar value={8.556} max={0.59} />);
    expect(fill(past)).toBe("left:0;width:100%");
    expect(past).toContain('data-slot="change-bar-cut"');
    expect(renderToStaticMarkup(<ChangeBar value={0.59} max={0.59} />)).not.toContain("change-bar-cut");
  });
});

describe("changeBarMax", () => {
  it("leaves a change far past the rest out of the scale, and keeps a merely large one", () => {
    const typical = [0.1, -0.12, 0.15, 0.2, -0.25, 0.3, 0.35, 0.4, 0.45, 0.5];
    expect(changeBarMax([...typical, 8.556])).toBe(0.5);
    expect(changeBarMax([...typical, -0.9])).toBe(0.9);
  });

  it("copes with an empty column and one that is nearly all zeros", () => {
    expect(changeBarMax([])).toBe(0);
    expect(changeBarMax([...Array.from({ length: 20 }, () => 0), 0.4])).toBe(0.4);
  });
});
