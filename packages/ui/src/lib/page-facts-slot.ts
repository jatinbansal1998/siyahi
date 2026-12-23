import { createContext } from "react";

/** The place in AppShell's bar where a PageFacts shows, once the bar has drawn. */
export const PageFactsSlot = createContext<HTMLElement | null>(null);
