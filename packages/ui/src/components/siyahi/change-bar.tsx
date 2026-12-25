import { cn } from "cn";
import { Delta, type DeltaProps } from "@siyahi/ui/components/siyahi/delta";
import { barFill } from "@siyahi/ui/lib/chart-frame";

export interface ChangeBarProps {
  /** The signed change, as Delta takes it. */
  value: number;
  /** The change that fills the bar: changeBarMax of the column. A larger one fills it too, with a cut through its end. */
  max: number;
  /**
   * Draws the bar from a centre line, losses leftward and gains rightward. Pass it when the column holds both signs:
   * rows.some((row) => row.change < 0) && rows.some((row) => row.change > 0).
   */
  diverging?: boolean | undefined;
  format?: DeltaProps["format"] | undefined;
  /** Whether a rise is good news, the default, or bad, as for costs or debt: "bad" swaps the colours. */
  rise?: DeltaProps["rise"] | undefined;
  className?: string | undefined;
}

/** How many times the column's ninetieth percentile a change must pass to be left out of its scale. */
const OUTLIER = 3;

/**
 * The scale a column of ChangeBars shares: its largest change by size, leaving out the odd one far past the rest. One
 * stock up 855% would otherwise set the scale and shrink every other bar to a speck.
 */
export function changeBarMax(values: readonly number[]): number {
  const sizes = values
    .filter(Number.isFinite)
    .map(Math.abs)
    .toSorted((a, b) => a - b);
  const typical = sizes[Math.floor((sizes.length - 1) * 0.9)] ?? 0;
  // A column where nine in ten are zero has no typical size to judge by.
  return typical > 0 ? (sizes.findLast((size) => size <= typical * OUTLIER) ?? 0) : (sizes.at(-1) ?? 0);
}

/**
 * A table cell's change as a bar beside its Delta: the bar's length is the change's size against the column's, so the
 * rows rank by eye, and its side and colour are the change's. The bars start at the cell's left edge, so they line up
 * down the column, and the figure keeps the row's own line.
 */
export function ChangeBar({ value, max, diverging = false, format, rise = "good", className }: ChangeBarProps) {
  const size = Math.abs(value);
  const share = max > 0 ? Math.min(1, size / max) : 0;
  const side = diverging && value < 0 ? "right" : "left";
  const color = value > 0 === (rise === "good") ? "var(--positive)" : "var(--negative)";
  return (
    <div data-slot="change-bar" className={cn("flex w-full items-center justify-between gap-2", className)}>
      <div aria-hidden="true" className="relative h-2 w-8 shrink-0 sm:w-12">
        {/* Under a hundredth of the scale the figure reads 0.0%, and a sliver beside it would say otherwise. */}
        {share > 0.01 && (
          <div
            data-slot="change-bar-fill"
            className="absolute inset-y-0 border"
            style={{
              [side]: diverging ? "50%" : 0,
              width: `${share * (diverging ? 50 : 100)}%`,
              borderColor: color,
              backgroundColor: barFill(color),
            }}
          >
            {size > max && (
              <div
                data-slot="change-bar-cut"
                className={cn(
                  "absolute -inset-y-0.5 w-0.75 -skew-x-20 bg-card",
                  side === "left" ? "right-1" : "left-1",
                )}
              />
            )}
          </div>
        )}
        {diverging && <div className="absolute -inset-y-0.5 left-1/2 w-px -translate-x-1/2 bg-muted-foreground" />}
      </div>
      <Delta value={value} format={format} rise={rise} className="font-medium" />
    </div>
  );
}
