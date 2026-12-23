import { useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PageFactsSlot } from "@siyahi/ui/lib/page-facts-slot";

/**
 * How fresh the page is and what it covers: "as of 31 Oct 2026, 18:02 IST", "Kite and Dhan". One `span` a fact. In an
 * AppShell they sit in the bar where it has room, so the page starts on its answer; in a narrower one they are the
 * line where the page puts them.
 */
export function PageFacts({ children }: { children: ReactNode }) {
  const slot = useContext(PageFactsSlot);
  return (
    <>
      {slot && createPortal(children, slot)}
      <div
        data-slot="page-facts"
        className="-mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground @4xl/page:hidden"
      >
        {children}
      </div>
    </>
  );
}
