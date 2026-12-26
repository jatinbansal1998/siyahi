import { Button } from "@siyahi/ui";
import { SearchIcon } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import type { Page } from "./page";

// Keep cmdk and the dialog primitives out of the initial entry chunk until search is opened.
const SearchDialog = lazy(() => import("./search-dialog"));

/** Finds a page or family by its name or an export's, from the header button or ⌘K / Ctrl+K anywhere in the catalogue. */
export function CatalogueSearch({ pages }: { pages: Page[] }) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setLoaded(true);
        setOpen((wasOpen) => !wasOpen);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  const go = (hash: string) => {
    location.hash = hash;
    setOpen(false);
  };
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="ml-auto"
        onClick={() => {
          setLoaded(true);
          setOpen(true);
        }}
      >
        <SearchIcon />
        Search
        <kbd className="hidden font-mono text-xs text-muted-foreground sm:inline">⌘K</kbd>
      </Button>
      {loaded && (
        <Suspense fallback={null}>
          <SearchDialog pages={pages} open={open} onOpenChange={setOpen} onSelect={go} />
        </Suspense>
      )}
    </>
  );
}
