import { AppSidebar, SidebarProvider, type AppSidebarNavGroup } from "@siyahi/ui";
import {
  ActivityIcon,
  ArrowLeftRightIcon,
  ChartCandlestickIcon,
  ClipboardListIcon,
  CompassIcon,
  LayersIcon,
  TrendingUpIcon,
} from "lucide-react";

const groups: AppSidebarNavGroup[] = [
  {
    label: "Market view",
    items: [
      { title: "Flows", url: "#/market/flows", icon: <ArrowLeftRightIcon /> },
      {
        title: "Waves and macro",
        url: "#/market/waves",
        icon: <CompassIcon />,
        items: [
          { title: "Elliott waves", url: "#/market/waves/elliott" },
          { title: "Gold trend", url: "#/market/waves/gold" },
        ],
      },
      { title: "Instruments", url: "#/market/instruments", icon: <ChartCandlestickIcon /> },
    ],
  },
  {
    label: "Paper trading",
    items: [
      { title: "Strategies", url: "#/desk/strategies", icon: <TrendingUpIcon />, isActive: true },
      { title: "Positions", url: "#/desk/positions", icon: <LayersIcon /> },
      { title: "Order ledger", url: "#/desk/ledger", icon: <ClipboardListIcon /> },
      { title: "Execution health", url: "#/desk/health", icon: <ActivityIcon /> },
    ],
  },
];

export default function AppSidebarGroupsExample() {
  return (
    <SidebarProvider className="min-h-0">
      <div className="flex overflow-hidden rounded-lg border">
        <AppSidebar collapsible="none" navGroups={groups} />
      </div>
    </SidebarProvider>
  );
}
