import { fontLoads } from "@siyahi/ui/lib/use-render-when-fonts-load";

/** How a label is set, when not as an axis tick is: text-xs of the page's face at its regular weight. */
export interface TextType {
  /** The page's own face, or the mono of a chart's notes. */
  face?: "page" | "mono" | undefined;
  /** In pixels. text-xs by default, three quarters of the root size, which a reader may enlarge. */
  size?: number | undefined;
  weight?: number | undefined;
}

// The mono is as wide at every character: 7px of 12, where a browser rounds each advance to a whole pixel (Chromium
// on Linux, measured) and 6.65px where it does not. Without a canvas to measure the page's face on (a test's DOM, a
// server), its width stands for that too, as a wide guess.
const MONO_ADVANCE = 7 / 12;

// Each text's width by its font. The font's name is the same before and after its file arrives, so a width measured
// before the last load may be the fallback's.
const widths = new Map<string, number>();
let measuredAfter = 0;
let canvas: CanvasRenderingContext2D | null | undefined;

/** text-xs in pixels, as the page sets it. */
export function textXs(): number {
  if (typeof document === "undefined") return 12;
  return (Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) * 0.75;
}

/** A label's width in pixels, as the browser draws it: San Francisco on an Apple device, Geist elsewhere. */
export function textWidth(text: string, { face = "page", size = textXs(), weight = 400 }: TextType = {}): number {
  if (canvas === undefined) {
    canvas = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  }
  if (face === "mono" || !canvas) return text.length * size * MONO_ADVANCE;
  if (fontLoads() !== measuredAfter) {
    widths.clear();
    measuredAfter = fontLoads();
  }
  const font = `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
  const id = `${font}\n${text}`;
  let width = widths.get(id);
  if (width === undefined) {
    canvas.font = font;
    width = canvas.measureText(text).width;
    widths.set(id, width);
  }
  return width;
}

/**
 * The label broken between words, and after a range's dash ("63%–" over "86%"), into lines no wider than `width`, but
 * for a word wider than that alone.
 */
export function wrap(text: string, width: number, type?: TextType): string[] {
  const lines: string[] = [];
  for (const word of text.split(/(?<=[ –])/u)) {
    const longer = `${lines.at(-1) ?? ""}${word}`;
    if (lines.length > 0 && textWidth(longer.trimEnd(), type) <= width) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines.map((line) => line.trimEnd());
}

// Past the widest tick label, Recharts' tick size and margin; beside a value axis' title, its line and gap.
const TICK_ROOM = 8;
const TITLE_ROOM = 20;

/** The width a value axis needs for its ticks' labels, and its title if it has one. */
export const valueAxisWidth = (labels: readonly string[], titled: boolean): number =>
  Math.ceil(Math.max(0, ...labels.map((label) => textWidth(label)))) + TICK_ROOM + (titled ? TITLE_ROOM : 0);

/** The label, cut with an ellipsis when it would draw wider than `width` pixels. */
export function fit(text: string, width: number, type?: TextType): string {
  if (textWidth(text, type) <= width) return text;
  let end = text.length - 1;
  while (end > 1 && textWidth(`${text.slice(0, end).trimEnd()}…`, type) > width) end--;
  return `${text.slice(0, Math.max(end, 1)).trimEnd()}…`;
}
