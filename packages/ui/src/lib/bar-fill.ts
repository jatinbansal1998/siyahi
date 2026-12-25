/**
 * A bar's fill: the theme's `--bar-tint` of its colour, inside a 1px edge of the full colour the bar is drawn with. A
 * selection dims the bars it leaves out to `--bar-dim-tint`; their edges stay, so they keep 3:1 against the card.
 *
 * Kept in a zero-dependency module so table/KPI bar components (`DataBar`, `ChangeBar`, `DistributionBar`) do not
 * pull Recharts into pages without charts.
 */
export function barFill(color: string, dim = false): string {
  return `color-mix(in oklab, ${color} ${dim ? "var(--bar-dim-tint)" : "var(--bar-tint)"}, var(--card))`;
}
