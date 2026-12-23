// Registry: @niko-table/data-table-core
// Origin: https://niko-table.com/r/data-table-core.json
// Licence: MIT, Copyright (c) 2025 Semir N., original work (c) 2025 WebDevSimplified, https://github.com/Semkoo/niko-table-registry/blob/main/LICENSE
// Copied: 2026-10-20, sha256 a851475f9a0568fe354a34b6e33a2538e436e24bdc25b75323ba589d8af81476
// Siyahi edit: hoist column/filterFn/globalFilterFn resolution out of the per-row loop.
import type { RowData } from "@tanstack/react-table"
import type { DataTableInstance, DataTableRow } from "../types"

const NOOP_META = () => {}

/**
 * Get filtered rows excluding a specific column's filter.
 * This is useful when generating options for a column - we want to see
 * options that exist in the filtered dataset (from other filters) but
 * not be limited by the current column's own filter.
 */
export function getFilteredRowsExcludingColumn<TData extends RowData>(
  table: DataTableInstance<TData>,
  coreRows: DataTableRow<TData>[],
  excludeColumnId: string,
  columnFilters: Array<{ id: string; value: unknown }>,
  globalFilter: unknown,
): DataTableRow<TData>[] {
  // Filter out the current column's filter
  const otherFilters = columnFilters.filter(
    filter => filter.id !== excludeColumnId,
  )

  // If no filters to apply (excluding the current column), return core rows
  if (otherFilters.length === 0 && !globalFilter) {
    return coreRows
  }

  // Set of real column ids (leaf columns, including hidden accessor columns).
  // `columnFilters` can carry filter ids that have no matching client column
  // (for example a filter resolved entirely server-side). Those are skipped
  // below — checking membership here avoids TanStack's `table.getColumn` dev
  // warning ("Column with id 'x' does not exist") that fires before the
  // `!column` guard would catch it.
  const columnIds = new Set(table.getAllLeafColumns().map(c => c.id))

  // Resolve each filter function once up front rather than per row.
  const resolvedFilters: Array<{
    id: string
    value: unknown
    fn: NonNullable<ReturnType<NonNullable<ReturnType<typeof table.getColumn>>["getFilterFn"]>>
  }> = []
  for (const filter of otherFilters) {
    if (!columnIds.has(filter.id)) continue
    const column = table.getColumn(filter.id)
    const fn = column?.getFilterFn()
    if (fn) resolvedFilters.push({ id: filter.id, value: filter.value, fn })
  }

  const globalFilterFn = globalFilter ? table.getGlobalFilterFn() : undefined
  if (resolvedFilters.length === 0 && !globalFilterFn) {
    return coreRows
  }

  // Filter rows manually, excluding the current column's filter
  return coreRows.filter(row => {
    for (let i = 0; i < resolvedFilters.length; i += 1) {
      const { id, value, fn } = resolvedFilters[i]!
      if (!fn(row, id, value, NOOP_META)) return false
    }
    if (globalFilterFn && !globalFilterFn(row, "global", globalFilter, NOOP_META)) {
      return false
    }
    return true
  })
}
