// @vitest-environment happy-dom
import { act } from "react";
import type { DetachedWindowAPI } from "happy-dom";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { AppSidebar } from "../src/components/registry/sidebar-07/app-sidebar";
import { defaultSidebarOpen } from "../src/components/siyahi/default-sidebar-open";
import { SidebarToggle } from "../src/components/siyahi/sidebar-toggle";
import { SidebarProvider } from "../src/components/ui/sidebar";
import { mount } from "./render";

const { happyDOM } = window as unknown as { happyDOM: DetachedWindowAPI };

const nav = [
  {
    title: "Gold",
    url: "#/gold",
    icon: <svg />,
    isActive: true,
    items: [{ title: "Trend", url: "#/gold/trend", isActive: true }],
  },
  { title: "Silver", url: "#/silver", icon: <svg />, items: [{ title: "Breakout", url: "#/silver/breakout" }] },
];
const shell = (open: boolean) => (
  <SidebarProvider defaultOpen={open}>
    <SidebarToggle />
    <AppSidebar navMain={nav} />
  </SidebarProvider>
);
const toggle = () => document.querySelector<HTMLElement>('[data-sidebar="trigger"]')!;
const group = (at: number) => document.querySelectorAll<HTMLElement>('[data-slot="collapsible-trigger"]')[at]!;
const state = () => document.querySelector('[data-slot="sidebar"][data-state]')?.getAttribute("data-state");
const press = (element: HTMLElement) => act(async () => element.click());

afterEach(() => {
  document.cookie = "sidebar_state=; max-age=0; path=/";
  happyDOM.setViewport({ width: 1024, height: 768 });
});

describe("SidebarToggle", () => {
  it("names and draws what a press does, either way", async () => {
    await mount(shell(true));
    expect(toggle().getAttribute("aria-label")).toBe("Collapse sidebar");
    const drawn = toggle().innerHTML;
    await press(toggle());
    expect(state()).toBe("collapsed");
    expect(toggle().getAttribute("aria-label")).toBe("Expand sidebar");
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(toggle().innerHTML).not.toBe(drawn);
  });

  it("speaks of the drawer on a phone, whatever the sidebar's saved state", async () => {
    happyDOM.setViewport({ width: 390, height: 844 });
    await mount(shell(true));
    expect(toggle().getAttribute("aria-label")).toBe("Open sidebar");
    await press(toggle());
    expect(toggle().getAttribute("aria-label")).toBe("Close sidebar");
  });
});

describe("AppSidebar collapsed to icons", () => {
  it("marks the group that holds the open page, whose own link is hidden", async () => {
    await mount(shell(false));
    expect(group(0).hasAttribute("data-active")).toBe(true);
    expect(group(1).hasAttribute("data-active")).toBe(false);
  });

  it("opens on a group when its icon is pressed, one already expanded included", async () => {
    for (const at of [0, 1]) {
      await mount(shell(false));
      await press(group(at));
      expect(state()).toBe("expanded");
      expect(group(at).getAttribute("aria-expanded")).toBe("true");
    }
  });
});

describe("defaultSidebarOpen", () => {
  it.each([true, false])("keeps the reader's own choice, %s", (choice) => {
    document.cookie = `sidebar_state=${choice}; path=/`;
    expect(defaultSidebarOpen()).toBe(choice);
  });
});
