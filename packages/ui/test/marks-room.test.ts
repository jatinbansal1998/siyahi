import { describe, expect, it } from "vite-plus/test";
import { wordsWithRoom } from "../src/lib/marks-room";

/** A mark whose word is 28px wide. */
const at = (x: number | null) => ({ x, width: 28 });

describe("wordsWithRoom", () => {
  it("drops both words of two marks closer than the words, and keeps one that stands clear", () => {
    expect(wordsWithRoom([at(100), at(120), at(300)])).toEqual([false, false, true]);
    expect(wordsWithRoom([at(100), at(134)])).toEqual([true, true]);
  });

  it("takes no room for a mark off the plot", () => {
    expect(wordsWithRoom([at(null), at(0)])).toEqual([true, true]);
  });
});
