import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";
import { DataList, DataListItem } from "@siyahi/ui/components/siyahi/data-list";
import { Button } from "@siyahi/ui/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@siyahi/ui/components/ui/collapsible";

export interface PageIntroProps {
  /** What the page is, in one short line. */
  lead: ReactNode;
  /** A paragraph that opens the guide, for what the terms do not say. */
  detail?: ReactNode;
  /** The words the page uses that a reader may not know. */
  terms?: readonly { label: string; meaning: ReactNode }[] | undefined;
}

/**
 * The first line of an app page: what it is, and "How to read this page", which opens its terms under it. On a
 * phone held sideways it follows the page, so the first screen holds the answer.
 */
export function PageIntro({ lead, detail, terms }: PageIntroProps) {
  const guide = detail || terms?.length;
  return (
    <Collapsible data-slot="page-intro" className="text-sm text-muted-foreground [@media(max-height:32rem)]:order-last">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="max-w-prose text-pretty">{lead}</p>
        {guide && (
          <CollapsibleTrigger render={<Button variant="link" size="sm" className="group/guide h-auto p-0" />}>
            How to read this page
            <ChevronDownIcon className="transition-transform group-data-panel-open/guide:rotate-180" />
          </CollapsibleTrigger>
        )}
      </div>
      {guide && (
        <CollapsibleContent>
          <div className="flex max-w-prose flex-col gap-3 pt-3">
            {detail && <p>{detail}</p>}
            {terms && terms.length > 0 && (
              <DataList>
                {terms.map(({ label, meaning }) => (
                  <DataListItem key={label} label={label}>
                    <p>{meaning}</p>
                  </DataListItem>
                ))}
              </DataList>
            )}
          </div>
        </CollapsibleContent>
      )}
    </Collapsible>
  );
}
