// Registry: @niko-table/data-table-core
// Origin: https://niko-table.com/r/data-table-core.json
// Licence: MIT, Copyright (c) 2025 Semir N., original work (c) 2025 WebDevSimplified, https://github.com/Semkoo/niko-table-registry/blob/main/LICENSE
// Copied: 2026-10-20, sha256 e58ec22ed938d674240b483ec44cbb9498311356fe7168d07f9d31b365c83106
// Siyahi edit: formatLabel writes sentence case, as DESIGN.md asks of every label, so a
// value such as "Out for delivery" reads as written, not "Out For Delivery".
// Siyahi edit: cache Intl.DateTimeFormat instances in formatDate instead of constructing one per call.
const dateFormatCache = new Map<string, Intl.DateTimeFormat>()

export function formatDate(
  date: Date | string | number | undefined,
  opts: Intl.DateTimeFormatOptions = {},
) {
  if (!date) return ""

  try {
    const resolved: Intl.DateTimeFormatOptions = {
      month: opts.month ?? "long",
      day: opts.day ?? "numeric",
      year: opts.year ?? "numeric",
      ...opts,
    }
    const key = JSON.stringify(resolved)
    let formatter = dateFormatCache.get(key)
    if (!formatter) {
      formatter = new Intl.DateTimeFormat("en-US", resolved)
      dateFormatCache.set(key, formatter)
    }
    return formatter.format(date instanceof Date ? date : new Date(date))
  } catch {
    return ""
  }
}

/**
 * Format a value into a human-readable label.
 * Capitalizes the first letter and replaces hyphens/underscores with spaces.
 *
 * @example
 * formatLabel("firstName") // "FirstName"
 * formatLabel("first-name") // "First name"
 * formatLabel("Out for delivery") // "Out for delivery"
 * formatLabel("true") // "Yes"
 * formatLabel("false") // "No"
 */
export function formatLabel(value: string): string {
  // Handle boolean values
  if (value === "true") return "Yes"
  if (value === "false") return "No"

  const words = value.replace(/[-_]/g, " ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * Create a date relative to a fixed epoch by subtracting days.
 * Deterministic — safe for mock data / SSR hydration (no `Date.now()`).
 *
 * @param days - Number of days to subtract from the mock epoch
 * @returns Date object representing the date N days before the epoch
 *
 * @example
 * daysAgo(7)   // 7 days before 2026-07-15
 * daysAgo(30)  // 30 days before 2026-07-15
 */
const MOCK_EPOCH = new Date("2026-07-15T12:00:00.000Z")

export function daysAgo(days: number): Date {
  const date = new Date(MOCK_EPOCH)
  date.setUTCDate(date.getUTCDate() - days)
  return date
}

/**
 * Format URL query parameters into a human-readable query string for display.
 * Decodes URL-encoded values and formats JSON objects in a readable way.
 *
 * @param urlParams - The parsed URL parameters object
 * @param urlKeys - Mapping of parameter keys to URL query keys
 * @returns Formatted query string (e.g., `?search=i&global={"filters":[...]}`)
 *
 * @example
 * ```ts
 * const urlParams = { search: "i", globalFilter: { filters: [...], joinOperator: "mixed" } }
 * const urlKeys = { search: "search", globalFilter: "global" }
 * formatQueryString(urlParams, urlKeys)
 * // Returns: "?search=i&global={"filters":[...], "joinOperator":"mixed"}"
 * ```
 */
export function formatQueryString(
  urlParams: Record<string, unknown>,
  urlKeys: Record<string, string>,
): string {
  const parts: string[] = []

  // Helper to format JSON compactly for display (but show full for global filter)
  const formatJson = (obj: unknown, showFull = false): string => {
    try {
      if (showFull) {
        // For global filter, show full JSON
        return JSON.stringify(obj)
      }
      const str = JSON.stringify(obj)
      // For short values, return as-is
      if (str.length <= 80) {
        return str
      }
      // For arrays, show count
      if (Array.isArray(obj) && obj.length > 0) {
        return `[{...}] (${obj.length} items)`
      }
      // For objects, show structure
      if (typeof obj === "object" && obj !== null) {
        const keys = Object.keys(obj)
        if (keys.length > 0) {
          const firstKey = keys[0] ?? ""
          const firstValue = (obj as Record<string, unknown>)[firstKey]
          if (Array.isArray(firstValue)) {
            return `{${firstKey}: [...], ...}`
          }
          if (typeof firstValue === "object" && firstValue !== null) {
            return `{${firstKey}: {...}, ...}`
          }
          return `{${firstKey}: ${String(firstValue)}, ...}`
        }
      }
      // Fallback: truncate long strings
      return str.length > 100 ? `${str.slice(0, 100)}...` : str
    } catch {
      return String(obj)
    }
  }

  // Add all non-empty params using the URL key mapping
  if (urlParams.pageIndex !== undefined && urlParams.pageIndex !== 0) {
    parts.push(`${urlKeys.pageIndex}=${urlParams.pageIndex}`)
  }
  if (urlParams.pageSize !== undefined && urlParams.pageSize !== 10) {
    parts.push(`${urlKeys.pageSize}=${urlParams.pageSize}`)
  }
  if (
    urlParams.sort &&
    Array.isArray(urlParams.sort) &&
    urlParams.sort.length > 0
  ) {
    parts.push(`${urlKeys.sort}=${formatJson(urlParams.sort)}`)
  }
  if (
    urlParams.filters &&
    Array.isArray(urlParams.filters) &&
    urlParams.filters.length > 0
  ) {
    // Show full JSON for filters
    parts.push(`${urlKeys.filters}=${formatJson(urlParams.filters, true)}`)
  }
  if (urlParams.search && typeof urlParams.search === "string") {
    parts.push(`${urlKeys.search}=${urlParams.search}`)
  }
  // Only include globalFilter if it's an object (complex filters)
  // Show full JSON for global filter
  if (
    urlParams.globalFilter &&
    typeof urlParams.globalFilter === "object" &&
    urlParams.globalFilter !== null &&
    "filters" in urlParams.globalFilter
  ) {
    parts.push(
      `${urlKeys.globalFilter}=${formatJson(urlParams.globalFilter, true)}`,
    )
  }
  if (
    urlParams.columnVisibility &&
    typeof urlParams.columnVisibility === "object" &&
    urlParams.columnVisibility !== null &&
    Object.keys(urlParams.columnVisibility).length > 0
  ) {
    parts.push(
      `${urlKeys.columnVisibility}=${formatJson(urlParams.columnVisibility)}`,
    )
  }
  if (
    urlParams.inlineFilters &&
    Array.isArray(urlParams.inlineFilters) &&
    urlParams.inlineFilters.length > 0
  ) {
    parts.push(
      `${urlKeys.inlineFilters}=${formatJson(urlParams.inlineFilters)}`,
    )
  }
  if (urlParams.filterMode && urlParams.filterMode !== "standard") {
    parts.push(`${urlKeys.filterMode}=${urlParams.filterMode}`)
  }

  return parts.length > 0 ? `?${parts.join("&")}` : "No query params"
}
