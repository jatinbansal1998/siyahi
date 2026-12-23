// Registry: @shadcn/sidebar-07
// Origin: https://ui.shadcn.com/r/styles/base-vega/sidebar-07.json
// Licence: MIT, Copyright (c) 2023 shadcn, https://github.com/shadcn-ui/ui/blob/main/LICENSE.md
// Copied: 2026-10-20, sha256 926e6f27dc8b1f0d87c3576f113877333e7c58a89f72760fba02b2a001de0584
// Siyahi edit: every optional prop also takes undefined (`?: T | undefined`), so a
// page under exactOptionalPropertyTypes can write `prop: cond ? value : undefined`.
// Siyahi edit: memoize NavMain and its drawer close callback so unrelated shell updates do not rebuild sidebar items.
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@siyahi/ui/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@siyahi/ui/components/ui/sidebar"
import { ChevronRightIcon } from "lucide-react"
import { memo, useCallback, useState } from "react"

// Siyahi edit: the group label is a prop instead of the sample "Platform".
// Siyahi edit: every item takes an icon. The sidebar collapses to a strip
// one icon wide, so an item without one showed the first letters of its
// title cut off ("Siya", "Fou") on the catalogue.
export const NavMain = memo(function NavMain({
  items,
  label = "Navigation",
}: {
  label?: string | undefined
  items: {
    title: string
    url: string
    icon: React.ReactNode
    isActive?: boolean | undefined
    // Siyahi edit: a flat item's anchor takes extra props, such as hover
    // handlers that prefetch the view's data.
    linkProps?: Omit<React.ComponentProps<"a">, "href"> | undefined
    // Siyahi edit: a sub-item can be the open page too, marked like a flat item.
    items?: {
      title: string
      url: string
      isActive?: boolean | undefined
    }[] | undefined
  }[]
}) {
  // Siyahi edit: on a phone the sidebar is a drawer, so following a link
  // closes it; upstream left it open over the page it had just opened.
  const { isMobile, setOpenMobile, state, setOpen } = useSidebar()
  const rail = state === "collapsed" && !isMobile
  // Siyahi edit: active routes change after mount; keep Base UI controlled
  // while preserving groups the reader explicitly opened or closed.
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const closeDrawer = useCallback(() => {
    if (isMobile) setOpenMobile(false)
  }, [isMobile, setOpenMobile])
  // Siyahi edit: an item without sub-items is a plain link, so a nav of flat
  // views navigates; upstream made every item a collapsible group. The
  // active one carries aria-current="page" for screen readers.
  return (
    <SidebarGroup>
      {/* Siyahi edit: collapsed to icons, shadcn shifts the hidden label up by -mt-8; keep it from taking hover off the icon above it. */}
      <SidebarGroupLabel className="group-data-[collapsible=icon]:pointer-events-none">{label}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => !item.items?.length ? (
          <SidebarMenuItem key={item.title}>
            <SidebarMenuButton
              isActive={item.isActive}
              tooltip={item.title}
              render={
                <a
                  {...item.linkProps}
                  href={item.url}
                  aria-current={item.isActive ? "page" : undefined}
                />
              }
              onClick={closeDrawer}
            >
              {item.icon}
              <span>{item.title}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ) : (
          <Collapsible
            key={item.title}
            open={expanded[item.title] ?? !!item.isActive}
            // Siyahi edit: the icon strip hides sub-items, so upstream's click there did nothing the reader
            // could see; it now opens the sidebar on the group.
            onOpenChange={open => {
              if (rail) setOpen(true)
              setExpanded(previous => ({ ...previous, [item.title]: rail || open }))
            }}
            className="group/collapsible"
            render={<SidebarMenuItem />}
          >
            {/* Siyahi edit: the group reads as the open page until one of its sub-items does; in the icon strip, which hides them, it always does. */}
            <CollapsibleTrigger
              render={
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={item.isActive && (rail || !item.items?.some(subItem => subItem.isActive))}
                />
              }
            >
              {item.icon}
              <span>{item.title}</span>
              <ChevronRightIcon className="ml-auto transition-transform duration-200 group-data-open/collapsible:rotate-90" />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarMenuSub>
                {item.items?.map((subItem) => (
                  <SidebarMenuSubItem key={subItem.title}>
                    <SidebarMenuSubButton
                      isActive={subItem.isActive}
                      render={
                        <a
                          href={subItem.url}
                          aria-current={subItem.isActive ? "page" : undefined}
                        />
                      }
                      onClick={closeDrawer}
                    >
                      <span>{subItem.title}</span>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                ))}
              </SidebarMenuSub>
            </CollapsibleContent>
          </Collapsible>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
})
