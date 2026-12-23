/** An amount that moved from one place to another, such as a broker to an asset class. */
export interface FlowItem {
  from: string;
  to: string;
  /** Rows with the same `from` and `to` add up. A row whose value is not above zero is not drawn. */
  value: number;
}

/** A source on the left or a target on the right, as drawn. */
export interface FlowNode {
  name: string;
  /** Everything that left the source, or reached the target. */
  value: number;
  y: number;
  height: number;
}

/** One source's amount to one target: as thick at both ends, from `y0` on the left to `y1` on the right. */
interface FlowBand extends FlowItem {
  y0: number;
  y1: number;
  height: number;
}

export interface FlowLayout {
  total: number;
  sources: FlowNode[];
  targets: FlowNode[];
  bands: FlowBand[];
}

/**
 * Places both columns, largest first, on one scale, so a pixel is the same amount on either side; the column with
 * fewer gaps is centred. Bands leave a source in its targets' order and reach a target in its sources', so no two of
 * one node's bands cross at it.
 */
export function flowLayout(items: readonly FlowItem[], height: number, gap: number): FlowLayout {
  const flows = new Map<string, Map<string, number>>();
  const reached = new Map<string, number>();
  let total = 0;
  for (const { from, to, value } of items) {
    if (!(value > 0) || !Number.isFinite(value)) continue;
    const out = flows.get(from) ?? new Map<string, number>();
    out.set(to, (out.get(to) ?? 0) + value);
    flows.set(from, out);
    reached.set(to, (reached.get(to) ?? 0) + value);
    total += value;
  }
  const left = [...flows].map(
    ([name, out]) => [name, [...out.values()].reduce((sum, value) => sum + value, 0)] as const,
  );
  const gaps = gap * Math.max(0, Math.max(left.length, reached.size) - 1);
  const scale = total > 0 ? (height - gaps) / total : 0;
  const column = (sums: readonly (readonly [string, number])[]): FlowNode[] => {
    let y = (gaps - gap * (sums.length - 1)) / 2;
    return sums
      .toSorted((a, b) => b[1] - a[1])
      .map(([name, value]) => {
        const node = { name, value, y, height: value * scale };
        y += node.height + gap;
        return node;
      });
  };
  const sources = column(left);
  const targets = column([...reached]);
  const arrival = new Map(targets.map(({ name, y }) => [name, y]));
  const bands = sources.flatMap((source) => {
    let y0 = source.y;
    return targets.flatMap(({ name: to }) => {
      const value = flows.get(source.name)?.get(to);
      if (value === undefined) return [];
      const band = { from: source.name, to, value, y0, y1: arrival.get(to) ?? 0, height: value * scale };
      y0 += band.height;
      arrival.set(to, band.y1 + band.height);
      return [band];
    });
  });
  return { total, sources, targets, bands };
}
