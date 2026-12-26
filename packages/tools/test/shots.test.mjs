import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vite-plus/test";

const shots = fileURLToPath(new URL("../shots.mjs", import.meta.url));
const execFileAsync = promisify(execFile);
// The page's font must be a loaded Geist, Siyahi's page face off Apple devices, for the font check to pass.
const geist = readFileSync(
  fileURLToPath(import.meta.resolve("@fontsource-variable/geist/files/geist-latin-wght-normal.woff2")),
).toString("base64");
const MODES = [
  { name: "1920-light", width: 1920 },
  { name: "1920-dark", width: 1920 },
  { name: "768-light", width: 768 },
  { name: "768-dark", width: 768 },
  { name: "440-light", width: 440 },
  { name: "440-dark", width: 440 },
  { name: "390-light", width: 390 },
  { name: "390-dark", width: 390 },
];

const PAGE_FONT = `@font-face { font-family: "Geist"; src: url(data:font/woff2;base64,${geist}); }
  body { margin: 0; font-family: "Geist"; }`;

// A 36px toolbar that scrolls sideways, whose button's tap area reaches 4px past it, as a compact toggle's does on a
// touchscreen.
/** @param {string} overflowY the row's own overflow-y declaration, or none */
const toolbarRow = (overflowY) => `<main style="padding: 16px"><h1>Page</h1>
  <div data-slot="toolbar" style="display: flex; height: 36px; overflow-x: auto; ${overflowY}">
    <button style="position: relative; height: 36px">1M<span style="position: absolute; inset: -4px 0"></span></button>
  </div></main>`;

// A table 342px wider than its box on a 390px phone.
/** @param {string} style the scroll box's own style */
const wideTable = (style) => `<main style="padding: 16px"><section><h2>Stores</h2><h1>Page</h1>
  <div style="overflow-x: auto; ${style}"><table style="width: 700px; height: 90px"><tr><td>Kochi</td></tr></table></div>
</section></main>`;

// A card header in stock shadcn's shape: the title and a two-item toggle in
// columns, inside a card that hides its overflow. The document never scrolls
// sideways, so only the cut-off check can see the toggle run past the edge.
/** @param {string} columns grid-template-columns of the header */
const card = (columns) => `<main style="padding: 16px"><h1>Card</h1>
  <div style="overflow: hidden; border: 1px solid">
    <div style="display: grid; grid-template-columns: ${columns}">
      <p style="min-width: 120px">Return against the index</p>
      <div style="display: flex"><button style="width: 150px">Cumulative return</button><button style="width: 150px">Monthly return</button></div>
    </div>
  </div></main>`;

/**
 * Writes a page with the given body, in Geist unless `style` says otherwise,
 * runs siyahi-shots on it, and returns the run with the width and height of
 * each PNG it wrote per mode.
 * @param {string} body
 * @param {string} [style]
 * @param {string[]} [flags] more siyahi-shots arguments
 */
async function shoot(body, style = PAGE_FONT, flags = []) {
  const dir = mkdtempSync(path.join(tmpdir(), "siyahi-shots-"));
  try {
    const page = path.join(dir, "page.html");
    writeFileSync(page, `<!doctype html><style>${style}</style>${body}`);
    const out = path.join(dir, "shots");
    mkdirSync(out);
    // execFile rejects on a non-zero exit, with the exit code and output on the error.
    const run = await execFileAsync(process.execPath, [shots, pathToFileURL(page).href, "--out", out, ...flags]).then(
      ({ stdout, stderr }) => ({ status: 0, stdout, stderr }),
      (/** @type {{ code: number, stdout: string, stderr: string }} */ error) => ({ status: error.code, ...error }),
    );
    const pngs = readdirSync(out).toSorted();
    /** @type {Map<string, { width: number, height: number }>} */
    const dimensions = new Map();
    for (const name of pngs) {
      const png = readFileSync(path.join(out, name));
      dimensions.set(name, { width: png.readUInt32BE(16), height: png.readUInt32BE(20) });
    }
    /** @param {string} mode */
    const sizesOf = (mode) =>
      pngs
        .filter((name) => name.includes(`-${mode}`))
        .map((name) => /** @type {{ width: number, height: number }} */ (dimensions.get(name)));
    return { status: run.status, output: run.stdout + run.stderr, sizesOf };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Writes a --script module whose function runs the given statements with `page` and `mode`, and returns its path.
 * @param {string} steps
 */
function script(steps) {
  const file = path.join(mkdtempSync(path.join(tmpdir(), "siyahi-shots-script-")), "steps.mjs");
  writeFileSync(file, `export default async (page, mode) => { ${steps} };`);
  return file;
}

// Each case is its own siyahi-shots process, mostly waiting on the page to settle, so they run side by side.
// A page whose one canvas runs `frames`, drawing on `c`.
const canvasPage = (/** @type {string} */ frames) => `<main style="padding:16px"><h1>Canvas</h1>
  <canvas width="300" height="100"></canvas></main>
  <script>
    const c = document.querySelector("canvas").getContext("2d");
    c.font = "16px monospace";
    ${frames}
  </script>`;

describe.concurrent("siyahi-shots", { timeout: 120_000 }, () => {
  it("waits for the requested readiness state after the heading appears", async () => {
    const server = createServer((_request, response) => {
      response.setHeader("Content-Type", "text/javascript");
      response.end(`setTimeout(() => {
        document.querySelector("main").style.height = "3000px";
        document.querySelector('[role="status"]').remove();
      }, 700);`);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
    const address = /** @type {import("node:net").AddressInfo} */ (server.address());
    try {
      const run = await shoot(
        `<main style="box-sizing:border-box;padding:16px"><h1>Ready heading</h1><p role="status">Loading examples…</p></main>
          <script async src="http://127.0.0.1:${address.port}/content.js"></script>`,
        PAGE_FONT,
        ["--widths", "390-light", "--wait-for", 'main:not(:has([role="status"]:text-is("Loading examples…"))) h1'],
      );
      expect(run.status, run.output).toBe(0);
      expect(run.sizesOf("390-light")).toEqual([{ width: 390, height: 3000 }]);
    } finally {
      server.closeAllConnections();
      await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve(undefined))));
    }
  });

  it("shoots in Safari's engine with --browser webkit, naming its files apart, and refuses any other browser", async () => {
    const page = '<main style="padding:16px"><h1 id="engine">Page</h1></main>';
    const engine = script("return page.context().browser().browserType().name()");
    const run = await shoot(page, PAGE_FONT, ["--widths", "390-dark", "--browser", "webkit", "--script", engine]);
    expect(run.status, run.output).toBe(0);
    expect(run.output).toContain('data="webkit"');
    expect(run.sizesOf("390-dark-webkit")).toEqual([{ width: 390, height: 844 }]);
    const wrong = await shoot(page, PAGE_FONT, ["--browser", "safari"]);
    expect(wrong.status).toBe(2);
    expect(wrong.output).toContain("--browser must be chromium or webkit");
  });

  it("loads different pages concurrently and still captures every mode", async () => {
    /** @type {import("node:http").ServerResponse[]} */
    const pending = [];
    const server = createServer((_request, response) => {
      pending.push(response);
      // Neither page can load until the other has been requested.
      if (pending.length === 2) {
        for (const reply of pending.splice(0)) {
          reply.setHeader("Content-Type", "text/html");
          reply.end(`<!doctype html><style>${PAGE_FONT}</style><main style="padding:16px"><h1>Concurrent</h1></main>`);
        }
      }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
    const address = /** @type {import("node:net").AddressInfo} */ (server.address());
    const out = mkdtempSync(path.join(tmpdir(), "siyahi-shots-concurrent-"));
    try {
      const { stdout } = await execFileAsync(
        process.execPath,
        [shots, `http://127.0.0.1:${address.port}/one`, `http://127.0.0.1:${address.port}/two`, "--out", out],
        { timeout: 30_000 },
      );
      expect(stdout.match(/^ok /gm)).toHaveLength(2 * MODES.length);
      for (const page of ["one", "two"]) {
        for (const { name } of MODES) expect(readdirSync(out)).toContain(`${page}-${name}.png`);
      }
    } finally {
      server.closeAllConnections();
      await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve(undefined))));
      rmSync(out, { recursive: true, force: true });
    }
  });

  it("fails a table whose frozen column occupies most of its scrolling window", async () => {
    const run = await shoot(
      `<main style="padding:16px"><h1>Frozen table</h1><div style="overflow:auto"><table style="width:1200px;table-layout:fixed"><tr><td style="position:sticky;left:0;box-sizing:border-box;width:300px;background:white">Instrument</td><td>Value</td><td>Change</td></tr></table></div></main>`,
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(run.status, run.output).toBe(1);
    expect(run.output).toContain("frozen columns occupy 300 of 358px");
  });

  it("captures a width in the one scheme it names", async () => {
    const run = await shoot('<main style="padding:16px"><h1>Two</h1></main>', PAGE_FONT, [
      "--widths",
      "1440-light,390-dark",
    ]);
    expect(run.status, run.output).toBe(0);
    expect(run.output.match(/^ok {2} \S+/gm)).toEqual(["ok   1440-light", "ok   390-dark"]);
  });

  it("rejects a width that names no known scheme", async () => {
    const run = await shoot("<main><h1>None</h1></main>", PAGE_FONT, ["--widths", "390-sepia"]);
    expect(run.status).toBe(2);
    expect(run.output).toContain("--widths must be");
  });

  it("accepts a positive --concurrency and rejects values outside 1..16", async () => {
    const ok = await shoot('<main style="padding:16px"><h1>Fast</h1></main>', PAGE_FONT, [
      "--widths",
      "390-light",
      "--concurrency",
      "4",
    ]);
    expect(ok.status, ok.output).toBe(0);
    expect(ok.sizesOf("390-light")).toEqual([{ width: 390, height: 844 }]);
    for (const bad of ["0", "17", "abc"]) {
      const rejected = await shoot("<main><h1>Bad</h1></main>", PAGE_FONT, ["--concurrency", bad]);
      expect(rejected.status).toBe(2);
      expect(rejected.output).toContain("--concurrency must be an integer between 1 and 16");
    }
  });

  it("captures caller-selected intermediate widths in both schemes", async () => {
    const run = await shoot('<main style="padding:16px"><h1>Tablet</h1></main>', PAGE_FONT, ["--widths", "768,1366"]);
    expect(run.status, run.output).toBe(0);
    expect(run.sizesOf("768-light")).toEqual([{ width: 768, height: 1080 }]);
    expect(run.sizesOf("1366-dark")).toEqual([{ width: 1366, height: 1080 }]);
    expect(run.sizesOf("390-light")).toEqual([]);
  });

  it("writes a page taller than 16,000px as segments that cover all of it", async () => {
    const run = await shoot(
      `<main style="box-sizing: border-box; height: 25000px; padding: 16px"><h1>Tall</h1></main>`,
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(run.status, run.output).toBe(0);
    expect(run.sizesOf("390-light")).toEqual([
      { width: 390, height: 12500 },
      { width: 390, height: 12500 },
    ]);
  });

  it("waits for content that arrives after the network goes quiet", async () => {
    const late = `<main style="box-sizing: border-box; height: 3000px; padding: 16px"><h1>Late</h1></main>`;
    const run = await shoot(
      `<script>setTimeout(() => document.body.insertAdjacentHTML("beforeend", '${late}'), 800)</script>`,
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(run.status, run.output).toBe(0);
    expect(run.sizesOf("390-light")).toEqual([{ width: 390, height: 3000 }]);
  });

  it("fails a page whose card cuts off a toggle at 390", async () => {
    const run = await shoot(card("1fr auto"), PAGE_FONT, ["--widths", "1920-light,390-light"]);
    expect(run.status, run.output).toBe(1);
    expect(run.output).toMatch(/390-light .*clipped=1/);
    expect(run.output).toContain('button "Monthly return" by 64px is cut off by an overflow: hidden box');
    expect(run.output).toMatch(/ok {3}1920-light .*clipped=0/);
  });

  it("ignores aria-hidden form controls clipped for form submission", async () => {
    const run = await shoot(
      `<main style="padding: 16px"><h1>Select</h1>
      <div style="margin-left: 32px; overflow: hidden">
        <button>All accounts</button>
        <input aria-hidden="true" style="position: fixed; top: 0; left: 0; width: 1px; height: 1px; clip-path: inset(50%)">
        <select aria-hidden="true" style="position: fixed; top: 0; left: 0; width: 1px; height: 1px; clip: rect(0, 0, 0, 0)"><option>All</option></select>
        <textarea aria-hidden="true" style="position: fixed; top: 0; left: 0; width: 1px; height: 1px; clip-path: inset(50%)"></textarea>
      </div></main>`,
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(run.status, run.output).toBe(0);
    expect(run.output).toMatch(/390-light .*clipped=0/);
  });

  it("leaves screen-reader-only text out of the gutter, as a closed dialog's title", async () => {
    const run = await shoot(
      `<main style="padding: 16px"><h1>Page</h1>
      <div style="position: absolute; left: 0; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0)">
        <h2>Search the catalogue</h2><p>Find a page by name</p>
      </div></main>`,
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(run.status, run.output).toBe(0);
    expect(run.output).toMatch(/390-light .*gutter=16\//);
  });

  it("still checks visible aria-hidden controls and descendants of aria-hidden containers", async () => {
    const run = await shoot(
      `<main style="padding: 16px"><h1>Visible controls</h1>
      <div style="width: 100px; overflow: hidden">
        <input aria-hidden="true" style="width: 200px">
        <div aria-hidden="true"><button style="width: 200px">Visible descendant</button></div>
        <input style="position: fixed; top: 0; left: 0; width: 1px; height: 1px; clip-path: inset(50%)">
      </div></main>`,
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(run.status, run.output).toBe(1);
    expect(run.output).toMatch(/390-light .*clipped=3/);
    expect(run.output).toContain('button "Visible descendant" by 100px is cut off');
  });

  it("passes the same card with the toggle under the title", async () => {
    const run = await shoot(card("1fr"), PAGE_FONT, ["--widths", "390-light"]);
    expect(run.status, run.output).toBe(0);
  });

  it("emulates touch on phone widths so pointer: coarse rules apply, and keeps desktop fine", async () => {
    const run = await shoot(
      `<main style="padding: 16px"><h1>Touch</h1><button>Tap</button></main>`,
      `${PAGE_FONT} button { height: 28px; } @media (pointer: coarse) { button { height: 44px; } }`,
      [
        "--widths",
        "1920,440",
        "--script",
        script(`return await page.evaluate((name) => ({
          mode: name,
          coarse: matchMedia("(pointer: coarse)").matches,
          height: Math.round(document.querySelector("button").getBoundingClientRect().height),
        }), mode.name);`),
      ],
    );
    expect(run.status, run.output).toBe(0);
    expect(run.output).toContain('data={"mode":"1920-light","coarse":false,"height":28}');
    expect(run.output).toContain('data={"mode":"440-light","coarse":true,"height":44}');
  });

  it("fails a heading squeezed into a narrow vertical column beside controls, and passes when stacked", async () => {
    const squeezed = `<main style="padding: 16px"><h1>Page</h1>
      <div data-slot="card" style="width: 100%">
        <div style="display: grid; grid-template-columns: 1fr auto; gap: 4px">
          <div data-slot="card-title">When to buy and when to sell (GOLDM price chart)</div>
          <div style="width: 310px; height: 44px">controls</div>
        </div>
      </div></main>`;
    const failed = await shoot(squeezed, PAGE_FONT, ["--widths", "440-light"]);
    expect(failed.status, failed.output).toBe(1);
    expect(failed.output).toContain('div "When to buy and when to sell (GOLDM pric" is squeezed to');

    const stacked = squeezed.replace("grid-template-columns: 1fr auto", "grid-template-columns: 1fr");
    const passed = await shoot(stacked, PAGE_FONT, ["--widths", "440-light"]);
    expect(passed.status, passed.output).toBe(0);
  });

  it("fails a table that runs past its box unseen, and passes once its edge fades", async () => {
    const failed = await shoot(wideTable(""), PAGE_FONT, ["--widths", "390-light"]);
    expect(failed.status, failed.output).toBe(1);
    expect(failed.output).toContain('"Stores" hides 342px past its edge with no sign that it scrolls');
    const passed = await shoot(wideTable("mask-image: linear-gradient(to right, #000 90%, transparent)"), PAGE_FONT, [
      "--widths",
      "390-light",
    ]);
    expect(passed.status, passed.output).toBe(0);
  });

  it("fails a row that scrolls sideways and can also be dragged up and down, and passes once it cannot", async () => {
    const failed = await shoot(toolbarRow(""), PAGE_FONT, ["--widths", "390-light"]);
    expect(failed.status, failed.output).toBe(1);
    // The stray overflow is a few pixels, whatever the browser's rounding of the tap area.
    expect(failed.output).toMatch(
      /\[data-slot="toolbar"\] "1M" scrolls sideways and also up and down by [1-4]px in its 36px row/,
    );

    const passed = await shoot(toolbarRow("overflow-y: hidden"), PAGE_FONT, ["--widths", "390-light"]);
    expect(passed.status, passed.output).toBe(0);
  });

  it("fails a card whose lone badge in the action runs past the edge at 390", async () => {
    const run = await shoot(
      `<main style="padding: 16px"><h1>Card</h1>
      <div style="overflow: clip; border: 1px solid">
        <div style="display: grid; grid-template-columns: 1fr auto">
          <div data-slot="card-title" style="min-width: 120px">Return</div>
          <div data-slot="card-action"><span data-slot="badge" style="display: inline-block; width: 300px">Beats the index</span></div>
        </div>
      </div></main>`,
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(run.status, run.output).toBe(1);
    expect(run.output).toContain('span "Beats the index" by 64px is cut off by an overflow: clip box');
  });

  it("runs --script in every mode, prints what it returns and measures the page as the script left it", async () => {
    const run = await shoot(
      `<main style="padding: 16px"><h1>Details</h1>
        <button onclick="document.querySelector('section').hidden = false">Show details</button>
        <section hidden style="position: absolute; top: 0; height: 3000px"><p>Opened by the script</p></section></main>`,
      PAGE_FONT,
      [
        "--widths",
        "1920-light,390-dark",
        "--script",
        script(`await page.getByRole("button", { name: "Show details" }).click();
          return { mode: mode.name, text: await page.locator("p").innerText() };`),
      ],
    );
    expect(run.status, run.output).toBe(0);
    expect(run.output).toContain('data={"mode":"390-dark","text":"Opened by the script"}');
    expect(run.sizesOf("1920-light")).toEqual([{ width: 1920, height: 3000 }]);
  });

  it("exits 2 when --script is missing or does not parse, as for any other bad argument", async () => {
    const broken = path.join(mkdtempSync(path.join(tmpdir(), "siyahi-shots-script-")), "broken.mjs");
    writeFileSync(broken, "export default async (page => {");
    for (const file of [path.join(tmpdir(), "no-such-script.mjs"), broken]) {
      const run = await shoot('<main style="padding: 16px"><h1>Page</h1></main>', PAGE_FONT, ["--script", file]);
      expect(run.status, run.output).toBe(2);
      expect(run.output).toContain(`--script ${file} did not load`);
    }
  });

  it("measures a page --script ran on at the mode's screen height, not the page's", async () => {
    // The side padding shrinks with the screen's height: 8px on an 844px phone, 30px on a screen 3000px tall.
    const run = await shoot(
      `<main style="box-sizing: border-box; height: 3000px; padding: 16px calc(30px - (3000px - 100vh) / 100)"><h1>Tall</h1><p>Body text</p></main>`,
      PAGE_FONT,
      ["--script", script(""), "--widths", "390-light"],
    );
    expect(run.status, run.output).toBe(1);
    expect(run.output).toContain("left gutter is 8px");
  });

  it("fails a page where one piece of text sits over another, naming both", async () => {
    const run = await shoot(
      `<main style="padding:16px;position:relative"><h1>Chart</h1>
        <span style="position:absolute;left:16px;top:80px">entries allowed</span>
        <span style="position:absolute;left:40px;top:84px">out</span></main>`,
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(run.status).toBe(1);
    expect(run.output).toContain('text "entries allowed" overlaps "out"');
  });

  it("ignores page text behind a floating bar, while still failing overlapping text inside the bar", async () => {
    const clean = await shoot(
      `<main style="padding:16px"><h1>Dashboard</h1>
        ${Array.from({ length: 40 }, (_, i) => `<p style="margin:16px 0">Section ${i + 1} figure for the period</p>`).join("")}
        <div role="toolbar" data-slot="floating-bar" style="position:sticky;bottom:16px;margin:0 auto;width:fit-content;background:#fff;border:1px solid #000;padding:4px 8px">
          <span>Nifty 50</span> <button>1D</button> <button>1Y</button>
        </div></main>`,
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(clean.status, clean.output).toBe(0);
    const broken = await shoot(
      `<main style="padding:16px"><h1>Dashboard</h1>
        <div role="toolbar" data-slot="floating-bar" style="position:relative;height:40px">
          <span style="position:absolute;left:8px;top:8px">Nifty 50</span>
          <span style="position:absolute;left:20px;top:10px">1Y</span>
        </div></main>`,
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(broken.status, broken.output).toBe(1);
    expect(broken.output).toContain('text "Nifty 50" overlaps "1Y"');
  });

  it("fails words a canvas draws over each other, and forgets those a later fill covered", async () => {
    const overlapping = await shoot(canvasPage(`c.fillText("range", 10, 40); c.fillText("in", 20, 44);`), PAGE_FONT, [
      "--widths",
      "390-light",
    ]);
    expect(overlapping.status).toBe(1);
    expect(overlapping.output).toContain('text "range" overlaps "in"');
    const redrawn = await shoot(
      canvasPage(`c.fillText("range", 10, 40); c.fillText("in", 20, 44);
        c.fillStyle = "white"; c.fillRect(0, 0, 300, 50);
        c.fillText("range", 10, 40); c.fillText("range", 10, 40);
        c.fillText("200", 200, 80); c.beginPath(); c.roundRect(190, 62, 60, 26, 4); c.fill(); c.fillText("189", 202, 82);`),
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(redrawn.status, redrawn.output).toBe(0);
  });

  it("fails a page that throws or logs a console error", async () => {
    const run = await shoot(
      `<main style="padding: 16px"><h1>Broken</h1></main>
        <script>console.error("no rows for the chart"); throw new Error("chart failed to load");</script>`,
      PAGE_FONT,
      ["--widths", "390-light"],
    );
    expect(run.status, run.output).toBe(1);
    expect(run.output).toContain("page error: chart failed to load");
    expect(run.output).toContain("console error: no rows for the chart");
  });

  // A page that names the font and loads no font file: its font CSS never arrived.
  const UNLOADED = `body { margin: 0; font-family: "Geist", system-ui, sans-serif; }`;

  it("fails a page that names the font and loads no font file", async () => {
    const run = await shoot(`<main style="padding: 16px"><h1>No font</h1></main>`, UNLOADED, ["--widths", "390-light"]);
    expect(run.status, run.output).toBe(1);
    expect(run.output).toContain("Geist is named but never loaded");
  });

  it("fails a page whose @font-face for the font never loads", async () => {
    const run = await shoot(
      `<main style="padding: 16px"><h1>Broken</h1></main>`,
      `@font-face { font-family: "Geist"; src: url(missing.woff2); } body { margin: 0; font-family: "Geist", sans-serif; }`,
      ["--widths", "390-light"],
    );
    expect(run.status, run.output).toBe(1);
    expect(run.output).toContain("Geist is named but never loaded");
  });

  it("names the web font behind the Apple system face that leads the stack, on a device without that face", async () => {
    const run = await shoot(
      `<main style="padding: 16px"><h1>Apple first</h1></main>`,
      PAGE_FONT.replace(
        'body { margin: 0; font-family: "Geist"; }',
        'body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Geist", sans-serif; }',
      ),
      ["--widths", "390-light"],
    );
    expect(run.status, run.output).toBe(0);
    expect(run.output).toContain("font=Geist ");
  });

  it("builds a page file and shoots it inside the page frame's gutter", async () => {
    // A page with no padding of its own, outside any project.
    const dir = mkdtempSync(path.join(tmpdir(), "siyahi-shots-page-"));
    try {
      const page = path.join(dir, "flows.tsx");
      writeFileSync(
        page,
        `import { PageHeader } from "@siyahi/ui";
export default function Flows() {
  return <div><PageHeader title="Flows" /><p>Rows reach the edge without a frame.</p></div>;
}
`,
      );
      const out = path.join(dir, "shots");
      // Run in this package, which has @siyahi/ui installed, as a consumer's project.
      const run = await execFileAsync(process.execPath, [shots, page, "--out", out, "--widths", "390-light"], {
        cwd: fileURLToPath(new URL("..", import.meta.url)),
      }).then(
        ({ stdout }) => ({ status: 0, output: stdout }),
        (/** @type {{ code: number, stdout: string, stderr: string }} */ error) => ({
          status: error.code,
          output: error.stdout + error.stderr,
        }),
      );
      expect(run.output).toMatch(/^ok +390-light +gutter=16\/16 /m);
      expect(run.status).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
