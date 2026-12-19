import { Toolbar } from "@base-ui/react/toolbar";
import { cn } from "cn";
import type { ReactNode } from "react";

export interface FloatingBarProps {
  /** Names the toolbar for assistive technology, such as "Page timeframe" or "Dashboard scope". */
  "aria-label": string;
  /** Optional scope or index label shown before the controls, such as "Nifty 50". */
  label?: ReactNode;
  /** Controls inside the bar, such as a ToggleGroup or Select. */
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
 * block, or docks across the container's head (`placement="top"`).
 */
export function FloatingBar({
  "aria-label": ariaLabel,
  "aria-controls": ariaControls,
  label,
  children,
  placement = "foot",
  className,
}: FloatingBarProps) {
  return (
    <Toolbar.Root
      aria-label={ariaLabel}
      aria-controls={ariaControls}
      data-slot="floating-bar"
      data-placement={placement}
      className={cn(
        "sticky z-10 flex max-w-full items-center",
        placement === "top"
          ? "top-0 w-full border-b bg-background py-1.5"
          : "bottom-4 mx-auto w-fit border bg-popover p-1 text-popover-foreground",
        className,
      )}
    >
      <div data-slot="floating-bar-content" className="flex min-w-0 items-center gap-1 overflow-x-auto">
        {label && (
          <>
            <span
              data-slot="floating-bar-label"
              className="shrink-0 px-2 font-mono text-2xs tracking-wider whitespace-nowrap text-muted-foreground uppercase select-none"
            >
              {label}
            </span>
            <Toolbar.Separator data-slot="floating-bar-separator" className="h-4 w-0 shrink-0 border-l border-border" />
          </>
        )}
        {children}
      </div>
    </Toolbar.Root>
  );
}
