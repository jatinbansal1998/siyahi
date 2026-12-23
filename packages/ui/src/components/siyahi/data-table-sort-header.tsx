import type { RowData } from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import { Button } from "@siyahi/ui/components/ui/button";
import {
  DataTableColumnHeader,
  useColumnHeaderContext,
} from "@siyahi/ui/components/registry/niko-table/components/data-table-column-header";
import { registerComponentFeatures } from "@siyahi/ui/components/registry/niko-table/config/feature-detection";
import { useDerivedColumnTitle } from "@siyahi/ui/components/registry/niko-table/hooks/use-derived-column-title";

/**
 * A column header that sorts on one click, largest (or Z) first, as shadcn's
 * data table guide draws it: a ghost button with the direction's arrow. An
 * unsorted column's arrow shows on hover and focus, or faintly on a touchscreen. The
 * column menu takes two clicks for the same. Use it as a column's `header`:
 * `header: () => <DataTableSortHeader />`; the title defaults to `meta.label`. It moves out by the button's padding and
 * edge, 11px, so its name starts where the column's cells do.
 */
export function DataTableSortHeader<TData extends RowData>({ title }: { title?: string | undefined }) {
  const { column } = useColumnHeaderContext<TData, unknown>(true);
  const label = useDerivedColumnTitle(column, column.id, title);
  const sorted = column.getIsSorted();
  const Icon = sorted === "asc" ? ArrowUpIcon : sorted === "desc" ? ArrowDownIcon : ArrowUpDownIcon;
  return (
    <DataTableColumnHeader>
      <Button variant="ghost" size="sm" className="-ml-2.75" onClick={() => column.toggleSorting(sorted !== "desc")}>
        {label}
        <Icon aria-hidden="true" data-slot={sorted ? "sort-icon" : "sort-icon-idle"} />
        {sorted && <span className="sr-only">, sorted {sorted === "asc" ? "ascending" : "descending"}</span>}
      </Button>
    </DataTableColumnHeader>
  );
}

// DataTableRoot turns sorting on only for header components it knows by name.
DataTableSortHeader.displayName = "DataTableSortHeader";
registerComponentFeatures(DataTableSortHeader.displayName, { enableSorting: true });
