import { fileURLToPath } from "node:url";
import { noMocking, recommended as siyahiRules } from "@siyahi/tools/lint";
import { defineConfig } from "vite-plus";

// shadcn core files are refreshed with `shadcn add --overwrite`, so they are
// never formatted, linted or edited here.
const SHADCN_CORE = ["packages/ui/src/components/ui/**", "packages/ui/src/hooks/use-mobile.ts"];
// Registry add-ons stay as close to their upstream copy as our few edits
// allow: not formatted, and linted only for colour and optional-prop rules, in
// a pass of their own (`lint:registry`, config in .oxlintrc.registry.json).
const REGISTRY = "packages/ui/src/components/registry/**";
const GENERATED = [
  "packages/ui/agents/**",
  "packages/ui/styles/shadcn.css",
  "packages/ui/styles/fallback-fonts.css",
  "packages/ui/styles/geist.css",
  "packages/ui/styles/jetbrains-mono.css",
  "packages/ui/registry.lock.json",
  "packages/ui/src/index.ts",
  "packages/ui/README.md",
  "packages/ui/DESIGN.md",
  "packages/*/LICENSE",
  "packages/*/THIRD_PARTY_NOTICES.md",
];

export default defineConfig({
  resolve: {
    // Tests import @siyahi/ui source files, which use the package's own alias,
    // and catalogue examples, which import the package; both resolve to source
    // so the tests need no build.
    alias: [
      { find: /^@siyahi\/ui$/, replacement: fileURLToPath(new URL("./packages/ui/src/index.ts", import.meta.url)) },
      { find: /^@siyahi\/ui\/(.*)$/, replacement: fileURLToPath(new URL("./packages/ui/src/$1", import.meta.url)) },
    ],
  },
  test: {
    projects: [
      // Package and happy-dom catalogue tests never open the catalogue server, skipping its build and warm-up.
      { extends: true, test: { name: "packages", include: ["packages/*/test/**/*.test.{ts,tsx,mjs}"] } },
      {
        extends: true,
        test: {
          name: "catalogue-unit",
          include: [
            "apps/catalogue/test/accordion.test.tsx",
            "apps/catalogue/test/app-sidebar.test.tsx",
            "apps/catalogue/test/data-table.test.tsx",
          ],
        },
      },
      {
        extends: true,
        test: {
          name: "catalogue",
          include: ["apps/*/test/**/*.test.tsx"],
          exclude: [
            "apps/catalogue/test/accordion.test.tsx",
            "apps/catalogue/test/app-sidebar.test.tsx",
            "apps/catalogue/test/data-table.test.tsx",
          ],
          // One catalogue server for every browser suite (apps/catalogue/test/serve-catalogue.ts).
          globalSetup: ["apps/catalogue/test/serve-catalogue.ts"],
        },
      },
    ],
  },
  fmt: {
    printWidth: 120,
    ignorePatterns: [...SHADCN_CORE, REGISTRY, ...GENERATED, "**/dist/**", "pnpm-lock.yaml", "shots/**", "cls/**"],
    sortPackageJson: {},
  },
  lint: {
    ignorePatterns: [...SHADCN_CORE, REGISTRY, "packages/ui/agents/**", "**/dist/**", "shots/**", "cls/**"],
    plugins: ["eslint", "oxc", "react", "unicorn", "typescript", "import"],
    jsPlugins: ["@siyahi/tools/lint"],
    settings: {
      shadcn: { ui: "@siyahi/ui", themeImports: ["^@siyahi/ui/"] },
    },
    categories: {
      correctness: "error",
      suspicious: "error",
      perf: "warn",
    },
    rules: {
      ...noMocking,
      "react/react-in-jsx-scope": "off",
      "import/no-cycle": "error",
      "import/no-unassigned-import": ["error", { allow: ["**/*.css"] }],
      // The scripts walk one page, one mode at a time on purpose.
      "eslint/no-await-in-loop": "off",
    },
    overrides: [
      {
        files: ["apps/catalogue/src/**", "packages/ui/src/components/siyahi/**", "packages/ui/src/lib/**"],
        rules: siyahiRules,
      },
      {
        // Siyahi's own compositions are the design system: styling the
        // components they wrap is their job, not a restyle.
        files: ["packages/ui/src/**"],
        // A page under exactOptionalPropertyTypes can pass undefined to any optional prop the package declares.
        rules: { "siyahi/no-restyle": "off", "siyahi/optional-accepts-undefined": "error" },
      },
      {
        // Existing tests that use Vitest's `vi` for fake timers / clipboard stubs,
        // Intl/Date cache spies, or Playwright fault injection. New tests stay under `noMocking`.
        files: [
          "apps/catalogue/test/catalogue.test.tsx",
          "packages/ui/test/copy-button.test.tsx",
          "packages/ui/test/format.test.ts",
          "packages/ui/test/lightweight-chart.test.ts",
          "packages/ui/test/performance.test.tsx",
        ],
        rules: {
          "no-restricted-imports": "off",
          "no-restricted-properties": "off",
        },
      },
    ],
    options: {
      reportUnusedDisableDirectives: "error",
    },
  },
});
