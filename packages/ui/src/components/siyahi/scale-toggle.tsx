import { useId, useState, type ReactNode } from "react";
import { Switch } from "@siyahi/ui/components/ui/switch";
import type { AxisScale } from "@siyahi/ui/lib/ticks";

/** Why a log scale is off when a value is at or below zero. */
export const LOG_BLOCKED = "Log needs every value above zero";

export interface ScaleToggleProps {
  /** Which scale the switch sets, for a screen reader, such as "Share of book scale". */
  label: string;
  /** The axis' name shown before the switch, for a card with one on each axis. */
  caption?: string | undefined;
  value: AxisScale;
  onValueChange: (scale: AxisScale) => void;
  /** Why log cannot draw this data, such as a value at or below zero: the switch is disabled and this shows beside it. */
  logBlocked?: string | undefined;
}

/**
 * One switch between a chart axis' linear and log scales. It stands at the end of the header's row, apart from the
 * range and view toggles there, which pick what the chart shows rather than how it is drawn.
 */
export function ScaleToggle({ label, caption, value, onValueChange, logBlocked }: ScaleToggleProps) {
  const id = useId();
  return (
    <div data-slot="scale-toggle" className="ms-auto flex flex-wrap items-center gap-x-2 gap-y-1">
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        <Switch
          size="sm"
          checked={value === "log"}
          onCheckedChange={(log) => onValueChange(log ? "log" : "linear")}
          disabled={logBlocked !== undefined}
          aria-describedby={logBlocked ? id : undefined}
        />
        {caption ? `${caption} on log` : "Log scale"}
        <span className="sr-only">for {label}</span>
      </label>
      {/* In view, not a hover title: a phone has no hover, and a disabled switch takes no tap. */}
      {logBlocked && (
        <span id={id} className="text-xs text-muted-foreground">
          {logBlocked}
        </span>
      )}
    </div>
  );
}

export interface AxisScaleOptions extends Omit<ScaleToggleProps, "value" | "onValueChange"> {
  /** The page's scale: the first selection. */
  initial: AxisScale;
  /** Show the switch. */
  toggle: boolean;
}

/**
 * The scale an axis draws on, and its switch when `toggle` is set. The page's scale is the first selection; after
 * that the reader's pick holds. Log falls back to linear while `logBlocked` says why it cannot draw the data.
 */
export function useAxisScale({ initial, toggle, ...rest }: AxisScaleOptions): {
  scale: AxisScale;
  control: ReactNode;
} {
  const [picked, setPicked] = useState(initial);
  const wanted = toggle ? picked : initial;
  const scale = rest.logBlocked ? "linear" : wanted;
  return {
    scale,
    control: toggle ? <ScaleToggle {...rest} value={scale} onValueChange={setPicked} /> : null,
  };
}
