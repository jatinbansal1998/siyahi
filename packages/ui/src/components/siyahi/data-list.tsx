import type { ReactNode } from "react";
import { cn } from "cn";

/**
 * Label and value pairs, such as a record's fields in a card. A value is set in the mono face, as a figure or a label
 * is; write one that reads as a sentence as a `<p>`, which the theme sets in the sentence face. In a list 28rem wide or
 * more each label stands beside its value, so the values line up and two lists side by side compare row by row; in a
 * narrower one it stands over it. The list takes its block's width, so give one in a shrinking box a width.
 */
export function DataList({ className, children }: { className?: string | undefined; children: ReactNode }) {
  return <dl className={cn("@container/data-list flex flex-col gap-4", className)}>{children}</dl>;
}

export interface DataListItemProps {
  /** A short muted label; may hold a badge beside the words. */
  label: ReactNode;
  children: ReactNode;
}

export function DataListItem({ label, children }: DataListItemProps) {
  return (
    <div
      data-slot="data-list-item"
      className="flex flex-col gap-1 @md/data-list:grid @md/data-list:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] @md/data-list:items-baseline @md/data-list:gap-x-6 @md/data-list:not-first:-mt-2"
    >
      <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
