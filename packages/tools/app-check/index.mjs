#!/usr/bin/env node
// @ts-check
// Shows what this checkout of Siyahi does to the real apps before it is released: `pnpm check:apps [app…]`.
//
// Each app is built twice, with the version it pins and with this checkout packed as it would be published, and
// siyahi-shots pictures every page of both. The report lists the pages that changed and any layout fault that is new.
// The catalogue cannot show this: its examples do not nest, size or fill a component the way a page does.
//
// It never runs in CI. The apps are private and this repository's run logs and artifacts are public, so everything it
// writes stays under ~/.cache/siyahi-app-check.
//
// Exits 1 on a new layout fault and 2 when it could not run. A page that only looks different exits 0: whether the
// change was meant is for a person to say.
import { execFile } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { PNG } from "pngjs";
import { APPS } from "./apps.mjs";
import { changedBands } from "./diff.mjs";

/** @typedef {import("./apps.mjs").App} App */
/** @typedef {import("./diff.mjs").Band} Band */
/** @typedef {"before" | "after"} Side */
/** @typedef {{ files: Map<string, string>, faults: Map<string, string[]> }} Shots pictures and faults, by `<page>-<mode>` */
/** @typedef {{ app: string, shot: string, before: string | null, after: string | null, heights: [number, number], bands: Band[] }} Change */

const repo = fileURLToPath(new URL("../../..", import.meta.url));
const shotsTool = fileURLToPath(new URL("../shots.mjs", import.meta.url));
const work = path.join(homedir(), ".cache/siyahi-app-check");
// A laptop and a tablet in light and a phone in dark: each layout once, and each scheme. The other pairs
// would double the slowest part of a run to show the same blocks in the same colours.
const MODES = ["1440-light", "768-light", "390-dark"];
// Both apps draw their heading at once and their figures later, under a skeleton: a page is ready when none is left.
const READY = 'body:not(:has([aria-busy="true"], [data-slot="skeleton"])) h1';
/** @type {Side[]} */
const SIDES = ["before", "after"];
const SKIP = new Set(["node_modules", "dist", "shots", ".git", ".claude"]);
const TYPES = /** @type {Record<string, string>} */ ({
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
});

const execFileAsync = promisify(execFile);

/** Says how far a run of some minutes has got. @param {string} step */
const progress = (step) => console.error(`${Math.round(performance.now() / 1000)}s  ${step}`);

/**
 * @param {string} cwd
 * @param {string} command
 * @param {string[]} args
 * @param {Record<string, string>} [env]
 */
async function run(cwd, command, args, env = {}) {
  try {
    await execFileAsync(command, args, { cwd, env: { ...process.env, ...env }, maxBuffer: 1 << 26 });
  } catch (error) {
    const { stdout = "", stderr = "" } = /** @type {{ stdout?: string, stderr?: string }} */ (error);
    throw new Error(`${command} ${args.join(" ")} failed in ${cwd}\n${`${stdout}${stderr}`.trim().slice(-2000)}`, {
      cause: error,
    });
  }
}

/** Packs this checkout as the Publish workflow does. @returns {Promise<string[]>} */
async function pack() {
  const out = path.join(work, "packages");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const both = ["--filter", "@siyahi/ui", "--filter", "@siyahi/tools"];
  await run(repo, "pnpm", [...both, "build"]);
  await run(repo, "pnpm", [...both, "pack", "--pack-destination", out]);
  return readdirSync(out).map((file) => path.join(out, file));
}

/** @param {string} project */
const installed = (project) =>
  /** @type {{ version: string }} */ (
    JSON.parse(readFileSync(path.join(project, "node_modules/@siyahi/ui/package.json"), "utf8"))
  ).version;

/**
 * Builds the app with the Siyahi it pins, then with this checkout's.
 * @param {App} app
 * @param {string[]} packages
 */
async function build(app, packages) {
  const project = path.join(work, app.name, "project");
  rmSync(path.join(work, app.name), { recursive: true, force: true });
  cpSync(app.dir, project, { recursive: true, filter: (file) => !SKIP.has(path.basename(file)) });
  /** @param {Side} side */
  const bundle = (side) =>
    run(
      project,
      "npx",
      ["--no-install", "vite", "build", "--outDir", path.join(work, app.name, side), "--emptyOutDir"],
      app.env,
    );
  const npm = ["--ignore-scripts", "--no-audit", "--no-fund", "--prefer-offline"];
  await run(project, "npm", ["ci", ...npm]);
  const pinned = installed(project);
  progress(`${app.name}: installed, with Siyahi ${pinned}`);
  await bundle("before");
  await run(project, "npm", ["install", "--no-save", ...npm, ...packages]);
  await bundle("after");
  progress(`${app.name}: built twice`);
  return pinned;
}

/**
 * Serves one build. Both builds share `answers`, so a page drawn twice reads the same figures twice even while the
 * API behind it moves on.
 * @param {App} app
 * @param {Side} side
 * @param {Map<string, Promise<{ status: number, type: string, body: Buffer }>>} answers
 */
async function serve(app, side, answers) {
  const root = path.join(work, app.name, side, app.bundle ?? "");
  const server = createServer(async (request, response) => {
    // Only ever reads: the API is the live one.
    if (request.method !== "GET") return void response.writeHead(405).end();
    const url = request.url ?? "/";
    const { pathname } = new URL(url, "http://localhost");
    const sample = app.sample?.[pathname];
    if (sample) return void response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(sample));
    // A path with no file and no extension is a page of the app's own router.
    const page = pathname === "/" || (!app.api && !path.extname(pathname));
    const file = path.join(root, page ? "index.html" : pathname);
    if (file.startsWith(root + path.sep) && existsSync(file)) {
      response.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
      return void response.end(readFileSync(file));
    }
    if (!app.api) return void response.writeHead(404).end();
    let answer = answers.get(url);
    if (!answer) {
      answer = fetch(app.api + url).then(async (reply) => ({
        status: reply.status,
        type: reply.headers.get("content-type") ?? "application/json",
        body: Buffer.from(await reply.arrayBuffer()),
      }));
      answers.set(url, answer);
    }
    try {
      const { status, type, body } = await answer;
      response.writeHead(status, { "content-type": type }).end(body);
    } catch {
      response.writeHead(502).end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  const address = /** @type {import("node:net").AddressInfo} */ (server.address());
  return { origin: `http://127.0.0.1:${address.port}`, close: () => server.close() };
}

/**
 * Pictures every page of one build with siyahi-shots, and reads its verdicts.
 * @param {App} app
 * @param {Side} side
 * @param {string} origin
 * @returns {Promise<Shots>}
 */
async function shoot(app, side, origin) {
  const out = path.join(work, app.name, `${side}-shots`);
  const urls = app.routes.map((route) => `${origin}${route}`);
  const args = [shotsTool, ...urls, "--out", out, "--widths", MODES.join(","), "--wait-for", READY];
  // It exits 1 on any layout fault, one the app already had included, so its lines are read whatever the code.
  const { stdout, stderr } = await execFileAsync(process.execPath, args, { maxBuffer: 1 << 26 }).catch(
    (/** @type {{ stdout: string, stderr: string }} */ failure) => failure,
  );
  /** @type {Shots} */
  const shots = { files: new Map(), faults: new Map() };
  let pages = 0;
  let current = "";
  for (const line of stdout.split("\n")) {
    if (/^(ok {2}|FAIL) /.test(line)) {
      pages++;
      const files = line.split(" ").filter((word) => word.startsWith(out));
      for (const file of files) shots.files.set(path.basename(file, ".png"), file);
      current = path.basename(files[0] ?? "", ".png").replace(/-(light|dark)-1$/, "-$1");
      shots.faults.set(current, []);
    } else if (line.startsWith("     ")) shots.faults.get(current)?.push(line.trim());
    // Two pictures of a page still loading can match, or differ by chance; neither says anything about Siyahi.
    if (line.includes("(--wait-for)")) throw new Error(`${app.name} ${current}: still loading after ${line.trim()}`);
  }
  const expected = urls.length * MODES.length;
  if (pages !== expected)
    throw new Error(`${app.name}: siyahi-shots pictured ${pages} of ${expected}\n${stderr.slice(-2000)}`);
  return shots;
}

/**
 * @param {string} app
 * @param {Shots} before
 * @param {Shots} after
 * @returns {Change[]}
 */
function compare(app, before, after) {
  /** @type {Change[]} */
  const changes = [];
  for (const shot of new Set([...before.files.keys(), ...after.files.keys()])) {
    const files = [before.files.get(shot) ?? null, after.files.get(shot) ?? null];
    const [old, now] = files.map((file) => (file ? PNG.sync.read(readFileSync(file)) : null));
    const bands = old && now ? changedBands(old, now) : [];
    if (old && now && bands.length === 0) continue;
    changes.push({
      app,
      shot,
      before: files[0] ?? null,
      after: files[1] ?? null,
      heights: [old?.height ?? 0, now?.height ?? 0],
      bands,
    });
  }
  return changes;
}

/** @param {string} fault */
const words = (fault) => fault.replace(/-?\d+/g, "#");

/**
 * Faults siyahi-shots finds now and did not before. A fault names pixels, which move with any change, so it is new
 * only when its words are.
 * @param {string} app
 * @param {Shots} before
 * @param {Shots} after
 */
function newFaults(app, before, after) {
  return [...after.faults].flatMap(([shot, faults]) => {
    const known = new Set((before.faults.get(shot) ?? []).map(words));
    return faults.filter((fault) => !known.has(words(fault))).map((fault) => `${app} ${shot}: ${fault}`);
  });
}

/** @param {string} text */
const escaped = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

/** @param {Change} change */
function describe({ heights: [old, now], bands, before, after }) {
  if (!before) return "new picture";
  if (!after) return "no longer pictured";
  const where = bands
    .slice(0, 3)
    .map(({ after: [from, to] }) => `${from} to ${to}`)
    .join(", ");
  const more = bands.length > 3 ? ` and ${bands.length - 3} more` : "";
  return `${old === now ? "same height" : `${old}px tall, now ${now}px`}; changed at ${where}${more}`;
}

/** @param {string | null} file @param {number} height @param {[number, number][]} rows */
const picture = (file, height, rows) =>
  file
    ? `<div class="shot"><img loading="lazy" src="${pathToFileURL(file).href}" alt="">${rows
        .map(
          ([from, to]) =>
            `<i style="top:${(from / height) * 100}%;height:${(Math.max(to - from, 1) / height) * 100}%"></i>`,
        )
        .join("")}</div>`
    : `<div class="shot">None</div>`;

/**
 * @param {Change[]} changes
 * @param {string[]} faults
 * @param {string} summary
 */
function report(changes, faults, summary) {
  const items = changes.map(
    (change) => `<details><summary><b>${escaped(`${change.app} ${change.shot}`)}</b> ${describe(change)}</summary>
<div class="pair">${picture(
      change.before,
      change.heights[0],
      change.bands.map((band) => band.before),
    )}${picture(
      change.after,
      change.heights[1],
      change.bands.map((band) => band.after),
    )}</div></details>`,
  );
  const file = path.join(work, "report.html");
  writeFileSync(
    file,
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>Siyahi in the real apps</title><style>
:root{color-scheme:light dark}body{font:14px/1.5 system-ui;margin:24px}summary{cursor:pointer;padding:6px 0}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}.shot{position:relative}img{display:block;width:100%}
i{position:absolute;left:-6px;right:-6px;border:2px solid #e0218a;box-sizing:border-box;min-height:4px;pointer-events:none}
</style><h1>Siyahi in the real apps</h1><p>${escaped(summary)} Left: the version each app uses now. Right: this checkout. Changed rows are outlined.</p>
<h2>New layout faults</h2>${faults.length ? `<ul>${faults.map((fault) => `<li>${escaped(fault)}</li>`).join("")}</ul>` : "<p>None.</p>"}
<h2>Changed pictures</h2>${items.join("\n") || "<p>None.</p>"}</html>`,
  );
  return file;
}

/**
 * @param {App} app
 * @param {string[]} packages
 */
async function check(app, packages) {
  const pinned = await build(app, packages);
  const answers = new Map();
  const servers = await Promise.all(SIDES.map((side) => serve(app, side, answers)));
  try {
    // One build at a time: siyahi-shots opens two pages at once, and both apps already run side by side. More than
    // that on the four-core Dell slows a page past its own loading, and the pictures stop being comparable.
    /** @type {Shots[]} */
    const taken = [];
    for (const [i, side] of SIDES.entries()) {
      taken.push(await shoot(app, side, servers[i]?.origin ?? ""));
      progress(`${app.name}: pictured ${side}`);
      const failed = await Promise.all(
        [...answers].map(async ([url, answer]) => ((await answer.catch(() => null))?.status === 200 ? null : url)),
      );
      // A page whose read failed is a picture of an error message, the same in both builds: it would pass unseen.
      const unread = failed.filter((url) => url !== null);
      if (unread.length) throw new Error(`${app.name}: the API did not answer ${unread.join(", ")}`);
    }
    const [before, after] = /** @type {[Shots, Shots]} */ (taken);
    return {
      changes: compare(app.name, before, after),
      faults: newFaults(app.name, before, after),
      pictures: after.files.size,
      pinned,
    };
  } finally {
    for (const server of servers) server.close();
  }
}

async function main() {
  const names = process.argv.slice(2);
  const unknown = names.filter((name) => !APPS.some((app) => app.name === name));
  if (unknown.length)
    throw new Error(`no app called ${unknown.join(", ")}; there is ${APPS.map(({ name }) => name).join(", ")}`);
  const apps = names.length ? APPS.filter(({ name }) => names.includes(name)) : APPS;
  for (const { name, dir, api } of apps) {
    if (!existsSync(dir)) throw new Error(`${name}: no checkout at ${dir}`);
    if (api)
      await fetch(api).catch(() => {
        throw new Error(`${name}: its API is not running at ${api}`);
      });
  }
  const packages = await pack();
  progress("packed this checkout");
  const results = await Promise.all(apps.map((app) => check(app, packages)));
  const changes = results.flatMap((result) => result.changes);
  const faults = results.flatMap((result) => result.faults);
  const pictures = results.reduce((sum, result) => sum + result.pictures, 0);
  const pins = apps.map(({ name }, i) => `${name} from ${results[i]?.pinned}`).join(", ");
  const summary = `${changes.length} of ${pictures} pictures changed, ${faults.length} new layout faults (${pins}).`;
  for (const change of changes) console.log(`changed  ${change.app} ${change.shot}: ${describe(change)}`);
  for (const fault of faults) console.log(`FAULT    ${fault}`);
  console.log(`${summary}\nReport: ${report(changes, faults, summary)}`);
  return faults.length ? 1 : 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 2;
}
