// @vitest-environment happy-dom
import { AppSidebar, SidebarProvider, SidebarTrigger, type AppSidebarNavGroup } from "@siyahi/ui";
import type { DetachedWindowAPI } from "happy-dom";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { ChartAreaIcon } from "lucide-react";
import AppSidebarExample from "../src/examples/app-sidebar";
import AppSidebarGroupsExample from "../src/examples/app-sidebar-groups";

declare global {
  // happy-dom's control API, present under the happy-dom environment.
  interface Window {
    happyDOM: DetachedWindowAPI;
  }
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const roots: Root[] = [];

async function render(ui: ReactNode): Promise<void> {
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  roots.push(root);
  await act(async () => root.render(ui));
}

async function click(selector: string): Promise<void> {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`nothing matches ${selector}`);
  await act(async () => element.click());
}

/** Renders AppSidebar with a trigger, as an app shell does. */
const shell = (navMain: Parameters<typeof AppSidebar>[0]["navMain"]) => (
  <SidebarProvider>
    <SidebarTrigger />
    <AppSidebar navMain={navMain} />
  </SidebarProvider>
);

const drawerOpen = () => document.querySelector('[data-slot="sidebar"][data-mobile="true"]')?.hasAttribute("data-open");

afterEach(async () => {
  await act(async () => roots.splice(0).forEach((root) => root.unmount()));
  document.body.replaceChildren();
  window.happyDOM.setViewport({ width: 1024, height: 768 });
});

const groupedNav = (isActive: boolean) => [
  {
    title: "Data",
    url: "#/data",
    icon: <ChartAreaIcon />,
    isActive,
    items: [{ title: "Tables", url: "#/data/data-table" }],
  },
];

const subNav = (sub: boolean) => [
  { ...groupedNav(true)[0]!, items: [{ title: "Tables", url: "#/data/data-table", isActive: sub }] },
];
const groupActive = () => document.querySelector('[data-slot="collapsible-trigger"]')?.hasAttribute("data-active");

describe("AppSidebar with flat items", () => {
  it("updates active navigation groups without changing an uncontrolled default", async () => {
    await render(shell(groupedNav(false)));
    const originalError = console.error;
    const errors: unknown[][] = [];
    console.error = (...args: unknown[]) => {
      errors.push(args);
    };
    try {
      await act(async () => roots.at(-1)?.render(shell(groupedNav(true))));
      const trigger = document.querySelector('[data-slot="collapsible-trigger"]');
      expect(trigger?.getAttribute("aria-expanded")).toBe("true");
      expect(errors.some(([message]) => String(message).includes("default open state"))).toBe(false);
    } finally {
      console.error = originalError;
    }
  });

  it("marks an open sub-item, and its group only while none is", async () => {
    await render(shell(subNav(false)));
    expect(groupActive()).toBe(true);
    await act(async () => roots.at(-1)?.render(shell(subNav(true))));
    const sub = document.querySelector('a[href="#/data/data-table"]');
    expect(sub?.getAttribute("aria-current")).toBe("page");
    expect(sub?.hasAttribute("data-active")).toBe(true);
    expect(groupActive()).toBe(false);
  });

  it("renders an item without sub-items as a link to its view", async () => {
    await render(<AppSidebarExample />);
    expect(document.querySelector('a[href="#/data"]')?.getAttribute("data-slot")).toBe("sidebar-menu-button");
  });

  it("marks the active item and no other, for eyes and screen readers", async () => {
    await render(<AppSidebarExample />);
    const active = document.querySelector('a[href="#/blocks"]');
    const other = document.querySelector('a[href="#/data"]');
    expect(active?.hasAttribute("data-active")).toBe(true);
    expect(active?.getAttribute("aria-current")).toBe("page");
    expect(other?.hasAttribute("data-active")).toBe(false);
    expect(other?.hasAttribute("aria-current")).toBe(false);
  });

  it("spreads an item's linkProps onto its anchor, handlers included", async () => {
    let prefetchCalls = 0;
    const prefetch = () => {
      prefetchCalls += 1;
    };
    await render(
      shell([
        {
          title: "Data",
          url: "#/data",
          icon: <ChartAreaIcon />,
          linkProps: { target: "_blank", onMouseEnter: prefetch },
        },
      ]),
    );
    const anchor = document.querySelector('a[href="#/data"]');
    expect(anchor?.getAttribute("target")).toBe("_blank");
    await act(async () => anchor?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })));
    expect(prefetchCalls).toBe(1);
  });

  it("closes the phone drawer when a flat link is followed", async () => {
    window.happyDOM.setViewport({ width: 390, height: 844 });
    await render(shell([{ title: "Data", url: "#/data", icon: <ChartAreaIcon /> }]));
    await click('[data-sidebar="trigger"]');
    expect(drawerOpen()).toBe(true);
    await click('[data-mobile="true"] a[href="#/data"]');
    expect(drawerOpen()).not.toBe(true);
  });

  it("closes the phone drawer when a sub-item link is followed", async () => {
    window.happyDOM.setViewport({ width: 390, height: 844 });
    await render(
      shell([
        {
          title: "Data",
          url: "#/data",
          icon: <ChartAreaIcon />,
          isActive: true,
          items: [{ title: "Charts", url: "#/data/charts" }],
        },
      ]),
    );
    await click('[data-sidebar="trigger"]');
    expect(drawerOpen()).toBe(true);
    await click('[data-mobile="true"] a[href="#/data/charts"]');
    expect(drawerOpen()).not.toBe(true);
  });

  it("renders multiple titled navigation groups and separates them when collapsed to icons", async () => {
    const groups: AppSidebarNavGroup[] = [
      { label: "Market view", items: [{ title: "Flows", url: "#/flows", icon: <ChartAreaIcon /> }] },
      {
        label: "Paper trading",
        items: [{ title: "Strategies", url: "#/strategies", icon: <ChartAreaIcon />, isActive: true }],
      },
    ];
    await render(
      <SidebarProvider defaultOpen={false}>
        <AppSidebar navGroups={groups} />
      </SidebarProvider>,
    );
    const labels = [...document.querySelectorAll('[data-slot="sidebar-group-label"]')].map((el) => el.textContent);
    expect(labels).toEqual(["Market view", "Paper trading"]);
    const separators = document.querySelectorAll('[data-slot="sidebar-separator"]');
    expect(separators).toHaveLength(1);
    expect(separators[0]?.className).toContain("group-data-[collapsible=icon]:block");
    expect(document.querySelector('a[href="#/strategies"]')?.getAttribute("aria-current")).toBe("page");
  });

  it("renders the grouped sidebar example with both sections and active view", async () => {
    await render(<AppSidebarGroupsExample />);
    const labels = [...document.querySelectorAll('[data-slot="sidebar-group-label"]')].map((el) => el.textContent);
    expect(labels).toEqual(["Market view", "Paper trading"]);
    expect(document.querySelector('a[href="#/desk/strategies"]')?.getAttribute("aria-current")).toBe("page");
  });
});
