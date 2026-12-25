// The frame every app page sits in: the sidebar, one bar with the page's name, and the page's column. The Book and
// market-view each wrote their own, with bars of two heights, titles in two places and dates in three.

import {
  Fragment,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AppSidebar, type AppSidebarNavGroup } from "@siyahi/ui/components/registry/sidebar-07/app-sidebar";
import { defaultSidebarOpen } from "@siyahi/ui/components/siyahi/default-sidebar-open";
import { SidebarToggle } from "@siyahi/ui/components/siyahi/sidebar-toggle";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@siyahi/ui/components/ui/breadcrumb";
import { Separator } from "@siyahi/ui/components/ui/separator";
import {
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@siyahi/ui/components/ui/sidebar";
import { AppBarStripSlot } from "@siyahi/ui/lib/app-bar-strip-slot";
import { PageFactsSlot } from "@siyahi/ui/lib/page-facts-slot";

export interface AppShellProps {
  /** The app, at the top of the sidebar. Its mark is square and 32px, and stands alone when the sidebar collapses. */
  brand: { name: string; detail?: string | undefined; mark: ReactNode; href: string };
  navGroups: AppSidebarNavGroup[];
  /** The page's name, in the bar. It is the page's h1. */
  title: string;
  /** "span" where the page opens on a PageHeader, whose title is then the h1. */
  titleAs?: "h1" | "span" | undefined;
  /** The steps above the page, outermost first. A narrow bar leaves them out. */
  trail?: { title: string; href?: string | undefined }[] | undefined;
  /** The bar's controls, at its right: a refresh, a search, a theme switch. Keep them to what fits a phone in one row. */
  actions?: ReactNode;
  /** The page's blocks, stacked 24px apart. A PageFacts among them shows in the bar where it has room. */
  children: ReactNode;
}

const SHORT = "(max-height: 32rem)";

/** A phone held sideways, where even the icon rail costs the page a column. */
function useShortScreen(): boolean {
  return useSyncExternalStore(
    useCallback((notify) => {
      const query = matchMedia(SHORT);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    }, []),
    () => matchMedia(SHORT).matches,
  );
}

/**
 * An app's frame: a sidebar that collapses to icons, a 48px bar that stays put with the page's name, and the page
 * under it. A page's own strip, a `FloatingBar` or `PageToc` with `placement="bar"`, is part of the bar. On a phone
 * held sideways the sidebar hides and the bar scrolls away with the page.
 */
export function AppShell({ brand, navGroups, title, titleAs: Title = "h1", trail, actions, children }: AppShellProps) {
  const short = useShortScreen();
  const [initialOpen] = useState(defaultSidebarOpen);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [strip, setStrip] = useState<HTMLElement | null>(null);
  const insetRef = useRef<HTMLElement | null>(null);
  const barRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const bar = barRef.current;
    const inset = insetRef.current;
    if (!bar || !inset) return;
    const sync = () => {
      inset.style.setProperty("--app-bar-height", `${Math.ceil(bar.getBoundingClientRect().height)}px`);
    };
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);
  const sidebarHeader = useMemo(
    () => (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" render={<a href={brand.href} aria-label={brand.name} />}>
            <span className="grid size-8 shrink-0 place-items-center [&>*]:size-8">{brand.mark}</span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate font-semibold">{brand.name}</span>
              {brand.detail && <span className="truncate text-xs text-muted-foreground">{brand.detail}</span>}
            </span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    ),
    [brand.href, brand.name, brand.detail, brand.mark],
  );
  return (
    <SidebarProvider defaultOpen={initialOpen}>
      <AppSidebar collapsible={short ? "offcanvas" : "icon"} navGroups={navGroups} header={sidebarHeader} />
      {/* min-w-0: as a flex item the inset would grow to its widest content and slide the bar under the sidebar.
          @container: what fits beside an open sidebar goes by this column, never by the window. */}
      <SidebarInset ref={insetRef} className="@container/page min-w-0">
        {/* One sticky box holds the bar and the page's strip. As two, iOS Safari placed each on its own while scrolling,
            and the strip shook against the bar with the page showing between them. */}
        <header
          ref={barRef}
          data-slot="app-bar"
          className="sticky top-0 z-20 shrink-0 bg-background [@media(max-height:32rem)]:static"
        >
          <div className="flex h-12 items-center gap-2 border-b px-4 @2xl/page:px-6">
            <SidebarToggle className="-ml-1.5 shrink-0" />
            <Separator orientation="vertical" className="mr-1 shrink-0 data-vertical:h-4 data-vertical:self-auto" />
            {trail && trail.length > 0 && (
              <Breadcrumb className="hidden shrink-0 @2xl/page:block">
                <BreadcrumbList className="flex-nowrap">
                  {trail.map((step) => (
                    <Fragment key={step.title}>
                      <BreadcrumbItem>
                        {step.href ? <BreadcrumbLink href={step.href}>{step.title}</BreadcrumbLink> : step.title}
                      </BreadcrumbItem>
                      <BreadcrumbSeparator />
                    </Fragment>
                  ))}
                </BreadcrumbList>
              </Breadcrumb>
            )}
            <Title data-slot="app-bar-title" className="min-w-0 truncate text-base font-semibold">
              {title}
            </Title>
            <div
              ref={setSlot}
              data-slot="app-bar-facts"
              className="ml-auto hidden min-w-0 items-center gap-x-4 overflow-hidden text-xs whitespace-nowrap text-muted-foreground @4xl/page:flex [&>*]:truncate"
            />
            {actions && <div className="ml-auto flex shrink-0 items-center gap-2 @4xl/page:ml-2">{actions}</div>}
          </div>
          <div ref={setStrip} data-slot="app-bar-strip" />
        </header>
        {/* isolate: no z-index inside a page, such as a table's pinned column, can paint over the bar. */}
        <div
          data-slot="app-page"
          className="isolate flex min-w-0 flex-1 flex-col gap-6 overflow-x-clip px-4 py-6 @2xl/page:px-6"
        >
          <PageFactsSlot value={slot}>
            <AppBarStripSlot value={strip}>{children}</AppBarStripSlot>
          </PageFactsSlot>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
