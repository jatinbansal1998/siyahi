import type { ReactNode } from "react";
import { cn } from "cn";
import { barFill } from "@siyahi/ui/lib/chart-frame";

export interface DataBarProps {
  value: number;
  /** The value a full bar stands for, usually the column's largest: Math.max(...rows.map((row) => row.value)). */
  max: number;
  /** "sign" draws a gain in --positive and a loss in --negative; by default every bar is --chart-1. */
  tone?: "chart" | "sign" | undefined;
  /** The figure, as the page formats it. */
  children: ReactNode;
  className?: string | undefined;
}

/**
 * A table cell's figure behind a short bar whose length is the figure's share of max, so a column reads as a chart.
 * The bar is a tint inside a full-colour edge, as every bar is. It has a fixed width, so every row draws to the same scale, and sits on the figure's line, so the row
 * keeps its height.
 */
export function DataBar({ value, max, tone = "chart", children, className }: DataBarProps) {
  const share = max > 0 ? Math.min(1, Math.abs(value) / max) : 0;
  const color = tone === "chart" ? "var(--chart-1)" : value < 0 ? "var(--negative)" : "var(--positive)";
  return (
    <div data-slot="data-bar" className={cn("flex items-center gap-2", className)}>
      <div aria-hidden="true" className="h-2 w-16 shrink-0 overflow-hidden bg-muted">
        <div
          data-slot="data-bar-fill"
          className="h-full border"
          style={{ width: `${share * 100}%`, borderColor: color, backgroundColor: barFill(color) }}
        />
      </div>
      <span className="tabular-nums">{children}</span>
    </div>
  );
}
