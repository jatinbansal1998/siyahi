import { describe, expect, it } from "vite-plus/test";
import {
  corners,
  dotSizes,
  placeLabels,
  quadrantOf,
  quadrantRects,
  quadrantSplit,
  trailSteps,
  type LabelCandidate,
} from "../src/lib/scatter";

const plot = { x: 0, y: 0, width: 400, height: 300 };
// A fixed 7px a character stands in for the canvas, which happy-dom does not have.
const measure = (text: string) => text.length * 7;
const type = { size: 12, measure };

const dot = (key: string, cx: number, cy: number, r = 5): LabelCandidate => ({ key, text: key, cx, cy, r });

describe("placeLabels", () => {
  it("puts a name right of its dot when there is room", () => {
    expect(placeLabels([dot("Kochi", 100, 100)], plot, 12, type)).toEqual([
      { key: "Kochi", text: "Kochi", x: 111, y: 104 },
    ]);
  });

  it("moves a name left of its dot at the plot's right edge", () => {
    const [label] = placeLabels([dot("Kochi", 395, 100)], plot, 12, type);
    expect(label?.x).toBeLessThan(395);
  });

  it("never lets two names overlap: a crowded dot's name goes elsewhere or is left out", () => {
    // A column of dots 14px apart: one line of type is 16px, so names right of each dot would overlap their neighbours.
    const column = Array.from({ length: 10 }, (_, i) => dot(`Store ${i}`, 200, 60 + i * 14));
    const placed = placeLabels(column, plot, 10, type);
    const boxes = placed.map((l) => ({ x: l.x, y: l.y - 12, right: l.x + measure(l.text), bottom: l.y + 4 }));
    expect(placed.length).toBeGreaterThan(3);
    for (const [i, a] of boxes.entries())
      for (const b of boxes.slice(i + 1))
        expect(a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom).toBe(false);
  });

  it("turns a name away from a trail that would strike it through, but keeps it where every side is crossed", () => {
    const right: [number, number, number, number] = [100, 100, 200, 100];
    const [clear] = placeLabels([dot("Kochi", 100, 100)], plot, 12, type, [], [right]);
    expect(clear?.x).toBeLessThan(100);
    const grid = Array.from({ length: 60 }, (_, i): [number, number, number, number] => [0, i * 5, 400, i * 5]);
    expect(placeLabels([dot("Kochi", 100, 100)], plot, 12, type, [], grid)).toHaveLength(1);
  });

  it("keeps a name off another dot", () => {
    // A dot just right of Kochi takes the right-hand spot, so the name goes left.
    const [label] = placeLabels([dot("Kochi", 100, 100), dot("x", 130, 100)], plot, 1, type);
    expect(label?.x).toBeLessThan(100);
  });

  it("labels the earliest points first, up to the limit", () => {
    const points = [dot("A", 50, 50), dot("B", 50, 150), dot("C", 50, 250)];
    expect(placeLabels(points, plot, 2, type).map((l) => l.key)).toEqual(["A", "B"]);
  });

  it("keeps a name clear of a big neighbour's whole dot, not just a small dot's worth of it", () => {
    // B's 30px dot reaches left to x 130; A's name, right of A from x 59, would run into it there.
    const [label] = placeLabels([dot("Alpha store", 50, 100), dot("B", 160, 100, 30)], plot, 1, type);
    expect(label?.x).toBeLessThan(50);
  });

  it("keeps names off a reserved box, such as a quadrant's name", () => {
    const [label] = placeLabels([dot("Kochi", 100, 100)], plot, 1, type, [{ x: 100, y: 80, width: 200, height: 40 }]);
    expect(label?.x).toBeLessThan(100);
  });
});

describe("dotSizes", () => {
  it("gives a size that is not a positive number the smallest dot, leaving the others as they were", () => {
    const { radiusOf } = dotSizes(
      [{ size: Number.NaN }, { size: Number.POSITIVE_INFINITY }, { size: 100 }, { size: 25 }],
      5,
    );
    expect([Number.NaN, Number.POSITIVE_INFINITY, 100, 25].map((size) => radiusOf({ size }))).toEqual([3, 3, 20, 10]);
  });
});

describe("dotSizes when every size is bad", () => {
  it("draws every dot at the smallest size, not the plain one", () => {
    const { radiusOf, sized } = dotSizes([{ size: 0 }, { size: Number.NaN }, { size: -4 }], 5);
    expect(sized).toBe(true);
    expect([0, Number.NaN, -4].map((size) => radiusOf({ size }))).toEqual([3, 3, 3]);
  });
});

describe("quadrantSplit", () => {
  it("draws no split a log axis cannot place", () => {
    expect(quadrantSplit({ x: 0, y: 0 }, "log", "linear")).toBeUndefined();
    expect(quadrantSplit({ x: 1, y: 0 }, "log", "linear")).toEqual({ x: 1, y: 0 });
    expect(quadrantSplit({ x: 1, y: 0 }, "log", "log")).toBeUndefined();
    expect(quadrantSplit({ x: Number.NaN, y: 0 }, "linear", "linear")).toBeUndefined();
  });
});

describe("corners", () => {
  const names = { topLeft: "Cheaper, selling more", topRight: "Dearer, still selling more" };

  it("keeps each name inside its own quadrant, so the two on one edge never meet", () => {
    const placed = corners(plot, names, { x: 200, y: 150 }, type);
    const [left, right] = placed.map(({ box }) => box);
    expect(left!.x + left!.width).toBeLessThanOrEqual(200);
    expect(right!.x).toBeGreaterThanOrEqual(200);
  });

  it("leaves out a name that will not fit its quadrant in two lines", () => {
    // The split sits 40px from the left edge: "Cheaper, selling more" cannot fit 28px, its neighbour fits.
    expect(corners(plot, names, { x: 40, y: 150 }, type).map(({ key }) => key)).toEqual(["right-top"]);
  });
});

describe("placeLabels with full-name labels near plot edges", () => {
  it("clamps above or below spots inside the plot so long labels near edges still place without overlapping", () => {
    // Near the left edge of a phone-width plot with a neighbour blocking the right spot:
    // centered above/below would spill left of x=0, so clamped above places cleanly inside the plot.
    const narrow = { x: 0, y: 0, width: 260, height: 240 };
    const placed = placeLabels(
      [dot("Consumer Staples", 24, 120), dot("Health Care", 52, 120), dot("Real Estate", 240, 120)],
      narrow,
      12,
      type,
    );
    expect(placed.map(({ key }) => key)).toContain("Consumer Staples");
    for (const label of placed) {
      expect(label.x).toBeGreaterThanOrEqual(0);
      expect(label.x + measure(label.text)).toBeLessThanOrEqual(narrow.width);
    }
  });
});

describe("quadrantOf and quadrantRects", () => {
  it("classifies points into the four quadrants around the split", () => {
    const split = { x: 100, y: 100 };
    expect(quadrantOf({ x: 99, y: 101 }, split)).toBe("topLeft");
    expect(quadrantOf({ x: 100, y: 100 }, split)).toBe("topRight");
    expect(quadrantOf({ x: 99, y: 99 }, split)).toBe("bottomLeft");
    expect(quadrantOf({ x: 101, y: 99 }, split)).toBe("bottomRight");
  });

  it("clamps quadrant wash rectangles inside the plot and skips untoned corners", () => {
    const rects = quadrantRects(
      plot,
      { x: 150, y: 120 },
      { topRight: "positive", bottomLeft: "negative", topLeft: undefined },
    );
    expect(rects).toEqual([
      { quadrant: "topRight", tone: "positive", x: 150, y: 0, width: 250, height: 120 },
      { quadrant: "bottomLeft", tone: "negative", x: 0, y: 120, width: 150, height: 180 },
    ]);
  });
});

describe("trailSteps", () => {
  it("keeps oldest-to-newest steps ending at head and appends head when omitted", () => {
    expect(
      trailSteps({
        x: 102,
        y: 101,
        trail: [
          { x: 100, y: 100, label: "Q1" },
          { x: 102, y: 101, label: "Q2" },
        ],
      }),
    ).toEqual([
      { x: 100, y: 100, label: "Q1" },
      { x: 102, y: 101, label: "Q2" },
    ]);
    expect(trailSteps({ x: 102, y: 101, trail: [{ x: 100, y: 100 }] })).toEqual([
      { x: 100, y: 100 },
      { x: 102, y: 101 },
    ]);
  });

  it("returns empty when there is no multi-point trail or y is null", () => {
    expect(trailSteps({ x: 100, y: null, trail: [{ x: 99, y: 99 }] })).toEqual([]);
    expect(trailSteps({ x: 100, y: 100, trail: [{ x: 100, y: 100 }] })).toEqual([]);
    expect(trailSteps({ x: 100, y: 100, trail: [{ x: Number.NaN, y: 100 }] })).toEqual([]);
  });
});
