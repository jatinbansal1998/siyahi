import { FamilyIndex, FamilyView, Section } from "./example";
import { PageHeader, PageToc } from "@siyahi/ui";
import { Suspense, useEffect } from "react";
import type { Page } from "./page";
import { blocks } from "./pages/blocks";
import { components, inputs } from "./pages/components";
import { data } from "./pages/data";
import { foundations } from "./pages/foundations";
import { layout } from "./pages/layout";
import { overview } from "./pages/overview";
import { pages } from "./pages/pages";
import { useRoute } from "./route";
import { CatalogueSearch } from "./search";
import { Shell } from "./shell";

const PAGES: Page[] = [overview, foundations, components, inputs, layout, data, blocks, pages];
// Exact routes for the screenshot check: every category page, plus each family's own page
// when the category is not drawn as one stacked page.
const CATALOGUE_ROUTES = PAGES.flatMap((p) => [
  `#/${p.id}`,
  ...(p.layout === "stack" ? [] : p.families.map((f) => `#/${p.id}/${f.id}`)),
]);

function PageBody({ page }: { page: Page }) {
  if (page.layout !== "stack") return <FamilyIndex page={page} />;
  return (
    <>
      {page.families.length > 2 && (
        // On wider screens the sidebar already lists these sections; the strip serves the phone, where it is a drawer.
        <PageToc items={page.families.map(({ id, title }) => ({ id, title }))} placement="bar" className="md:hidden" />
      )}
      {page.families.map((family) => (
        <Section key={family.id} family={family} />
      ))}
    </>
  );
}

export function App() {
  const route = useRoute();
  useEffect(() => {
    document.documentElement.dataset.catalogueRoutes = JSON.stringify(CATALOGUE_ROUTES);
  }, []);
  const page = PAGES.find((p) => p.id === route.page) ?? overview;
  const family = page.families.find((f) => f.id === route.section);
  const nav = PAGES.map((p) => ({
    title: p.title,
    url: `#/${p.id}`,
    icon: p.icon,
    isActive: p.id === page.id,
    items: p.families.map((f) => ({
      title: f.title,
      url: `#/${p.id}/${f.id}`,
      isActive: p.id === page.id && f.id === family?.id,
    })),
  }));
  const trail = [{ title: page.title, href: `#/${page.id}` }];
  if (family) trail.push({ title: family.title, href: `#/${page.id}/${family.id}` });
  const { title, lead } = family ?? page;
  return (
    <Shell nav={nav} trail={trail} actions={<CatalogueSearch pages={PAGES} />}>
      {/* The title and lead show at once; only the examples wait for their code. */}
      {!family && page.header ? page.header : <PageHeader eyebrow={family && page.title} title={title} lead={lead} />}
      <Suspense fallback={<p role="status">Loading examples…</p>}>
        {family ? <FamilyView page={page} family={family} /> : <PageBody page={page} />}
      </Suspense>
    </Shell>
  );
}
