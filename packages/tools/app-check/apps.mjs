// @ts-check
// The apps `pnpm check:apps` opens, each at every page a reader can reach from its navigation. A new page is added
// here, or the check never sees it.
import { homedir } from "node:os";
import path from "node:path";

/**
 * @typedef {object} App
 * @property {string} name
 * @property {string} dir its npm project, in the owner's checkout; the check works on a copy
 * @property {Record<string, string>} env set while it builds
 * @property {string | null} api the running API its pages read, or null when it needs none
 * @property {Record<string, unknown>} [sample] made-up JSON answers by path, for an app whose API holds private pages
 * @property {string} [bundle] the folder of the build that holds its index.html, when not the build itself
 * @property {string[]} routes as they follow the origin: a hash route, or a path
 */

const code = path.join(homedir(), "code");

/** @type {App[]} */
export const APPS = [
  {
    name: "the-book",
    dir: path.join(code, "trading-desk/dashboard"),
    // Its demo build shows made-up holdings, so no picture holds a real position.
    env: { VITE_DEMO: "1" },
    api: null,
    routes: [
      "holdings",
      "realized",
      "mf-holdings",
      "money",
      "check",
      "discipline",
      "flow",
      "screens",
      "market",
      "waves",
    ].map((id) => `/#/${id}`),
  },
  {
    name: "market-view",
    dir: path.join(code, "market-view/web"),
    env: {},
    api: "http://127.0.0.1:9310",
    routes: [
      "/strategies",
      "/strategies/positions",
      "/strategies/fills",
      "/strategies/gold_dual_trend_v1",
      "/assets/gold",
      "/market",
      "/market/nifty-em",
      "/market/sectors",
      "/market/breadth",
      "/market/flows",
      "/market/waves",
    ].map((route) => `/#${route}`),
  },
  {
    name: "dash",
    dir: path.join(code, "dash"),
    env: {},
    api: null,
    // Its API lists the owner's published pages, so the check brings documents of its own.
    sample: {
      "/api/documents": {
        items: [
          { id: "sample", kind: "markdown", folder: "Guides", title: "How the shop counts stock", date: "2026-11-20" },
          { id: "prices", kind: "page", folder: "Reports", title: "Bread prices this winter", date: "2026-12-02" },
          { id: "ovens", kind: "page", folder: "Reports", title: "What the new ovens cost to run", date: "2026-10-14" },
        ],
      },
      "/api/documents/sample": {
        filename: "sample.md",
        title: "How the shop counts stock",
        folder: "Guides",
        images: [],
        markdown: [
          "# How the shop counts stock",
          "Every shelf is counted on Friday, after closing. The count goes in the **stock book**.",
          "## What to write down",
          "| Item | Unit | Low when under |\n| --- | --- | ---: |\n| Flour | 25 kg sack | 12 |\n| Butter | 500 g block | 40 |",
          "1. Count the shelf.\n2. Count the store room.\n3. Add the two.",
          "> A count that differs from the till by more than two is done again.",
          "```sh\nstock count --shelf 4 --by Friday\n```",
        ].join("\n\n"),
      },
    },
    bundle: "client",
    routes: ["/", "/docs/sample"],
  },
];
