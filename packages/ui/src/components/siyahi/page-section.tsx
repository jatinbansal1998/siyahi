import type { ReactNode } from "react";

export interface PageSectionProps {
  /** Anchor for a table of contents; the section scrolls in with room above it. */
  id?: string | undefined;
  /** Small muted line above the title, such as "Part 2". */
  eyebrow?: ReactNode;
  title: ReactNode;
  /** Muted prose under the title: a sentence, or several paragraphs as elements. */
  lead?: ReactNode;
  /** A control for the whole section, such as a copy or mode toggle; it sits right, beside the heading. */
  action?: ReactNode;
  children?: ReactNode;
}

/**
 * One part of a long page: a rule above, then the heading and lead on the canvas, then its content. Spaced for
 * density: 24px under the rule, and 40px over it from the block before, so a reader sees where one part ends.
 */
export function PageSection({ id, eyebrow, title, lead, action, children }: PageSectionProps) {
  return (
    <section
      id={id}
      data-slot="page-section"
      className="flex scroll-mt-[calc(var(--app-bar-height,0px)+1.5rem)] flex-col gap-6 border-t border-foreground/25 pt-6 not-first:mt-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-1 basis-72 flex-col gap-2">
          {eyebrow && <p className="font-mono text-2xs tracking-wider text-muted-foreground uppercase">{eyebrow}</p>}
          <h2 className="text-[1.375rem] leading-7 font-semibold tracking-tight">{title}</h2>
          {lead && <div className="flex max-w-prose flex-col gap-2 text-sm text-muted-foreground">{lead}</div>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A heading inside a PageSection, one level under its title. */
export function PageSubheading({ children }: { children: ReactNode }) {
  return <h3 className="text-base font-semibold tracking-tight">{children}</h3>;
}
