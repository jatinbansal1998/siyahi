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
  /** Layout only, such as `bottom-6` or `fixed inset-x-4 bottom-4`. */
  className?: string | undefined;
}

/**
 * A sticky control bar that floats near the foot of the viewport as the reader scrolls a long page, then settles at
 * the end of its container without covering the last block. Put page-wide scope or timeframe controls inside it.
 */
export function FloatingBar({
  "aria-label": ariaLabel,
  "aria-controls": ariaControls,
  label,
  children,
  className,
}: FloatingBarProps) {
  return (
    <Toolbar.Root
      aria-label={ariaLabel}
      aria-controls={ariaControls}
      data-slot="floating-bar"
      className={cn(
        "sticky bottom-4 z-10 mx-auto flex w-fit max-w-full items-center border bg-popover p-1 text-popover-foreground",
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
