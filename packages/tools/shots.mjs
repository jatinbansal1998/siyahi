#!/usr/bin/env node
// @ts-check
// Renders pages in Playwright's Chromium, or its WebKit (Safari's engine), at 1920, 768, 440 and 390 wide, light and
// dark (with touch enabled under 768px so pointer: coarse rules apply),
// checks the layout rules every Siyahi page keeps, and writes one full-page
// PNG per page and mode. A page taller than 16,000px is written as segments
// <name>-1.png, <name>-2.png, … of equal height, which together cover it.
//
//   siyahi-shots <url | page.tsx>... [--out shots] [--gutter 16] [--font "Geist"]
//                [--chrome '[data-slot="sidebar"]'] [--wait-for h1]
//                [--widths 1920,768,440,390] [--script probe.mjs] [--browser chromium]
//                [--concurrency 2]
//
// --widths takes each width in both schemes, or in the one it names: 1440-light,390-dark.
//
// --browser webkit draws the page as Safari does, and ends each mode's name, and so its files', in -webkit: the two
// browsers' shots can share a folder.
//
// --script names a module whose default export, async (page, mode) => data,
// runs in every mode once the page is ready, at the mode's screen size: it
// clicks, hovers or types with Playwright's page, and whatever it returns is
// printed as JSON. The checks then measure the page as the script left it. The
// full-page shot comes after the viewport grows to the page's height, which can
// undo a hover, so a script takes its own picture of an interaction, in the
// state it made: await card.screenshot({ path: `hover-${mode.name}.png` }).
// A page error or console error fails the mode, with or without a script.
//
// Measures only once --wait-for (by default the page's h1) is visible, two
// animation frames have passed and the fonts are ready: a page that renders
// after the network goes quiet would otherwise be measured, and shot, at one
// screen tall.
//
// Checks: a gutter of at least --gutter px on both sides of visible text and
// cards, no sideways document scroll (also with a classic scrollbar taking its
// width), no text or control cut off at the side by a box that hides its
// overflow (a card does; the document scroll check cannot see what it cuts),
// no two pieces of visible text over each other (the page's, an SVG chart's,
// and the words a canvas chart draws; opaque sticky/floating chrome such as
// FloatingBar, PageToc and --chrome sit on their own overlay layer so page text
// scrolling behind them does not count, while text inside the same layer is
// still checked), no chart or table wider than its box without a fade at the
// edge to say so, no stuck left edge fade at scrollLeft 0, no zero-dimension
// SVG/canvas chart, and --font as the loaded body font.
// Exempt from the gutter: content
// inside a box that scrolls sideways, and anything inside --chrome, which by
// default is only the shadcn sidebar, flush to the edge by design. The font
// default is Siyahi's; other pages pass their own family. The Apple system
// face that leads Siyahi's stack is skipped when naming the body font, and
// counts as loaded where the device draws it, as an Apple one does: it has no
// file to load, and the web font behind it is then never fetched.
//
// The capture first grows the viewport to the page's height and waits, so
// charts that redraw on resize settle before the picture is taken; a
// stitched full-page capture catches them mid-animation. Segments are cut
// from that one full-height render, so sticky and fixed parts sit where they
// would in a single shot.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { chromium, errors, webkit } from "playwright";

/** @typedef {{ name: string, width: number, height: number, dark: boolean, touch: boolean }} Mode */
/** @typedef {{ gutterLeft: number | null, gutterRight: number | null, overflow: number, overflowWithScrollbar: number, clipped: string[], crushed: string[], wobbly: string[], hiding: string[], stuckMasks: string[], blankCharts: string[], frozen: string[], overlaps: string[], font: string, fontLoaded: boolean, docHeight: number, hasChart: boolean, h1: string | null }} Probe */
// How long --wait-for may take to appear before the mode fails.
const WAIT_FOR_TIMEOUT = 15_000;
// Tallest PNG written. Headless Chromium renders taller pages, but many image
// viewers draw through a GPU texture capped at 16,384px.
const SEGMENT_MAX = 16000;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", default: "shots" },
    gutter: { type: "string", default: "16" },
    font: { type: "string", default: "Geist" },
    chrome: { type: "string", default: '[data-slot="sidebar"]' },
    "wait-for": { type: "string", default: "h1" },
    widths: { type: "string", default: "1920,768,440,390" },
    script: { type: "string" },
    browser: { type: "string", default: "chromium" },
    concurrency: { type: "string", default: "2" },
  },
});
if (positionals.length === 0) {
  console.error(
    "usage: siyahi-shots <url | page.tsx>... [--out shots] [--gutter 16] [--font 'Geist'] [--chrome <selector>] [--wait-for <selector>] [--widths 1920,768,440,390] [--script probe.mjs] [--browser chromium|webkit] [--concurrency 2]",
  );
  process.exit(2);
}
const concurrency = Number(values.concurrency);
if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16) {
  console.error("--concurrency must be an integer between 1 and 16");
  process.exit(2);
}
const engine = { chromium, webkit }[values.browser];
if (!engine) {
  console.error("--browser must be chromium or webkit");
  process.exit(2);
}
const outDir = path.resolve(values.out);
const widths = [...new Set(values.widths.split(","))].map((entry) => {
  const [, width, scheme] = /^(\d+)(?:-(light|dark))?$/.exec(entry) ?? [];
  return { width: Number(width), schemes: scheme ? [scheme === "dark"] : [false, true] };
});
if (widths.some(({ width }) => !(width >= 240 && width <= 3840))) {
  console.error("--widths must be comma-separated pixel widths between 240 and 3840, each alone or as 390-dark");
  process.exit(2);
}
/** @type {Mode[]} */
const MODES = widths.flatMap(({ width, schemes }) =>
  schemes.map((dark) => ({
    name: `${width}-${dark ? "dark" : "light"}${engine === webkit ? "-webkit" : ""}`,
    width,
    height: width < 768 ? (width >= 430 ? 956 : 844) : 1080,
    dark,
    touch: width < 768,
  })),
);
const minGutter = Number(values.gutter);
/**
 * Loads --script's default export, or exits 2 before any browser starts, as for any other bad argument.
 * @param {string} file
 * @returns {Promise<(page: import("playwright").Page, mode: Mode) => Promise<unknown>>}
 */
async function loadScript(file) {
  const module = await import(pathToFileURL(path.resolve(file)).href).catch((/** @type {Error} */ error) => {
    console.error(`--script ${file} did not load: ${error.message}`);
    process.exit(2);
  });
  if (typeof module.default !== "function") {
    console.error(`--script ${file} must export a default async function (page, mode)`);
    process.exit(2);
  }
  return module.default;
}
const act = values.script ? await loadScript(values.script) : undefined;
const waitFor = values["wait-for"];
mkdirSync(outDir, { recursive: true });

/** @param {string} url */
function slugOf(url) {
  const u = new URL(url);
  const slug = `${u.pathname}${u.hash}`.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "");
  return slug || "index";
}

// Runs before the page's own scripts. A canvas keeps no record of what it drew, so each word a canvas writes is
// kept with its box in the canvas's pixels. A clear or a fill over a word forgets it, since charts such as
// Lightweight Charts wipe a frame by filling it rather than clearing it, and cover an axis tick with the last
// price's label box; a word written again where it already stands is one word.
const CANVAS_TEXT = `(() => {
  const written = new WeakMap();
  const canvases = new Set();
  const proto = CanvasRenderingContext2D.prototype;
  const { fillText, clearRect, fillRect } = proto;
  const boxOf = (ctx, x0, x1, y0, y1) => {
    const { a, d, e, f } = ctx.getTransform();
    const xs = [a * x0 + e, a * x1 + e].sort((p, q) => p - q);
    const ys = [d * y0 + f, d * y1 + f].sort((p, q) => p - q);
    return [xs[0], xs[1], ys[0], ys[1]];
  };
  proto.fillText = function (text, x, y, ...rest) {
    const m = this.measureText(text);
    const box = boxOf(this, x - m.actualBoundingBoxLeft, x + m.actualBoundingBoxRight, y - m.actualBoundingBoxAscent, y + m.actualBoundingBoxDescent);
    if (String(text).trim() && box[1] > box[0] && box[3] > box[2]) {
      if (!written.has(this.canvas)) {
        written.set(this.canvas, []);
        canvases.add(new WeakRef(this.canvas));
      }
      const words = written.get(this.canvas);
      const same = words.some((w) => w.text === String(text) && w.box.every((v, i) => Math.abs(v - box[i]) < 1));
      if (!same) words.push({ text: String(text), box });
    }
    return fillText.call(this, text, x, y, ...rest);
  };
  const forget = (ctx, x, y, w, h) => {
    const words = written.get(ctx.canvas);
    if (!words) return;
    const r = boxOf(ctx, x, x + w, y, y + h);
    written.set(ctx.canvas, words.filter(({ box }) => !(box[0] >= r[0] - 1 && box[1] <= r[1] + 1 && box[2] >= r[2] - 1 && box[3] <= r[3] + 1)));
  };
  proto.clearRect = function (x, y, w, h) {
    forget(this, x, y, w, h);
    return clearRect.call(this, x, y, w, h);
  };
  proto.fillRect = function (x, y, w, h) {
    forget(this, x, y, w, h);
    return fillRect.call(this, x, y, w, h);
  };
  // A label's box is often a filled path, such as a rounded rectangle: the path's bounds stand for what it covers.
  const paths = new WeakMap();
  const reach = (ctx, ...points) => {
    const { a, d, e, f } = ctx.getTransform();
    let b = paths.get(ctx) ?? [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < points.length; i += 2) {
      const x = a * points[i] + e;
      const y = d * points[i + 1] + f;
      b = [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], y), Math.max(b[3], y)];
    }
    paths.set(ctx, b);
  };
  const tracked = {
    beginPath: (ctx) => paths.delete(ctx),
    moveTo: (ctx, x, y) => reach(ctx, x, y),
    lineTo: (ctx, x, y) => reach(ctx, x, y),
    rect: (ctx, x, y, w, h) => reach(ctx, x, y, x + w, y + h),
    roundRect: (ctx, x, y, w, h) => reach(ctx, x, y, x + w, y + h),
    arc: (ctx, x, y, r) => reach(ctx, x - r, y - r, x + r, y + r),
    arcTo: (ctx, x1, y1, x2, y2) => reach(ctx, x1, y1, x2, y2),
    quadraticCurveTo: (ctx, ...points) => reach(ctx, ...points),
    bezierCurveTo: (ctx, ...points) => reach(ctx, ...points),
  };
  for (const [name, track] of Object.entries(tracked)) {
    const original = proto[name];
    proto[name] = function (...args) {
      track(this, ...args);
      return original.apply(this, args);
    };
  }
  const { fill } = proto;
  proto.fill = function (...args) {
    const b = paths.get(this);
    if (b && !(args[0] instanceof Path2D)) {
      const { a, d, e, f } = this.getTransform();
      forget(this, (b[0] - e) / a, (b[2] - f) / d, (b[1] - b[0]) / a, (b[3] - b[2]) / d);
    }
    return fill.apply(this, args);
  };
  window.__siyahiCanvasText = () =>
    [...canvases].flatMap((ref) => {
      const canvas = ref.deref();
      return canvas && canvas.isConnected ? (written.get(canvas) ?? []).map((item) => ({ canvas, ...item })) : [];
    });
})()`;

// Runs in the page. Kept as a string so the bundled code is exactly what runs.
const PROBE = `((chrome) => {
  const de = document.documentElement;
  const scrollsSideways = (el) => {
    for (let e = el.parentElement; e; e = e.parentElement) {
      const o = getComputedStyle(e).overflowX;
      if ((o === "auto" || o === "scroll") && e.scrollWidth > e.clientWidth) return true;
    }
    return false;
  };
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    // Base UI keeps clipped controls for form submission; aria-hidden alone
    // does not mean a control (or its descendants) is visually hidden.
    const hiddenControl = el.matches('input[aria-hidden="true"],select[aria-hidden="true"],textarea[aria-hidden="true"]') &&
      (style.clipPath === "inset(50%)" || style.clip === "rect(0px, 0px, 0px, 0px)");
    return r.width > 0 && r.height > 0 && !el.closest(chrome) && style.visibility !== "hidden" && !hiddenControl;
  };
  // Tailwind's sr-only (and a closed dialog's title kept for screen readers) clips to nothing, so it has no place
  // in the gutter; the cut-off check still sees it, as a clipped visible control must not slip through.
  const screenReaderOnly = (el) => {
    for (let node = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.clip === "rect(0px, 0px, 0px, 0px)" || style.clipPath === "inset(50%)") return true;
    }
    return false;
  };
  // Pixels of el cut off at the side by an ancestor that hides its overflow,
  // and how it hides it, up to the nearest one that scrolls, which shows the
  // rest on scroll.
  const cutOff = (el) => {
    const r = el.getBoundingClientRect();
    for (let a = el.parentElement; a; a = a.parentElement) {
      const o = getComputedStyle(a).overflowX;
      if (o === "auto" || o === "scroll") return 0;
      if (o !== "hidden" && o !== "clip") continue;
      const left = a.getBoundingClientRect().left + a.clientLeft;
      const cut = Math.max(left - r.left, r.right - (left + a.clientWidth));
      if (cut >= 1) return { px: Math.round(cut), overflow: o };
    }
    return null;
  };
  const visible = [...document.querySelectorAll('h1,h2,h3,h4,p,li,td,th,[data-slot="card"]')].filter((el) => {
    const r = el.getBoundingClientRect();
    return shown(el) && !screenReaderOnly(el) && r.right > 0 && r.left < de.clientWidth && !scrollsSideways(el);
  });
  // Badges, card titles, metric values and descriptions are spans and divs, which the tag list misses.
  const clipped = [...document.querySelectorAll('h1,h2,h3,h4,p,li,td,th,a,button,input,select,textarea,label,[data-slot="badge"],[data-slot="card-title"],[data-slot="card-description"],[data-slot="metric-strip-value"],[data-slot="page-facts"] > *')]
    .filter(shown)
    .map((el) => ({ el, cut: cutOff(el) }))
    .filter(({ cut }) => cut)
    .map(({ el, cut }) => el.tagName.toLowerCase() + " " + JSON.stringify(el.textContent.trim().slice(0, 40)) + " by " + cut.px + "px is cut off by an overflow: " + cut.overflow + " box");
  // A heading or block description squeezed into a narrow multi-line ribbon while its enclosing block has room.
  const crushed = [];
  for (const el of document.querySelectorAll('h1,h2,h3,h4,[data-slot="card-title"],[data-slot="card-description"],[data-slot="page-header-description"]')) {
    if (!shown(el) || screenReaderOnly(el) || el.closest("table") || scrollsSideways(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width >= 160) continue;
    const box = el.closest('[data-slot="card"],[data-slot="page-header"],[data-slot="page-section"],section,main');
    if (!box) continue;
    const boxWidth = box.getBoundingClientRect().width;
    if (boxWidth < 260 || r.width >= boxWidth * 0.55) continue;
    const tops = [];
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (!n.data.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const rect of range.getClientRects()) {
        if (rect.width < 1 || rect.height < 1) continue;
        if (!tops.some((t) => Math.abs(t - rect.top) < 4)) tops.push(rect.top);
      }
    }
    if (tops.length >= 3) {
      crushed.push(
        el.tagName.toLowerCase() + " " + JSON.stringify(el.textContent.trim().slice(0, 40)) +
          " is squeezed to " + Math.round(r.width) + "px (" + tops.length + " lines) inside a " + Math.round(boxWidth) + "px block",
      );
    }
  }
  // A short row made to scroll sideways (tabs, a toolbar of toggles) that can also be dragged up and down by a few
  // pixels: overflow-x: auto computes overflow-y to auto, and anything a little taller than the row, such as a
  // control's 44px tap area on a touchscreen, then scrolls it. A table or a sheet, taller or scrolling far, is not one.
  const wobbly = [];
  for (const el of document.querySelectorAll("body *")) {
    const style = getComputedStyle(el);
    if (!["auto", "scroll"].includes(style.overflowX) || !["auto", "scroll"].includes(style.overflowY)) continue;
    const extra = el.scrollHeight - el.clientHeight;
    if (extra < 1 || extra > 16 || el.clientHeight === 0 || el.clientHeight > 120 || !shown(el)) continue;
    const name = el.dataset.slot ? '[data-slot="' + el.dataset.slot + '"]' : el.tagName.toLowerCase();
    wobbly.push(
      name + " " + JSON.stringify(el.textContent.trim().slice(0, 40)) +
        " scrolls sideways and also up and down by " + extra + "px in its " + el.clientHeight + "px row; give it overflow-y: hidden",
    );
  }
  // A chart or table wider than its box, with nothing to say that the rest is a swipe away: a phone draws no scrollbar,
  // so a bar past the edge reads as a chart that ends there. A fade at the edge (a mask) is the sign.
  const hiding = [];
  const stuckMasks = [];
  for (const el of document.querySelectorAll("body *")) {
    const style = getComputedStyle(el);
    const beyond = el.scrollWidth - el.clientWidth;
    // Detect scroll-driven mask stuck at non-zero left fade while scrolled to 0 (e.g. unguarded animation-timeline in Safari < 26).
    const fadeStart = parseFloat(style.getPropertyValue("--table-fade-start") || "0");
    if (el.scrollLeft === 0 && fadeStart > 1 && style.maskImage !== "none" && shown(el)) {
      const name = el.dataset.slot ? '[data-slot="' + el.dataset.slot + '"]' : el.tagName.toLowerCase();
      stuckMasks.push(name + " has a stuck left edge fade (" + Math.round(fadeStart) + "px) while scrollLeft is 0");
    }
    if (!["auto", "scroll"].includes(style.overflowX) || beyond < 8 || el.clientHeight < 60 || !shown(el)) continue;
    if (style.maskImage !== "none" || !el.querySelector("table, canvas, svg.recharts-surface")) continue;
    const block = el.closest('[data-slot="card"], section');
    const name = (block?.querySelector('[data-slot="card-title"], h2, h3') ?? el).textContent.trim().slice(0, 40);
    hiding.push(JSON.stringify(name) + " hides " + beyond + "px past its edge with no sign that it scrolls");
  }
  // A rendered chart container whose SVG/canvas collapsed to zero width or height.
  const blankCharts = [];
  for (const chart of document.querySelectorAll('[data-slot="chart"], [data-slot="time-series-chart"]')) {
    if (!shown(chart) || chart.querySelector('[data-slot="chart-placeholder"]')) continue;
    const drawables = [...chart.querySelectorAll("svg.recharts-surface, canvas")];
    if (drawables.length > 0 && drawables.every((d) => d.getBoundingClientRect().width < 2 || d.getBoundingClientRect().height < 2)) {
      const block = chart.closest('[data-slot="card"], section');
      const name = (block?.querySelector('[data-slot="card-title"], h2, h3') ?? chart).textContent.trim().slice(0, 40);
      blankCharts.push(JSON.stringify(name) + " rendered with zero-dimension SVG/canvas");
    }
  }
  const lefts = visible.map((el) => el.getBoundingClientRect().left);
  const rights = visible.map((el) => de.clientWidth - el.getBoundingClientRect().right);
  const overflow = de.scrollWidth - de.clientWidth;
  const prev = de.style.overflowY;
  de.style.overflowY = "scroll";
  void document.body.offsetHeight;
  const overflowWithScrollbar = de.scrollWidth - de.clientWidth;
  de.style.overflowY = prev;
  const font = getComputedStyle(document.body).fontFamily;
  const frozen = [];
  for (const table of document.querySelectorAll("table")) {
    let container = table.parentElement;
    while (container && !["auto", "scroll"].includes(getComputedStyle(container).overflowX)) container = container.parentElement;
    if (!container || container.scrollWidth <= container.clientWidth) continue;
    const cells = [...(table.querySelector("tbody tr")?.children ?? [])];
    const pinned = cells.filter((cell) => getComputedStyle(cell).position === "sticky");
    const occupied = pinned.reduce((sum, cell) => sum + cell.getBoundingClientRect().width, 0);
    if (pinned.length < cells.length && occupied > container.clientWidth / 2) {
      frozen.push("frozen columns occupy " + Math.round(occupied) + " of " + container.clientWidth + "px; unpin them in narrow space");
    }
  }
  // Every piece of visible text as boxes on the page: each line of a text node, an SVG text whole, each word a
  // canvas drew. A box is cut to the boxes that clip it, so text scrolled out of a table is not counted.
  const clip = (el, r) => {
    let box = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    for (let a = el; a && a !== de; a = a.parentElement) {
      const style = getComputedStyle(a);
      if (style.overflowX === "visible" && style.overflowY === "visible") continue;
      const c = a.getBoundingClientRect();
      box = { left: Math.max(box.left, c.left), right: Math.min(box.right, c.right), top: Math.max(box.top, c.top), bottom: Math.min(box.bottom, c.bottom) };
    }
    return box.right - box.left >= 1 && box.bottom - box.top >= 1 ? box : null;
  };
  const seen = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !screenReaderOnly(el);
  const texts = [];
  const svgTexts = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!el || !node.data.trim() || el.closest("script,style,noscript,template,title") || !seen(el)) continue;
    const svgText = el.closest("text");
    if (svgText) {
      // An SVG text's tspans are one label, measured whole.
      if (svgTexts.has(svgText)) continue;
      svgTexts.add(svgText);
      const box = clip(svgText, svgText.getBoundingClientRect());
      if (box) texts.push({ el: svgText, text: svgText.textContent.trim(), box });
      continue;
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      const box = clip(el, r);
      if (box) texts.push({ el, text: node.data.trim(), box });
    }
  }
  for (const { canvas, text, box: [l, r, t, b] } of window.__siyahiCanvasText?.() ?? []) {
    if (!seen(canvas)) continue;
    const c = canvas.getBoundingClientRect();
    const sx = c.width / canvas.width;
    const sy = c.height / canvas.height;
    const box = clip(canvas, { left: c.left + l * sx, right: c.left + r * sx, top: c.top + t * sy, bottom: c.top + b * sy });
    if (box) texts.push({ el: canvas, text, box });
  }
  // Two lines of one paragraph may touch; text over text needs a third of the shorter one's height and 2px across.
  // Sticky/floating page chrome (FloatingBar, PageToc and --chrome) sits on its own opaque layer above the scrolling
  // page: text inside one does not collide with page text behind it, while text inside the same layer still does.
  const overlay = [chrome, '[data-slot="floating-bar"]', '[data-slot="page-toc"]'].filter(Boolean).join(",");
  const layerOf = (el) => el.closest(overlay);
  const overlaps = [];
  texts.sort((p, q) => p.box.top - q.box.top);
  for (let i = 0; i < texts.length; i++) {
    const p = texts[i];
    for (let j = i + 1; j < texts.length && texts[j].box.top < p.box.bottom; j++) {
      const q = texts[j];
      if (p.el === q.el && p.el.tagName !== "CANVAS") continue;
      if (p.el !== q.el && (p.el.contains(q.el) || q.el.contains(p.el))) continue;
      if (layerOf(p.el) !== layerOf(q.el)) continue;
      const across = Math.min(p.box.right, q.box.right) - Math.max(p.box.left, q.box.left);
      const down = Math.min(p.box.bottom, q.box.bottom) - Math.max(p.box.top, q.box.top);
      const shorter = Math.min(p.box.bottom - p.box.top, q.box.bottom - q.box.top);
      if (across < 2 || down < shorter / 3) continue;
      // The same words where they already stand read as one: a chart may draw a label on two stacked canvases.
      const edges = ["left", "right", "top", "bottom"];
      if (p.text === q.text && edges.every((edge) => Math.abs(p.box[edge] - q.box[edge]) <= 2)) continue;
      overlaps.push(JSON.stringify(p.text.slice(0, 30)) + " overlaps " + JSON.stringify(q.text.slice(0, 30)) + " at " + Math.round(Math.max(p.box.left, q.box.left)) + "," + Math.round(Math.max(p.box.top, q.box.top) + scrollY));
    }
  }
  const families = font.split(",").map((family) => family.trim().replace(/^["']|["']$/g, ""));
  const SYSTEM = ["-apple-system", "BlinkMacSystemFont"];
  const first = families.find((family) => !SYSTEM.includes(family)) ?? "";
  // A face the device lacks falls through to the fallback, so the same text measures the same in both.
  const measure = document.createElement("canvas").getContext("2d");
  const width = (stack) => {
    measure.font = "16px " + stack;
    return measure.measureText("Siyahi 0123456789 ₹").width;
  };
  const systemFace = families[0] !== first && width(SYSTEM.join(", ") + ", monospace") !== width("monospace");
  const h1 = document.querySelector("h1");
  return {
    gutterLeft: lefts.length ? Math.round(Math.min(...lefts)) : null,
    gutterRight: rights.length ? Math.round(Math.min(...rights)) : null,
    overflow,
    overflowWithScrollbar,
    clipped,
    crushed,
    wobbly,
    hiding,
    stuckMasks,
    blankCharts,
    frozen,
    overlaps,
    font: first,
    fontLoaded: systemFace || (document.fonts.check('16px "' + first + '"') && [...document.fonts].some((f) => f.family.replace(/["']/g, "") === first && f.status === "loaded")),
    docHeight: de.scrollHeight,
    hasChart: Boolean(document.querySelector("svg.recharts-surface, canvas")),
    h1: h1 ? h1.textContent.trim().slice(0, 60) : null,
  };
})(${JSON.stringify(values.chrome)})`;

const SETTLE = `(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
})()`;

/**
 * Deletes what an earlier run wrote for this page and mode, so a page that
 * shrank leaves no stale segment behind.
 * @param {string} base
 */
function clearShots(base) {
  // base is letters, digits and dashes (slugOf and the mode name), so it is safe in a pattern.
  const earlier = new RegExp(`^${base}(-\\d+)?\\.png$`);
  for (const name of readdirSync(outDir)) if (earlier.test(name)) rmSync(path.join(outDir, name));
}

/**
 * @param {import("playwright").Browser} browser
 * @param {string} url
 * @param {Mode} mode
 * @returns {Promise<{ probe: Probe, ready: boolean, height: number, files: string[], data: unknown, browserErrors: string[] }>}
 */
async function shoot(browser, url, mode) {
  const context = await browser.newContext({
    viewport: { width: mode.width, height: mode.height },
    colorScheme: mode.dark ? "dark" : "light",
    hasTouch: mode.touch,
  });
  try {
    await context.addInitScript(CANVAS_TEXT);
    const page = await context.newPage();
    /** @type {string[]} */
    const browserErrors = [];
    page.on("pageerror", (error) => browserErrors.push(`page error: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error")
        browserErrors.push(`console error: ${message.text()} (${message.location().url})`);
    });
    await page.goto(url, { waitUntil: "networkidle" });
    const ready = await page.waitForSelector(waitFor, { timeout: WAIT_FOR_TIMEOUT }).then(
      () => true,
      (error) => {
        if (error instanceof errors.TimeoutError) return false;
        throw error;
      },
    );
    await page.evaluate(SETTLE);
    const data = act && (await act(page, mode));
    if (act) await page.evaluate(SETTLE);
    /** @type {Probe} */
    const probe = await page.evaluate(PROBE);
    const height = Math.max(probe.docHeight, mode.height);
    // Grow the viewport for full-page capture and settle CSS reflow; only wait 1500ms for
    // chart animations/redraws when the page actually contains a chart canvas or SVG.
    if (height !== mode.height) await page.setViewportSize({ width: mode.width, height });
    if (probe.hasChart) await page.waitForTimeout(1500);
    if (height !== mode.height || probe.hasChart) await page.evaluate(SETTLE);
    const base = `${slugOf(url)}-${mode.name}`;
    clearShots(base);
    const count = Math.ceil(height / SEGMENT_MAX);
    const segment = Math.ceil(height / count);
    const files = [];
    for (let i = 0; i < count; i++) {
      const file = path.join(outDir, count === 1 ? `${base}.png` : `${base}-${i + 1}.png`);
      const y = i * segment;
      await page.screenshot({
        path: file,
        clip: { x: 0, y, width: mode.width, height: Math.min(segment, height - y) },
      });
      files.push(file);
    }
    return { probe, ready, height, files, data, browserErrors };
  } finally {
    await context.close();
  }
}

/**
 * @param {Probe} p
 * @param {boolean} ready whether --wait-for appeared
 * @param {string[]} browserErrors
 * @returns {string[]}
 */
function problemsOf(p, ready, browserErrors) {
  const problems = [...browserErrors];
  if (!ready) problems.push(`nothing matching ${waitFor} appeared within ${WAIT_FOR_TIMEOUT / 1000}s (--wait-for)`);
  if (p.gutterLeft !== null && p.gutterLeft < minGutter)
    problems.push(`left gutter is ${p.gutterLeft}px, under ${minGutter}px`);
  if (p.gutterRight !== null && p.gutterRight < minGutter)
    problems.push(`right gutter is ${p.gutterRight}px, under ${minGutter}px`);
  if (p.overflow > 0) problems.push(`document scrolls sideways by ${p.overflow}px`);
  if (p.overflowWithScrollbar > 0)
    problems.push(`scrolls sideways by ${p.overflowWithScrollbar}px once a scrollbar takes its width`);
  for (const what of p.clipped.slice(0, 5)) problems.push(what);
  if (p.clipped.length > 5) problems.push(`and ${p.clipped.length - 5} more cut off`);
  for (const what of p.crushed.slice(0, 5)) problems.push(what);
  if (p.crushed.length > 5) problems.push(`and ${p.crushed.length - 5} more squeezed`);
  for (const what of p.wobbly.slice(0, 5)) problems.push(what);
  if (p.wobbly.length > 5) problems.push(`and ${p.wobbly.length - 5} more rows that scroll both ways`);
  for (const what of p.hiding) problems.push(what);
  for (const what of p.stuckMasks.slice(0, 5)) problems.push(what);
  for (const what of p.blankCharts.slice(0, 5)) problems.push(what);
  problems.push(...p.frozen);
  for (const what of p.overlaps.slice(0, 5)) problems.push(`text ${what}`);
  if (p.overlaps.length > 5) problems.push(`and ${p.overlaps.length - 5} more overlaps`);
  if (!p.font.startsWith(values.font)) problems.push(`body font is ${p.font}, not ${values.font}`);
  else if (!p.fontLoaded) problems.push(`${p.font} is named but never loaded`);
  return problems;
}

// A page file (.tsx, .jsx) is built by siyahi-page into one HTML file in
// --out and shot as that file, as it will be hosted. Imported only then, so
// shooting URLs needs no Vite.
/** @type {string[]} */
const urls = [];
for (const arg of positionals) {
  if (!/\.[jt]sx$/.test(arg)) {
    urls.push(arg);
    continue;
  }
  const { buildPage } = await import("./page.mjs");
  const name = path.basename(arg).replace(/\.[jt]sx$/, "");
  const html = await buildPage({ page: arg, title: name, project: process.cwd() });
  const file = path.join(outDir, `${name}.html`);
  writeFileSync(file, html);
  urls.push(pathToFileURL(file).href);
}

const browser = await engine.launch();
// Interleave URLs within each mode so multiple pages load concurrently and a single slow page
// (or a single-page run) still fans its modes across all workers instead of serializing at the tail.
const tasks = MODES.flatMap((mode) => urls.map((url) => ({ url, mode })));
let nextTask = 0;
let nextPrint = 0;
/** @type {(string[] | undefined)[]} */
const pendingLogs = Array.from({ length: tasks.length });
let failed = false;
function flushLogs() {
  while (nextPrint < pendingLogs.length && pendingLogs[nextPrint] !== undefined) {
    for (const line of /** @type {string[]} */ (pendingLogs[nextPrint])) console.log(line);
    pendingLogs[nextPrint] = undefined;
    nextPrint += 1;
  }
}
/** @returns {Promise<void>} */
async function capturePages() {
  while (nextTask < tasks.length) {
    const index = nextTask;
    nextTask += 1;
    const { url, mode } = /** @type {{ url: string, mode: Mode }} */ (tasks[index]);
    const { probe, ready, height, files, data, browserErrors } = await shoot(browser, url, mode);
    const problems = problemsOf(probe, ready, browserErrors);
    failed ||= problems.length > 0;
    const lines = [
      `${problems.length ? "FAIL" : "ok  "} ${mode.name.padEnd(10)} gutter=${probe.gutterLeft}/${probe.gutterRight} ` +
        `overflow=${probe.overflow}/${probe.overflowWithScrollbar} clipped=${probe.clipped.length} overlaps=${probe.overlaps.length} font=${probe.font} h1=${JSON.stringify(probe.h1)} ` +
        `height=${height} ${files.join(" ")}`,
    ];
    if (data !== undefined) lines.push(`     data=${JSON.stringify(data)}`);
    for (const problem of problems) lines.push(`     ${problem}`);
    pendingLogs[index] = lines;
    flushLogs();
  }
}
try {
  // Share one browser and keep workers bounded without opening the whole catalogue at once.
  const workers = Math.min(concurrency, tasks.length);
  const results = await Promise.allSettled(Array.from({ length: workers }, capturePages));
  flushLogs();
  const rejected = results.find((result) => result.status === "rejected");
  if (rejected) throw rejected.reason;
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
