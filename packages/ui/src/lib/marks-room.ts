/** The least room between two marks' words, in pixels. */
const GAP = 6;

/**
 * Whether each mark's word stands clear of every other's, by where the marks sit across the plot (null off it) and
 * how wide their words are. Of two too close, neither does: one word of a pair would read as naming both.
 */
export function wordsWithRoom(marks: readonly { x: number | null; width: number }[]): boolean[] {
  return marks.map((mark, i) =>
    marks.every(
      (other, j) =>
        j === i ||
        mark.x === null ||
        other.x === null ||
        Math.abs(mark.x - other.x) >= (mark.width + other.width) / 2 + GAP,
    ),
  );
}
