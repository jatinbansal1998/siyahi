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
 * @property {string | null} api the running API its pages read, or null when its build carries sample data
 * @property {string[]} routes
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
    ].map((id) => `/${id}`),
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
    ],
  },
];
