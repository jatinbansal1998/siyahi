import { AppShell, type AppSidebarNavGroup } from "@siyahi/ui";
import type { ReactNode } from "react";

export interface ShellProps {
  nav: AppSidebarNavGroup["items"];
  /** Where the page sits, outermost first, the page itself last. */
  trail: { title: string; href: string }[];
  /** Sits at the bar's end, such as the catalogue search. */
  actions: ReactNode;
  children: ReactNode;
}

/** The catalogue in an AppShell. Its pages open on a PageHeader, so the bar's title is not the h1. */
export function Shell({ nav, trail, actions, children }: ShellProps) {
  return (
    <AppShell
      brand={{
        name: "Siyahi",
        detail: "@siyahi/ui catalogue",
        mark: <img src="/icon.svg" alt="" className="bg-sidebar-accent p-1.5" />,
        href: "#/",
      }}
      navGroups={[{ label: "Catalogue", items: nav }]}
      trail={trail.slice(0, -1)}
      title={trail.at(-1)?.title ?? "Siyahi"}
      titleAs="span"
      actions={actions}
    >
      <div className="flex w-full max-w-screen-2xl flex-col gap-6">{children}</div>
    </AppShell>
  );
}
