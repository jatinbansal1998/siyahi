import { describe, expect, it } from "vite-plus/test";
import { changedBands } from "../app-check/diff.mjs";

/**
 * A picture two pixels wide whose rows are the given greys.
 * @param {number[]} rows
 */
const picture = (rows) => ({ width: 2, height: rows.length, data: Buffer.from(rows.flatMap((v) => Array(8).fill(v))) });
/** @param {number} count @param {number} from */
const page = (count, from = 0) => Array.from({ length: count }, (_, i) => (from + i) % 251);

describe("changedBands", () => {
  it("finds nothing between two pictures of the same page", () => {
    expect(changedBands(picture(page(100)), picture(page(100)))).toEqual([]);
  });

  it("names a block that grew, not the page it pushed down", () => {
    const before = [...page(40), 255, 255, ...page(60, 40)];
    const after = [...page(40), 252, 253, 254, 255, 252, ...page(60, 40)];
    expect(changedBands(picture(before), picture(after))).toEqual([{ before: [40, 42], after: [40, 45] }]);
  });

  it("names a block that was added at the foot", () => {
    expect(changedBands(picture(page(50)), picture([...page(50), 255]))).toEqual([
      { before: [50, 50], after: [50, 51] },
    ]);
  });

  it("keeps two changes far apart on the page as two, and joins two that are close", () => {
    const after = page(200);
    for (const row of [10, 20, 150]) after[row] = 255;
    expect(changedBands(picture(page(200)), picture(after)).map((band) => band.after)).toEqual([
      [10, 21],
      [150, 151],
    ]);
  });
});
