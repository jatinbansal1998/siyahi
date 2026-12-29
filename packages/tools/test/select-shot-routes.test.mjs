import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";
import { buildMatrix, parseCatalogueRoutes, planScreenshots } from "../../../.github/scripts/select-shot-routes.mjs";

const rootDir = fileURLToPath(new URL("../../..", import.meta.url));

describe("select-shot-routes", () => {
  it("maps every catalogue page and every example file on disk", () => {
    const parsed = parseCatalogueRoutes(rootDir);
    expect(parsed).not.toBeNull();
    if (!parsed) return;

    const diskExamples = readdirSync(path.join(rootDir, "apps/catalogue/src/examples"))
      .filter((name) => name.endsWith(".tsx"))
      .map((name) => `apps/catalogue/src/examples/${name}`);

    for (const file of diskExamples) {
      expect(parsed.exampleToRoutes.get(file)?.size ?? 0, `unmapped example ${file}`).toBeGreaterThan(0);
    }
    expect(parsed.allRoutes).toContain("#/overview");
    expect(parsed.allRoutes).toContain("#/overview/install");
    expect(parsed.allRoutes).toContain("#/data/flow-chart");
    expect(parsed.allRoutes).toContain("#/inputs/period-stepper");
    expect(parsed.allRoutes.length).toBeGreaterThanOrEqual(75);
  });

  it("skips when every changed file is non-visual (tests, docs, lint, CI)", () => {
    const plan = planScreenshots({
      rootDir,
      changedFiles: [
        "apps/catalogue/test/time-series-chart.test.tsx",
        "packages/tools/lint/index.mjs",
        "DESIGN.md",
        ".github/workflows/ci.yml",
      ],
    });
    expect(plan.mode).toBe("skip");
    expect(plan.routes).toEqual([]);
    expect(plan.matrix).toEqual({ include: [] });
  });

  it("scopes leaf UI components to their family route and parent category index", () => {
    const flowChart = planScreenshots({
      rootDir,
      changedFiles: ["packages/ui/src/components/siyahi/flow-chart.tsx", "apps/catalogue/test/flow-chart.test.tsx"],
    });
    expect(flowChart.mode).toBe("scoped");
    expect(flowChart.routes).toEqual(["#/data", "#/data/flow-chart"]);
    expect(flowChart.matrix.include).toHaveLength(2);

    const periodStepper = planScreenshots({
      rootDir,
      changedFiles: ["packages/ui/src/components/siyahi/period-stepper.tsx"],
    });
    expect(periodStepper.mode).toBe("scoped");
    expect(periodStepper.routes).toEqual(["#/inputs", "#/inputs/period-stepper"]);
    expect(periodStepper.matrix.include).toHaveLength(2);
  });

  it("traces examples imported by other examples (such as overview-dashboard.tsx)", () => {
    const plan = planScreenshots({
      rootDir,
      changedFiles: ["apps/catalogue/src/examples/chart-area.tsx"],
    });
    expect(plan.mode).toBe("scoped");
    expect(plan.routes).toEqual(["#/data", "#/data/area-chart", "#/overview"]);
    expect(plan.matrix.include).toHaveLength(2);
  });

  it("scales medium scoped changes to 3 shards (2 Chromium + 1 WebKit)", () => {
    const plan = planScreenshots({
      rootDir,
      changedFiles: ["packages/ui/src/lib/chart-frame.tsx"],
    });
    expect(plan.mode).toBe("scoped");
    expect(plan.routes.length).toBeGreaterThan(10);
    expect(plan.routes.length).toBeLessThan(35);
    expect(plan.matrix.include).toHaveLength(3);
  });

  it("fails open to full (5 shards) for theme, shared chrome, tooling, deleted, or empty diffs", () => {
    const fullCases = [
      ["packages/ui/styles/siyahi.css"],
      ["packages/ui/src/components/ui/button.tsx"],
      ["packages/ui/src/lib/format.ts"],
      ["packages/tools/shots.mjs"],
      [".github/workflows/screenshots.yml"],
      [".github/scripts/select-shot-routes.mjs"],
      ["apps/catalogue/vite.config.ts"],
      ["apps/catalogue/src/shell.tsx"],
      ["packages/ui/src/components/siyahi/deleted-component.tsx"],
      ["unrecognized/file.txt"],
      [],
    ];

    for (const changedFiles of fullCases) {
      const plan = planScreenshots({ rootDir, changedFiles });
      expect(plan.mode, `expected full for ${JSON.stringify(changedFiles)}`).toBe("full");
      expect(plan.routes).toEqual([]);
      expect(plan.matrix.include).toHaveLength(5);
      expect(plan.matrix.include.filter((s) => s.browser === "chromium")).toHaveLength(3);
      expect(plan.matrix.include.filter((s) => s.browser === "webkit")).toHaveLength(2);
    }
  });

  it("sizes matrices consistently across skip, small, medium, and full plans", () => {
    expect(buildMatrix("skip", 0).include).toEqual([]);
    expect(buildMatrix("scoped", 1).include).toHaveLength(2);
    expect(buildMatrix("scoped", 10).include).toHaveLength(2);
    expect(buildMatrix("scoped", 11).include).toHaveLength(3);
    expect(buildMatrix("scoped", 34).include).toHaveLength(3);
    expect(buildMatrix("full", 0).include).toHaveLength(5);
  });
});
