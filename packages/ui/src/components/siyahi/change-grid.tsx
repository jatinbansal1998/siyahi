import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "cn";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import { StatusBadge } from "@siyahi/ui/components/siyahi/status-badge";
import { Badge } from "@siyahi/ui/components/ui/badge";
import { Button } from "@siyahi/ui/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@siyahi/ui/components/ui/table";
import { signedParts, useFormat } from "@siyahi/ui/lib/format";
import { heat } from "@siyahi/ui/lib/heat";
import type { Tone } from "@siyahi/ui/lib/tone";

export interface ChangeGridStatus {
  label: string;
  /** When set, renders a `StatusBadge` in that tone; left out, renders an outline `Badge` for neutral categories. */
  tone?: Tone | undefined;
}

export interface ChangeGridRow {
  label: string;
  /** One figure per column, in column order; null where there is none, such as a month still to come. NaN counts as none. */
  values: readonly (number | null)[];
  /** The row's total as the page works it out: monthly returns compound rather than add. Leave it out for no total. */
  total?: number | null | undefined;
  /** Optional state or category badge shown in a dedicated column when any row sets it. */
  status?: ChangeGridStatus | undefined;
  /** Unique key when labels repeat. Defaults to `label`. */
  key?: string | undefined;
}

export interface ChangeGridProps {
  /** The column heads, such as the months of a financial year. */
  columns: readonly string[];
  rows: readonly ChangeGridRow[];
  /**
   * Untinted benchmark or reference rows pinned at the top of the grid (matching `footer`), never reordered by sorting
   * and excluded from the automatic colour scale.
   */
  headerRows?: readonly ChangeGridRow[] | undefined;
  /** "pct" takes fractions, 0.025 for 2.5%; "money" takes amounts, written short in one unit. */
  format?: "pct" | "money" | undefined;
  /** Writes a figure's size (the grid adds + or −); overrides `format`, e.g. `(v) => fixed(v, 2)` for a correlation matrix. */
  valueFormatter?: ((value: number) => string) | undefined;
  /** The change that takes the deepest tint, as a size. Defaults to the largest in `scale`, totals aside. */
  range?: number | undefined;
  /**
   * What a cell's tint, and an amount's unit, is read against: "grid", the default, compares every cell; "column" each
   * column by its own largest change, for columns on scales of their own, such as a week's return beside a year's.
   */
  scale?: "grid" | "column" | undefined;
  /** Whether a rise is good news, the default, or bad, as for costs or debt: "bad" tints a rise red and a fall green. */
  rise?: "good" | "bad" | undefined;
  /** Heads the total column, which draws when any row or the footer has a total. */
  totalLabel?: string | undefined;
  /** Heads the status column, which draws when any row sets `status`. Defaults to "Status". */
  statusLabel?: string | undefined;
  /**
   * Makes column headers (and the total column, when shown) sortable buttons: first click descending (largest first),
   * second click ascending, third click resets to the given row order. `headerRows` and `footer` stay put.
   */
  sortable?: boolean | undefined;
  /**
   * A row under the grid with each column's figure as the page works it out, such as each year's total or average
   * when the columns are years; its `total` sits under the total column. Untinted, as totals are.
   */
  footer?: ChangeGridRow | undefined;
  /** Names the table for a screen reader, such as "Monthly sales growth by year". */
  label: string;
  className?: string | undefined;
}

type SortKey = number | "total";
interface SortState {
  key: SortKey;
  direction: "desc" | "asc";
}

/** A figure the grid can draw: anything that is not a finite number, NaN included, is no figure at all. */
const known = (value: number | null | undefined): number | null =>
  value != null && Number.isFinite(value) ? value : null;

/**
 * Unpin the sticky first column when it exceeds 45% of the scroll container's width, leaving a margin under
 * `siyahi-shots`'s 50% frozen-column bar so long row labels scroll freely on phones while short labels stay put.
 */
const MAX_PINNED_SHARE = 0.45;

function statusCell(status: ChangeGridStatus | undefined) {
  return (
    <TableCell data-slot="change-grid-status" className="whitespace-nowrap">
      {status ? (
        status.tone ? (
          <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
        ) : (
          <Badge variant="outline">{status.label}</Badge>
        )
      ) : null}
    </TableCell>
  );
}

/**
 * Signed changes laid out rows by columns, such as each month of each year, every cell tinted by its sign and size
 * as a Treemap tile is and written with its sign, with an optional total per row. The figure is always written, so
 * the tint only helps the eye find the large months.
 */
export function ChangeGrid({
  columns,
  rows,
  headerRows,
  format = "pct",
  valueFormatter,
  range,
  scale = "grid",
  rise = "good",
  totalLabel = "Total",
  statusLabel = "Status",
  sortable = false,
  footer,
  label,
  className,
}: ChangeGridProps) {
  const f = useFormat();
  const tableRef = useRef<HTMLTableElement | null>(null);
  const [pinned, setPinned] = useState(true);
  const [sort, setSort] = useState<SortState | null>(null);

  useEffect(() => {
    const table = tableRef.current;
    const container = table?.parentElement;
    if (!table || !container) return;
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      const containerWidth = container.clientWidth;
      if (containerWidth <= 0) return;
      // Column 0 shares one resolved width across every row, so one cell read replaces an O(rows) DOM scan.
      const firstCell = table.querySelector<HTMLElement>("tr > th:first-child");
      const widest = firstCell ? firstCell.getBoundingClientRect().width : 0;
      setPinned(widest <= containerWidth * MAX_PINNED_SHARE);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(table);
    void document.fonts?.ready.then(measure);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, []);

  const activeSort =
    sortable && sort && (sort.key === "total" || (sort.key >= 0 && sort.key < columns.length)) ? sort : null;

  const displayedRows = useMemo(() => {
    if (!activeSort) return rows;
    const valueOf = (row: ChangeGridRow) =>
      activeSort.key === "total" ? known(row.total) : known(row.values[activeSort.key]);
    return rows.toSorted((a, b) => {
      const av = valueOf(a);
      const bv = valueOf(b);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return activeSort.direction === "desc" ? bv - av : av - bv;
    });
  }, [rows, activeSort]);

  const toggleSort = (key: SortKey) => {
    setSort((current) => {
      if (current?.key !== key) return { key, direction: "desc" };
      if (current.direction === "desc") return { key, direction: "asc" };
      return null;
    });
  };

  const { gridLargest, columnLargest } = useMemo(() => {
    let grid = 0;
    const perCol = Array.from({ length: columns.length }, () => 0);
    for (const row of rows) {
      for (let i = 0; i < columns.length; i += 1) {
        const num = known(row.values[i]);
        if (num === null) continue;
        const abs = Math.abs(num);
        if (abs > grid) grid = abs;
        if (abs > perCol[i]!) perCol[i] = abs;
      }
    }
    return { gridLargest: grid, columnLargest: perCol };
  }, [rows, columns.length]);
  /** The change that takes the deepest tint among a column's cells, and sets an amount's unit there. */
  const deepestFor = (key: SortKey) =>
    known(range) ?? (scale === "column" && key !== "total" ? (columnLargest[key] ?? gridLargest) : gridLargest);
  const sizeFor = (key: SortKey) =>
    valueFormatter ?? (format === "money" ? (value: number) => f.moneyCompact(value, deepestFor(key)) : f.pct);
  const formatCell = (value: number | null, key: SortKey): { text: string; bg: string } => {
    const deepest = deepestFor(key);
    if (value === null) return { text: "—", bg: heat(0, deepest) };
    const { sign, text } = signedParts(value, sizeFor(key));
    return { text, bg: sign === 0 ? heat(0, deepest) : heat(rise === "bad" ? -value : value, deepest) };
  };
  const write = (value: number | null, key: SortKey) => (value === null ? "—" : signedParts(value, sizeFor(key)).text);
  const allRows = [...(headerRows ?? []), ...rows, footer];
  const totals = allRows.some((row) => row?.total !== undefined);
  const hasStatus = allRows.some((row) => row?.status !== undefined);
  const stickyClass = pinned ? "sticky left-0 z-10 bg-card" : undefined;

  // A total or benchmark reference row sits on a different scale from the tinted cells, so it takes no tint.
  const untinted = (key: SortKey, value: number | null | undefined) => (
    <TableCell key={key} className="text-right font-medium tabular-nums">
      {write(known(value), key)}
    </TableCell>
  );

  const columnHead = (key: SortKey, title: string) => {
    if (!sortable) {
      return (
        <TableHead key={String(key)} className="text-right">
          {title}
        </TableHead>
      );
    }
    const direction = activeSort?.key === key ? activeSort.direction : undefined;
    const Icon = direction === "asc" ? ArrowUpIcon : direction === "desc" ? ArrowDownIcon : ArrowUpDownIcon;
    return (
      <TableHead
        key={String(key)}
        data-numeric=""
        aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : undefined}
        className="text-right"
      >
        <Button variant="ghost" size="sm" className="-mr-2" onClick={() => toggleSort(key)}>
          {title}
          <Icon aria-hidden="true" data-slot={direction ? "sort-icon" : "sort-icon-idle"} />
          {direction && <span className="sr-only">, sorted {direction === "asc" ? "ascending" : "descending"}</span>}
        </Button>
      </TableHead>
    );
  };

  return (
    // Separate cells with a 2px gap, so each tint reads as its own swatch rather than one band per row.
    <Table
      ref={tableRef}
      aria-label={label}
      data-slot="change-grid"
      className={cn("border-separate border-spacing-0.5", className)}
    >
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className={stickyClass}>
            <span className="sr-only">Row</span>
          </TableHead>
          {hasStatus && <TableHead>{statusLabel}</TableHead>}
          {columns.map((column, index) => columnHead(index, column))}
          {totals && columnHead("total", totalLabel)}
        </TableRow>
      </TableHeader>
      <TableBody>
        {headerRows?.map((row, index) => (
          <TableRow
            key={row.key ?? row.label}
            data-slot="change-grid-header-row"
            className={cn(
              "border-0 hover:bg-transparent",
              index === headerRows.length - 1 && "[&>*]:border-b [&>*]:border-border",
            )}
          >
            <TableHead scope="row" className={stickyClass}>
              {row.label}
            </TableHead>
            {hasStatus && statusCell(row.status)}
            {columns.map((_, column) => untinted(column, row.values[column]))}
            {totals && untinted("total", row.total)}
          </TableRow>
        ))}
        {displayedRows.map((row) => (
          <TableRow key={row.key ?? row.label} className="border-0 hover:bg-transparent">
            {/* The row's label stays in view while scrolling unless it takes over half a narrow container. */}
            <TableHead scope="row" className={stickyClass}>
              {row.label}
            </TableHead>
            {hasStatus && statusCell(row.status)}
            {columns.map((column, index) => {
              const value = known(row.values[index]);
              const cell = formatCell(value, index);
              return (
                <TableCell
                  key={column}
                  data-slot="change-grid-cell"
                  className={cn("rounded-sm text-right tabular-nums", value === null && "text-muted-foreground")}
                  style={{ backgroundColor: cell.bg }}
                >
                  {cell.text}
                </TableCell>
              );
            })}
            {totals && untinted("total", row.total)}
          </TableRow>
        ))}
      </TableBody>
      {footer && (
        <TableFooter className="bg-transparent">
          <TableRow className="border-0 hover:bg-transparent">
            <TableHead scope="row" className={stickyClass}>
              {footer.label}
            </TableHead>
            {hasStatus && statusCell(footer.status)}
            {columns.map((_, column) => untinted(column, footer.values[column]))}
            {totals && untinted("total", footer.total)}
          </TableRow>
        </TableFooter>
      )}
    </Table>
  );
}
