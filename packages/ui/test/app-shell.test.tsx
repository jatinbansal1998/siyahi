// @vitest-environment happy-dom
import type { DetachedWindowAPI } from "happy-dom";
import { act } from "react";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { AppShell } from "../src/components/siyahi/app-shell";
import { FloatingBar } from "../src/components/siyahi/floating-bar";
import { PageFacts } from "../src/components/siyahi/page-facts";
import { PageToc } from "../src/components/siyahi/page-toc";
import { PageIntro } from "../src/components/siyahi/page-intro";
import { mount } from "./render";

const { happyDOM } = window as unknown as { happyDOM: DetachedWindowAPI };
afterEach(() => happyDOM.setViewport({ width: 1024, height: 768 }));

const frame = (titleAs?: "span") => (
  <AppShell
    brand={{ name: "The Book", mark: <svg />, href: "#/" }}
    navGroups={[{ label: "Views", items: [{ title: "Holdings", url: "#/holdings", icon: <svg /> }] }]}
    trail={[{ title: "Portfolio", href: "#/portfolio" }]}
    title="Holdings"
    titleAs={titleAs}
    actions={<button type="button">Refresh</button>}
  >
    <PageFacts>
      <span>as of 31 Oct 2026</span>
    </PageFacts>
  </AppShell>
);
const guide = () => document.querySelector<HTMLElement>("button");
const bar = () => document.querySelector('[data-slot="app-bar"]')!;

describe("AppShell", () => {
  it("names the page once, as its h1, unless the page brings a masthead", async () => {
    await mount(frame());
    expect([...document.querySelectorAll("h1")].map((h) => h.textContent)).toEqual(["Holdings"]);
    await mount(frame("span"));
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(document.querySelectorAll('[data-slot="app-bar"]')[1]?.textContent).toContain("Holdings");
  });

  it("puts a page's facts in the bar and keeps them on the page, for a bar with no room", async () => {
    await mount(frame());
    expect(bar().querySelector('[data-slot="app-bar-facts"]')?.textContent).toBe("as of 31 Oct 2026");
    expect(document.querySelector('[data-slot="page-facts"]')?.textContent).toBe("as of 31 Oct 2026");
  });

  it("draws a page's strip once, inside the bar, so the two can't move apart", async () => {
    await mount(
      <AppShell brand={{ name: "The Book", mark: <svg />, href: "#/" }} navGroups={[]} title="Holdings">
        <FloatingBar placement="bar" aria-label="Horizon">
          <span>1Y</span>
        </FloatingBar>
      </AppShell>,
    );
    const strips = document.querySelectorAll('[data-slot="floating-bar"]');
    expect(strips).toHaveLength(1);
    expect(strips[0]?.closest('[data-slot="app-bar"]')).not.toBeNull();
    // The bar sticks; a strip that stuck too would be a second box for Safari to move on its own.
    expect(strips[0]?.className).not.toContain("sticky");
  });

  it("draws a page's index inside the bar, and where it stands outside an AppShell", async () => {
    const toc = <PageToc items={[{ id: "worth", title: "Worth" }]} placement="bar" />;
    await mount(
      <AppShell brand={{ name: "The Book", mark: <svg />, href: "#/" }} navGroups={[]} title="Holdings">
        {toc}
      </AppShell>,
    );
    const index = document.querySelectorAll('[data-slot="page-toc"]');
    expect(index).toHaveLength(1);
    expect(index[0]?.closest('[data-slot="app-bar"]')).not.toBeNull();
    expect(index[0]?.className).not.toContain("sticky");
    document.body.replaceChildren();
    await mount(toc);
    const alone = document.querySelector('[data-slot="page-toc"]');
    expect(alone?.closest('[data-slot="app-bar"]')).toBeNull();
    expect(alone?.className).toContain("sticky");
  });

  it("names the app's link when the collapsed sidebar shows its mark alone", async () => {
    await mount(frame());
    expect(document.querySelector('[data-slot="sidebar-header"] a')?.getAttribute("aria-label")).toBe("The Book");
  });
});

describe("PageIntro", () => {
  it("opens the page's terms on request, and offers no guide without any", async () => {
    await mount(<PageIntro lead="What you own" terms={[{ label: "LTP", meaning: "Last traded price" }]} />);
    expect(document.body.textContent).not.toContain("Last traded price");
    await act(async () => guide()?.click());
    expect(document.body.textContent).toContain("Last traded price");
    document.body.replaceChildren();
    await mount(<PageIntro lead="What you own" />);
    expect(guide()).toBeNull();
  });
});
