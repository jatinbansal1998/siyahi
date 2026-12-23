import { cn } from "cn";
import { ChevronRightIcon } from "lucide-react";
import { useContext, useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { AppBarStripSlot } from "@siyahi/ui/lib/app-bar-strip-slot";

export interface PageTocItem {
  /** The `id` of the PageSection it jumps to. */
  id: string;
  title: string;
}

export interface PageTocProps {
  items: PageTocItem[];
  /** Names the navigation for screen readers. */
  label?: string | undefined;
  /**
   * "top" sticks the index at the head of the window or its scroll box, from where the page puts it. "bar" makes it
   * part of an AppShell's bar, there from the top of the page; outside an AppShell it is "top". "top" by default.
   */
  placement?: "top" | "bar" | undefined;
  /** Layout only, such as `md:hidden` where a sidebar lists the same sections. */
  className?: string | undefined;
}

const scrollBehavior = (): ScrollBehavior =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

/**
 * A long page's sections as one sticky "On this page" index. It stays at the top while the reader scrolls,
 * underlines the section in view in the link colour, and scrolls sideways on a phone with the current link kept
 * in sight.
 */
export function PageToc({ items, label = "On this page", placement = "top", className }: PageTocProps) {
  const slot = useContext(AppBarStripSlot);
  const inBar = placement === "bar" && slot !== undefined;
  const nav = useRef<HTMLElement>(null);
  const active = useActiveSection(items, nav);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const link = strip.current?.querySelector<HTMLElement>(`a[href="#${CSS.escape(active ?? "")}"]`);
    const box = strip.current;
    if (!link || !box) return;
    // Scroll the strip only; scrollIntoView would also move the page.
    const left = link.offsetLeft - box.clientWidth / 2 + link.offsetWidth / 2;
    box.scrollTo({ left, behavior: scrollBehavior() });
  }, [active]);
  const index = (
    <nav
      ref={nav}
      aria-label={label}
      data-slot="page-toc"
      className={cn(
        "border-b",
        // In the app's bar it does not stick: the bar does.
        inBar ? "px-4 @2xl/page:px-6" : "sticky top-0 z-10 -mx-4 bg-background px-4 sm:mx-0 sm:px-0",
        className,
      )}
    >
      {/* An index, not tabs: a visible label and plain links, the current one underlined, since every section
          stays on the page. The label is set as a small-caps eyebrow with a chevron, so it reads as the heading of
          the links after it; in link type it looked like one more link and drew taps. */}
      {/* The right edge fades, so a link cut off at a phone's edge reads as more to scroll, not as broken. */}
      <div ref={strip} className="flex items-baseline gap-x-4 overflow-x-auto py-2.5 mask-r-from-90% sm:mask-none">
        <span
          aria-hidden
          className="flex shrink-0 cursor-default items-center gap-1 self-center text-2xs font-medium tracking-wider text-muted-foreground uppercase select-none"
        >
          {label}
          <ChevronRightIcon className="size-3.5" />
        </span>
        {items.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            aria-current={item.id === active ? "location" : undefined}
            onClick={(event) => {
              // Hash routers own the URL hash; jump without changing it.
              event.preventDefault();
              document.getElementById(item.id)?.scrollIntoView({ behavior: scrollBehavior() });
            }}
            className="shrink-0 text-sm whitespace-nowrap text-muted-foreground decoration-2 underline-offset-6 transition-colors hover:text-foreground hover:underline hover:decoration-border aria-[current=location]:font-medium aria-[current=location]:text-link aria-[current=location]:underline aria-[current=location]:decoration-current"
          >
            {item.title}
          </a>
        ))}
      </div>
    </nav>
  );
  if (!inBar) return index;
  return slot && createPortal(index, slot);
}

// The last section the reader has scrolled to: the one they are in. A fixed band of the viewport would lag behind
// the sticky strip and mark the section above it.
function useActiveSection(items: PageTocItem[], strip: RefObject<HTMLElement | null>): string | undefined {
  const [active, setActive] = useState(items[0]?.id);
  // Callers pass a fresh array each render; listen again only when the sections change.
  const ids = items.map((item) => item.id).join(" ");
  useEffect(() => {
    const sections = ids.split(" ").flatMap((id) => document.getElementById(id) ?? []);
    if (sections.length === 0) return;
    let margins = sections.map((section) => Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0);
    let frame = 0;
    const update = () => {
      frame = 0;
      const stripBottom = strip.current?.getBoundingClientRect().bottom ?? 0;
      const threshold = innerHeight * 0.3;
      let current = sections[0]!;
      for (let i = 0; i < sections.length; i += 1) {
        const section = sections[i]!;
        // The reading line: a third of the way down the window, never above the strip or a jump's stopping point.
        const line = Math.max(stripBottom, margins[i] ?? 0, threshold);
        if (section.getBoundingClientRect().top <= line + 1) current = section;
      }
      setActive((previous) => (previous === current.id ? previous : current.id));
    };
    const onScroll = (event: Event) => {
      const target = event.target;
      // Ignore scroll events from unrelated nested scrollers (tables, sidebars, menus) that do not contain the sections.
      if (
        target instanceof Node &&
        target !== document &&
        target !== document.documentElement &&
        target !== document.body &&
        !target.contains(sections[0]!)
      ) {
        return;
      }
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onResize = () => {
      margins = sections.map((section) => Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0);
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true, capture: true });
    addEventListener("resize", onResize, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      removeEventListener("scroll", onScroll, { capture: true });
      removeEventListener("resize", onResize);
    };
  }, [ids, strip]);
  return active;
}
