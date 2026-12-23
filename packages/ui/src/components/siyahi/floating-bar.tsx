import { Toolbar } from "@base-ui/react/toolbar";
import { cn } from "cn";
import { Children, isValidElement, type ReactNode } from "react";

export interface FloatingBarRowProps {
  /** What the row's controls set, such as "Horizon" or "View", before them in small mono capitals. */
  label?: ReactNode;
  /** The row's controls: a ToggleGroup, a Select, a Button that opens a Sheet. */
  children: ReactNode;
}

/**
 * One row of a FloatingBar's controls, which scrolls sideways on its own where it does not fit. A page with two kinds
 * of page-wide control (a horizon and a view, a timeframe and an index) gives each a row and a label; the rows stick
 * together as one bar.
 */
export function FloatingBarRow({ label, children }: FloatingBarRowProps) {
  return (
    // The bar is a grid of two columns, labels then controls, so every row's controls start in line whatever its
    // label's length; a row lends its two cells to that grid.
    <div data-slot="floating-bar-row" className="contents">
      {label && (
        <div className="flex items-center justify-between gap-1 pr-1">
          <span
            data-slot="floating-bar-label"
            className="shrink-0 px-2 font-mono text-2xs tracking-wider whitespace-nowrap text-muted-foreground uppercase select-none"
          >
            {label}
          </span>
          <Toolbar.Separator data-slot="floating-bar-separator" className="h-4 w-0 shrink-0 border-l border-border" />
        </div>
      )}
      <div
        data-slot="floating-bar-content"
        // Only the controls scroll sideways, so the label stays to say what they set. The 4px above and below holds
        // a compact toggle's 44px tap area on a touchscreen (siyahi.css), which reaches 4px past its 36px box: left
        // to overflow, it made a row that scrolls sideways scroll up and down too.
        className={cn(
          "flex min-w-0 items-center gap-1 overflow-x-auto overflow-y-hidden py-1",
          !label && "col-span-full",
        )}
      >
        {children}
      </div>
    </div>
  );
}

export interface FloatingBarProps {
  /** Names the toolbar for assistive technology, such as "Page timeframe" or "Dashboard scope". */
  "aria-label": string;
  /** Optional scope or index label shown before the controls, such as "Nifty 50". A bar of rows labels each row instead. */
  label?: ReactNode;
  /** Controls inside the bar, such as a ToggleGroup or Select; or two or more `FloatingBarRow`s, each with its label. */
  children: ReactNode;
  /** Optional id of the region the toolbar controls. */
  "aria-controls"?: string | undefined;
  /**
   * "foot" floats the bar near the foot of the viewport, over the page. "top" docks it as a strip across the head of
   * its container, under the page's tabs: it sticks there as the reader scrolls and covers no block, so use it where
   * the page's charts carry labels at their feet. "foot" by default.
   */
  placement?: "foot" | "top" | undefined;
  /** Layout only, such as `bottom-6`, `fixed inset-x-4 bottom-4`, or `top-12` under a page's own sticky header. */
  className?: string | undefined;
}

/**
 * A sticky control bar for what changes the whole page, such as its scope or timeframe: it floats near the foot of
 * the viewport as the reader scrolls a long page, then settles at the end of its container without covering the last
 * block, or docks across the container's head (`placement="top"`). Its controls sit in one row, or in several
 * `FloatingBarRow`s that stick together.
 */
export function FloatingBar({
  "aria-label": ariaLabel,
  "aria-controls": ariaControls,
  label,
  children,
  placement = "foot",
  className,
}: FloatingBarProps) {
  const rows = Children.toArray(children).some((child) => isValidElement(child) && child.type === FloatingBarRow);
  return (
    <Toolbar.Root
      aria-label={ariaLabel}
      aria-controls={ariaControls}
      data-slot="floating-bar"
      data-placement={placement}
      // Labels take their widest, controls the rest.
      style={{ gridTemplateColumns: "auto minmax(0, 1fr)" }}
      className={cn(
        "sticky z-10 grid max-w-full items-center",
        placement === "top"
          ? "top-0 w-full border-b bg-background py-0.5"
          : "bottom-4 mx-auto w-fit border bg-popover px-1 text-popover-foreground",
        className,
      )}
    >
      {rows ? children : <FloatingBarRow label={label}>{children}</FloatingBarRow>}
    </Toolbar.Root>
  );
}
