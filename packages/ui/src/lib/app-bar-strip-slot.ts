import { createContext } from "react";

/** The place under AppShell's bar where a page's control strip shows: null until it has drawn, undefined outside one. */
export const AppBarStripSlot = createContext<HTMLElement | null | undefined>(undefined);
