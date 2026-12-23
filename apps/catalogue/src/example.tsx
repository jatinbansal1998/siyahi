import {
  Fragment,
  lazy,
  startTransition,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";
import {
  Button,
  Card,
  CardContent,
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@siyahi/ui";
import { ArrowLeftIcon, ArrowRightIcon, CodeIcon } from "lucide-react";
import { Code } from "./code";
import type { ExampleSpec, Family, Page, PropRow } from "./page";

const modules = import.meta.glob<{ default: ComponentType }>("./examples/*.tsx");
const sources = import.meta.glob<string>("./examples/*.tsx", { query: "?raw", import: "default" });
const examples = Object.fromEntries(Object.entries(modules).map(([path, load]) => [path, lazy(load)]));
const code = Object.fromEntries(
  Object.entries(sources).map(([path, load]) => [
    path,
    lazy(async () => {
      const source = await load();
      return { default: () => <Code className="max-h-96">{source}</Code> };
    }),
  ]),
);

/** Renders `examples/<name>.tsx` live, under its caption, with its own source a click away. */
function Example({ name, caption }: ExampleSpec) {
  const [open, setOpen] = useState(false);
  const path = `./examples/${name}.tsx`;
  const Component = examples[path];
  const Source = code[path];
  // Keep the live example element identity stable so toggling "Show source" never re-renders heavy charts or tables.
  const preview = useMemo(() => (Component ? <Component /> : null), [Component]);
  if (!Component || !Source) throw new Error(`no example ${path}`);
  return (
    // Every frame takes the page's width, as the import line and props table do, so the page has one right edge.
    <div data-slot="example" className="min-w-0 overflow-hidden rounded-xl border bg-card">
      <Collapsible open={open} onOpenChange={setOpen} className="flex min-w-0 flex-col">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-1.5">
          <div className="flex min-w-0 flex-col">
            <span className="text-sm">{caption}</span>
            {/* Wrapped, never cut: on a phone the file name drops whole under the folder, and breaks inside only when
              it is wider than the line on its own. */}
            <code data-slot="example-file" className="font-mono text-xs text-muted-foreground wrap-anywhere">
              examples/<span className="inline-block">{name}.tsx</span>
            </code>
          </div>
          <CollapsibleTrigger render={<Button variant="ghost" size="sm" />}>
            <CodeIcon />
            {open ? "Hide source" : "Show source"}
          </CollapsibleTrigger>
        </div>
        <div data-open={open || undefined} className="grid min-w-0 items-start data-open:xl:grid-cols-2">
          {/* The well is the page's canvas, so a card inside it sits raised in both schemes; a muted wash was lighter
            than the card in dark, and the cards looked sunk into a tray. */}
          <div data-slot="example-preview" className="flex min-w-0 flex-col gap-4 bg-background p-4 md:p-6">
            {preview}
          </div>
          <CollapsibleContent className="min-w-0">
            <div className="border-t xl:border-t-0 xl:border-l">
              {open && (
                <Suspense fallback={<Skeleton className="h-96" />}>
                  <Source />
                </Suspense>
              )}
            </div>
          </CollapsibleContent>
        </div>
      </Collapsible>
    </div>
  );
}

// Prettier's width: past it, one name to a line.
const IMPORT_WIDTH = 80;

function importLine(names: string[]): string {
  const line = `import { ${names.join(", ")} } from "@siyahi/ui";`;
  return line.length <= IMPORT_WIDTH
    ? line
    : `import {\n${names.map((n) => `  ${n},`).join("\n")}\n} from "@siyahi/ui";`;
}

/** A prop's type, breaking only between the members of a union, never inside `"icon-sm"`. */
function TypeText({ type }: { type: string }) {
  return type.split(" | ").map((member, index) => (
    <Fragment key={member}>
      {index > 0 && " | "}
      <span className="whitespace-nowrap">{member}</span>
    </Fragment>
  ));
}

function PropsTable({ rows }: { rows: PropRow[] }) {
  return (
    <Card>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Prop and type</TableHead>
              <TableHead className="hidden sm:table-cell">Default</TableHead>
              <TableHead className="hidden sm:table-cell">What it does</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.name}>
                <TableCell className="align-top whitespace-normal">
                  <div className="font-mono font-medium">{row.name}</div>
                  <div className="font-mono text-xs text-muted-foreground">
                    <TypeText type={row.type} />
                  </div>
                  {/* Three columns do not fit a phone: the default and purpose follow the type in the one cell. */}
                  <div className="mt-1 font-mono text-xs text-muted-foreground sm:hidden">
                    Default: {row.default ?? "required"}
                  </div>
                  <div className="mt-1 sm:hidden">{row.purpose}</div>
                </TableCell>
                {/* 2px lower, so the smaller default sits on the prop name's baseline. */}
                <TableCell className="hidden align-top whitespace-normal sm:table-cell">
                  <div className="pt-0.5 font-mono text-xs text-muted-foreground">{row.default ?? "required"}</div>
                </TableCell>
                <TableCell className="hidden min-w-48 align-top whitespace-normal sm:table-cell">
                  {row.purpose}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

/**
 * A family's reference under its title and lead, fastest answer first: the line to copy, its props, its rules, then
 * live examples.
 * `level` is the rank of its own headings: 2 when the family has the page to itself, 3 under a stacked page's h2.
 */
function FamilyBody({ family, level }: { family: Family; level: 2 | 3 }) {
  const Heading = level === 2 ? "h2" : "h3";
  // More room above a heading than below it, so each heading reads with the content it introduces.
  const heading = `mt-6 -mb-1 ${level === 2 ? "text-xl font-semibold tracking-tight" : "text-base font-semibold"}`;
  const { imports, props, rules, body, examples: specs = [] } = family;
  const [first, ...more] = specs;
  return (
    <>
      {/* The component itself first: the reference below is for a reader who already wants it. */}
      {first && <Example {...first} />}
      {imports && (
        <CodeBlock size="sm">
          <CodeBlockHeader>
            <CodeBlockTitle>Import</CodeBlockTitle>
            <CodeBlockActions>
              <CodeBlockCopyButton value={importLine(imports)} />
            </CodeBlockActions>
          </CodeBlockHeader>
          <CodeBlockContent>{importLine(imports)}</CodeBlockContent>
        </CodeBlock>
      )}
      {props && (
        <>
          <Heading className={heading}>Props</Heading>
          <PropsTable rows={props} />
        </>
      )}
      {rules && (
        <>
          <Heading className={heading}>Rules</Heading>
          <ul className="flex max-w-prose list-disc flex-col gap-1.5 pl-5">
            {rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </>
      )}
      {body}
      {more.length > 0 && (
        <>
          {(props || rules) && <Heading className={heading}>More examples</Heading>}
          {more.map((spec) => (
            <Example key={spec.name} {...spec} />
          ))}
        </>
      )}
    </>
  );
}

/** One part of a stacked page; its id is the `#/<page>/<id>` anchor. */
export function Section({ family }: { family: Family }) {
  return (
    <section id={family.id} className="flex scroll-mt-28 flex-col gap-4">
      <h2 className="text-xl font-semibold tracking-tight">{family.title}</h2>
      <p className="max-w-prose text-muted-foreground">{family.lead}</p>
      <FamilyBody family={family} level={3} />
    </section>
  );
}

function Neighbour({ page, family, direction }: { page: Page; family?: Family; direction: "previous" | "next" }) {
  if (!family) return null;
  const next = direction === "next";
  return (
    <a
      href={`#/${page.id}/${family.id}`}
      className={`flex flex-col gap-0.5 rounded-lg border px-4 py-3 hover:bg-muted ${next ? "items-end text-right" : ""}`}
    >
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        {!next && <ArrowLeftIcon className="size-3" />}
        {next ? "Next" : "Previous"}
        {next && <ArrowRightIcon className="size-3" />}
      </span>
      <span className="font-medium">{family.title}</span>
    </a>
  );
}

/** A family on its own route, under the page's title and lead, with its neighbours at the foot. */
export function FamilyView({ page, family }: { page: Page; family: Family }) {
  const at = page.families.indexOf(family);
  return (
    <section id={family.id} className="flex flex-col gap-4">
      <FamilyBody family={family} level={2} />
      <nav aria-label={`More in ${page.title}`} className="mt-4 grid auto-cols-fr grid-flow-col gap-4">
        <Neighbour page={page} family={page.families[at - 1]} direction="previous" />
        <Neighbour page={page} family={page.families[at + 1]} direction="next" />
      </nav>
    </section>
  );
}

// Share one IntersectionObserver across every index tile and pre-mount 200px before entering the viewport
// so scrolling through a long component index stays smooth without pop-in flashes or 30 separate observers.
const nearCallbacks = new WeakMap<Element, () => void>();
let sharedNearObserver: IntersectionObserver | null = null;

function getNearObserver(): IntersectionObserver {
  if (!sharedNearObserver) {
    sharedNearObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const callback = nearCallbacks.get(entry.target);
          if (callback) {
            nearCallbacks.delete(entry.target);
            sharedNearObserver?.unobserve(entry.target);
            callback();
          }
        }
      },
      { rootMargin: "200px 0px" },
    );
  }
  return sharedNearObserver;
}

/**
 * True once the element is near the viewport, and stays true. It flips in a transition, so mounting a preview never
 * holds up a click to another page: that navigation interrupts it.
 */
function useNear<E extends Element>() {
  const ref = useRef<E>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || near) return;
    const observer = getNearObserver();
    nearCallbacks.set(element, () => startTransition(() => setNear(true)));
    observer.observe(element);
    return () => {
      nearCallbacks.delete(element);
      observer.unobserve(element);
    };
  }, [near]);
  return [ref, near] as const;
}

/**
 * A family's first example, live, in a band at the top of its card, so the index shows each component
 * rather than describing it. It mounts once in view, so a long index does not draw every chart at once, and a click away is not held up by charts
 * the reader never saw. It is a
 * picture of the example: inert, and hidden from assistive technology, since the card's link names the family.
 */
function Preview({ name }: { name: string }) {
  const [band, near] = useNear<HTMLDivElement>();
  const Component = examples[`./examples/${name}.tsx`];
  return (
    <div
      ref={band}
      data-slot="family-preview"
      aria-hidden
      className="relative h-56 shrink-0 overflow-hidden border-b bg-background mask-b-from-75%"
    >
      {near && Component && (
        // At its own size: charts measure their axes in layout pixels, so a scaled-down copy cut off its ticks. The
        // examples are responsive, so each lays out as it would in a panel this wide. The example's own card header
        // repeats what the family card says below, so the band shows the chart or table itself.
        // Safe centring: a small control sits in the middle of the band, and a tall chart starts at its top and is cut
        // at the foot, where the band fades out.
        <div
          inert
          className="pointer-events-none absolute inset-4 flex flex-col justify-center-safe [&_[data-slot=card-header]]:hidden"
        >
          <Suspense>
            <Component />
          </Suspense>
        </div>
      )}
    </div>
  );
}

/** A category's families as tiles to pick from, so the page is a map rather than every example at once. */
export function FamilyIndex({ page }: { page: Page }) {
  return (
    // A map of separate links, each its own tile in a hairline: blocks of data sit open, but a link reads as one
    // thing to press.
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {page.families.map((family) => {
        const count = family.examples?.length ?? 0;
        const first = family.examples?.[0];
        return (
          <li
            key={family.id}
            data-slot="family-tile"
            className="relative flex flex-col border transition-colors has-[a:hover]:border-foreground/40 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring"
          >
            {first && page.layout === "index" && <Preview name={first.name} />}
            <div className="flex flex-1 flex-col gap-1 p-4">
              {/* Only the title is a link, stretched over the tile: the live preview holds links of its own, and a
                link inside a link is invalid. */}
              <h3 className="font-medium">
                <a href={`#/${page.id}/${family.id}`} className="outline-none after:absolute after:inset-0">
                  {family.title}
                </a>
              </h3>
              <p className="text-sm text-muted-foreground">{family.lead}</p>
              <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-xs text-muted-foreground">
                <span className="truncate font-mono">{family.imports?.[0]}</span>
                {count > 1 && <span className="shrink-0">{count} examples</span>}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
