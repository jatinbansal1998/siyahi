import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@siyahi/ui";
import type { Page } from "./page";

/**
 * A name holding the search outranks an export holding it, and nothing matches by scattered letters: cmdk's fuzzy
 * default finds "treemap" spread across the dozen Breadcrumb exports and puts that first.
 */
function byWords(value: string, search: string, keywords: string[] = []): number {
  const query = search.trim().toLowerCase();
  if (value.toLowerCase().includes(query)) return 1;
  return keywords.some((keyword) => keyword.toLowerCase().includes(query)) ? 0.5 : 0;
}

export default function SearchDialog({
  pages,
  open,
  onOpenChange,
  onSelect,
}: {
  pages: Page[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (hash: string) => void;
}) {
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search the catalogue"
      description="Find a page, component or section by name"
    >
      {open && (
        <Command filter={byWords}>
          <CommandInput placeholder="Find a component, chart or rule…" />
          <CommandList>
            <CommandEmpty>Nothing by that name.</CommandEmpty>
            {pages.map((page) => (
              <CommandGroup key={page.id} heading={page.title}>
                <CommandItem value={page.title} onSelect={() => onSelect(`#/${page.id}`)}>
                  All of {page.title}
                </CommandItem>
                {page.families.map((family) => (
                  <CommandItem
                    key={family.id}
                    value={`${page.title} ${family.title}`}
                    // A developer often knows the export, not the catalogue's name for it: BarChartCard finds Bar chart.
                    keywords={family.imports}
                    onSelect={() => onSelect(`#/${page.id}/${family.id}`)}
                  >
                    {family.title}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      )}
    </CommandDialog>
  );
}
