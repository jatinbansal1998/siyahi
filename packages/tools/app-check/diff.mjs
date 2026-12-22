// @ts-check
/**
 * A picture as pngjs decodes it: four bytes a pixel, row by row.
 * @typedef {{ width: number, height: number, data: Buffer }} Picture
 */
/**
 * Rows `from` up to `to` of the old picture, drawn as rows `from` up to `to` of the new one.
 * @typedef {{ before: [from: number, to: number], after: [from: number, to: number] }} Band
 */

/** Changed rows this near each other are one band: a card's title and its first line, not two findings. */
const JOIN = 24;

/**
 * Where two pictures of one page differ, as bands of rows; none when they are the same.
 *
 * A block that grows pushes everything under it down, so comparing row 900 with row 900 would call the rest of the
 * page changed. When the heights differ, the rows that match from the top and from the bottom are set aside, and the
 * one band left between them holds the change.
 * @param {Picture} before
 * @param {Picture} after
 * @returns {Band[]}
 */
export function changedBands(before, after) {
  if (before.width !== after.width) return [{ before: [0, before.height], after: [0, after.height] }];
  const stride = before.width * 4;
  /** @param {number} a @param {number} b */
  const same = (a, b) =>
    before.data.compare(after.data, b * stride, (b + 1) * stride, a * stride, (a + 1) * stride) === 0;

  if (before.height !== after.height) {
    const shorter = Math.min(before.height, after.height);
    let top = 0;
    while (top < shorter && same(top, top)) top++;
    let foot = 0;
    while (foot < shorter - top && same(before.height - 1 - foot, after.height - 1 - foot)) foot++;
    return [{ before: [top, before.height - foot], after: [top, after.height - foot] }];
  }

  /** @type {[number, number][]} */
  const runs = [];
  for (let row = 0; row < before.height; row++) {
    if (same(row, row)) continue;
    const last = runs.at(-1);
    if (last && row - last[1] <= JOIN) last[1] = row + 1;
    else runs.push([row, row + 1]);
  }
  return runs.map((run) => ({ before: run, after: run }));
}
