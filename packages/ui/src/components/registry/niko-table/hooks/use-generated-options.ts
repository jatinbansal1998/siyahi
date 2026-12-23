// Registry: @niko-table/data-table-core
// Origin: https://niko-table.com/r/data-table-core.json
// Licence: MIT, Copyright (c) 2025 Semir N., original work (c) 2025 WebDevSimplified, https://github.com/Semkoo/niko-table-registry/blob/main/LICENSE
// Copied: 2026-10-20, sha256 cfbf8e13644889f4c5ef7114e1fbc513bfedfc9ed98f18c1f0b19cbb93c2f499
// Siyahi edit: every optional prop also takes undefined (`?: T | undefined`), so a
// page under exactOptionalPropertyTypes can write `prop: cond ? value : undefined`.
// Siyahi edit: handle static preserve options before auto-generation and combine
// option discovery and counting into a single row pass when both read the same rows.
import * as React from "react"

import type { DataTableInstance, Option } from "../types"
import { formatLabel } from "../lib/format"
import { FILTER_VARIANTS } from "../lib/constants"
import { getFilteredRowsExcludingColumn } from "../lib/filter-rows"

import type { RowData } from "@tanstack/react-table"
export interface GenerateOptionsConfig {
  /**
   * Whether to include counts for each option label
   * @default true
   */
  showCounts?: boolean | undefined
  /**
   * If true, recompute counts based on the filtered rows; otherwise use all core rows
   * @default true
   */
  dynamicCounts?: boolean | undefined
  /**
   * If true, only generate options from filtered rows. If false, generate from all rows.
   * This controls which rows are used to generate the option list itself.
   * Note: This is separate from dynamicCounts which controls count calculation.
   * @default true
   */
  limitToFilteredRows?: boolean | undefined
  /**
   * Only generate options for these column ids (if provided)
   */
  includeColumns?: string[] | undefined
  /**
   * Exclude these column ids from option generation
   */
  excludeColumns?: string[] | undefined
  /**
   * Optional cap on number of options per column (after sorting)
   */
  limitPerColumn?: number | undefined
  /**
   * Default merge strategy when a column does not provide meta.mergeStrategy.
   * Column-level mergeStrategy still takes precedence.
   */
  mergeStrategy?: "preserve" | "augment" | "replace" | undefined
}

/**
 * Generate a map of options for select/multiSelect columns based on table data.
 * Uses either filtered rows (dynamicCounts) or all core rows.
 */
export function useGeneratedOptions<TData extends RowData>(
  table: DataTableInstance<TData>,
  config: GenerateOptionsConfig = {},
): Record<string, Option[]> {
  const {
    showCounts = true,
    dynamicCounts = true,
    limitToFilteredRows = true,
    includeColumns,
    excludeColumns,
    limitPerColumn,
    mergeStrategy,
  } = config

  // Pull state slices to use as memo deps (stable values)
  const state = table.state
  const columnFilters = state.columnFilters
  const globalFilter = state.globalFilter

  // `table.options.columns` in deps so updated `meta.options` (e.g. from
  // server-side facets) invalidate the memo — `table` ref alone is too stable.
  const columns = React.useMemo(
    () => table.getAllColumns(),
    [table, table.options.columns],
  )

  // Extract `coreRows` so async-data row-array identity changes drive recompute;
  // the `table` ref is stable and would otherwise hold stale (empty) results.
  const coreRows = table.getCoreRowModel().rows

  // Normalize array deps to stable strings for React hook linting
  const includeKey = includeColumns?.join(",") ?? ""
  const excludeKey = excludeColumns?.join(",") ?? ""

  // Expensive: walks all columns × all rows (~50-100ms at 1k rows × 5 selects).
  // Memoize so generation only runs when columns, filters, or config change.
  const optionsByColumn = React.useMemo(() => {
    const result: Record<string, Option[]> = {}
    if (includeColumns && includeColumns.length === 0) return result

    // Note: row selection is done per-column based on overrides

    for (const column of columns) {
      const meta = column.columnDef.meta ?? {}
      const variant = meta.variant ?? FILTER_VARIANTS.TEXT

      // Only generate for select-like variants
      if (
        variant !== FILTER_VARIANTS.SELECT &&
        variant !== FILTER_VARIANTS.MULTI_SELECT
      )
        continue

      const colId = column.id

      if (includeColumns && !includeColumns.includes(colId)) continue
      if (excludeColumns && excludeColumns.includes(colId)) continue

      // Respect per-column overrides
      const colAutoOptions = meta.autoOptions ?? true
      const colShowCounts = meta.showCounts ?? showCounts
      const colDynamicCounts = meta.dynamicCounts ?? dynamicCounts
      const colMerge = meta.mergeStrategy ?? mergeStrategy
      const colAutoOptionsFormat = meta.autoOptionsFormat ?? true
      const colFormatOptionLabel = meta.formatOptionLabel

      if (!colAutoOptions) {
        result[column.id] = meta.options ?? []
        continue
      }

      // `limitToFilteredRows` selects rows for option discovery; `dynamicCounts`
      // selects rows for count computation. Both exclude this column's own
      // filter. When both are true, compute once and reuse — was a double walk.
      const filteredRowsExcl =
        limitToFilteredRows || colDynamicCounts
          ? getFilteredRowsExcludingColumn(
              table,
              coreRows,
              colId,
              columnFilters,
              globalFilter,
            )
          : coreRows
      const optionSourceRows = limitToFilteredRows ? filteredRowsExcl : coreRows
      const countSourceRows = colDynamicCounts ? filteredRowsExcl : coreRows

      // If static options exist and strategy is preserve, return them before doing auto-generation work.
      if (
        meta.options &&
        meta.options.length > 0 &&
        (!colMerge || colMerge === "preserve")
      ) {
        if (limitToFilteredRows) {
          const availableOptions = new Set<string>()
          for (const row of optionSourceRows) {
            const raw = row.getValue(colId as string) as unknown
            const values: unknown[] = Array.isArray(raw) ? raw : [raw]
            for (const v of values) {
              if (v != null) availableOptions.add(String(v))
            }
          }
          result[colId] = meta.options.filter((opt: Option) =>
            availableOptions.has(opt.value),
          )
        } else {
          result[colId] = meta.options
        }
        continue
      }

      // If we have static options with augment strategy, we use static options and only calculate counts
      if (meta.options && meta.options.length > 0 && colMerge === "augment") {
        // Calculate counts from countSourceRows for all static options
        const countMap = new Map<string, number>()
        for (const row of countSourceRows) {
          const raw = row.getValue(colId as string) as unknown
          const values: unknown[] = Array.isArray(raw) ? raw : [raw]
          for (const v of values) {
            if (v === null || v === undefined) continue
            const str = String(v)
            if (str.trim() === "") continue
            countMap.set(str, (countMap.get(str) ?? 0) + 1)
          }
        }

        // If limitToFilteredRows is true, only return static options present in optionSourceRows.
        // When both read the same rows, countMap already holds presence.
        let filteredStaticOptions = meta.options
        if (limitToFilteredRows) {
          if (optionSourceRows === countSourceRows) {
            filteredStaticOptions = meta.options.filter((opt: Option) =>
              countMap.has(opt.value),
            )
          } else {
            const occurrenceMap = new Set<string>()
            for (const row of optionSourceRows) {
              const raw = row.getValue(colId as string) as unknown
              const values: unknown[] = Array.isArray(raw) ? raw : [raw]
              for (const v of values) {
                if (v == null) continue
                occurrenceMap.add(String(v))
              }
            }
            filteredStaticOptions = meta.options.filter((opt: Option) =>
              occurrenceMap.has(opt.value),
            )
          }
        }

        result[colId] = filteredStaticOptions.map((opt: Option) => ({
          ...opt,
          count: colShowCounts ? (countMap.get(opt.value) ?? 0) : undefined,
        }))
        continue
      }

      // For auto-generated options, discover and count in a single pass when both read the same rows.
      const counts = new Map<string, number>()
      if (optionSourceRows === countSourceRows) {
        for (const row of optionSourceRows) {
          const raw = row.getValue(colId as string) as unknown
          const values: unknown[] = Array.isArray(raw) ? raw : [raw]
          for (const v of values) {
            if (v === null || v === undefined) continue
            const str = String(v)
            if (str.trim() === "") continue
            counts.set(str, (counts.get(str) ?? 0) + 1)
          }
        }
        if (counts.size === 0) {
          result[colId] = []
          continue
        }
      } else {
        const optionValues = new Set<string>()
        for (const row of optionSourceRows) {
          const raw = row.getValue(colId as string) as unknown
          const values: unknown[] = Array.isArray(raw) ? raw : [raw]
          for (const v of values) {
            if (v === null || v === undefined) continue
            const str = String(v)
            if (str.trim() === "") continue
            optionValues.add(str)
          }
        }
        if (optionValues.size === 0) {
          result[colId] = []
          continue
        }
        for (const value of optionValues) counts.set(value, 0)
        for (const row of countSourceRows) {
          const raw = row.getValue(colId as string) as unknown
          const values: unknown[] = Array.isArray(raw) ? raw : [raw]
          for (const v of values) {
            if (v === null || v === undefined) continue
            const str = String(v)
            if (str.trim() === "") continue
            const prev = counts.get(str)
            if (prev !== undefined) counts.set(str, prev + 1)
          }
        }
      }

      const options: Option[] = Array.from(counts.entries())
        .map(([value, count]) => ({
          value,
          label: colFormatOptionLabel
            ? colFormatOptionLabel(value)
            : colAutoOptionsFormat
              ? formatLabel(value)
              : value,
          count: colShowCounts ? count : undefined,
        }))
        .sort((a, b) => a.label.localeCompare(b.label))

      const finalOptions =
        typeof limitPerColumn === "number" && limitPerColumn > 0
          ? options.slice(0, limitPerColumn)
          : options

      result[colId] = finalOptions
    }

    return result
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    columns,
    coreRows,
    table,
    dynamicCounts,
    showCounts,
    includeKey,
    excludeKey,
    limitPerColumn,
    mergeStrategy,
    limitToFilteredRows,
    // Recompute when filters/global filter change to keep counts in sync
    columnFilters,
    globalFilter,
  ])

  return optionsByColumn
}

/**
 * Convenience: generate options only for a specific column id
 */
export function useGeneratedOptionsForColumn<TData extends RowData>(
  table: DataTableInstance<TData>,
  columnId: string,
  config?: GenerateOptionsConfig,
): Option[] {
  const map = useGeneratedOptions(table, {
    ...config,
    includeColumns: [columnId],
  })
  return map[columnId] ?? []
}
