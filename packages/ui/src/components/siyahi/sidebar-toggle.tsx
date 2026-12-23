// The button that opens and closes AppSidebar. shadcn's SidebarTrigger draws one icon, named "Toggle Sidebar",
// whatever the sidebar's state, and core is not edited.

import type * as React from "react";
import { Button } from "@siyahi/ui/components/ui/button";
import { useSidebar } from "@siyahi/ui/components/ui/sidebar";
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react";

/** Its icon and name say what a press does: collapse or expand, or open and close the drawer on a phone. */
export function SidebarToggle({ onClick, ...props }: React.ComponentProps<typeof Button>) {
  const { isMobile, open, openMobile, toggleSidebar } = useSidebar();
  const shown = isMobile ? openMobile : open;
  const verb = isMobile ? (shown ? "Close" : "Open") : shown ? "Collapse" : "Expand";
  const Icon = shown ? PanelLeftCloseIcon : PanelLeftOpenIcon;
  return (
    <Button
      data-sidebar="trigger"
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon-sm"
      aria-label={`${verb} sidebar`}
      aria-expanded={shown}
      title={isMobile ? undefined : `${verb} sidebar (Ctrl+B)`}
      onClick={(event) => {
        onClick?.(event);
        toggleSidebar();
      }}
      {...props}
    >
      <Icon />
    </Button>
  );
}
