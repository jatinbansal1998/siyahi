import type {
  IChartApiBase,
  IPanePrimitive,
  IPanePrimitivePaneView,
  IPrimitivePaneRenderer,
  PaneAttachedParameter,
  Time,
} from "lightweight-charts";

/** A vertical rule at one point on the time axis, spanning every pane, optionally labelled in the first. */
export interface ChartDivider {
  time: Time;
  label: string;
  color: string;
  stroke: "solid" | "dashed" | "dotted";
}

type Target = Parameters<IPrimitivePaneRenderer["draw"]>[0];

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const GAP = 4;
const SPACE = 8;
const ROW = 2;

/**
 * Vertical date dividers down a pane at specific points on the time axis, such as where paper trading started or a
 * contract rolled. Attached to every pane so the rule spans the whole chart; only the first pane writes each rule's
 * label, below its legend and on a card-coloured halo, flipping left near the right edge and stacking if two meet.
 */
export class ChartDividers implements IPanePrimitive<Time> {
  private chart: IChartApiBase<Time> | null = null;
  private requestUpdate = () => {};
  private dividers: ChartDivider[] = [];
  private halo = "";
  /** The legend's bottom: no label goes above it. */
  private top = 0;
  private showLabels = false;
  private readonly views: IPanePrimitivePaneView[] = [
    {
      zOrder: () => "bottom",
      renderer: () => ({ draw: (target: Target) => target.useMediaCoordinateSpace((scope) => this.drawRules(scope)) }),
    },
    {
      zOrder: () => "top",
      renderer: () => ({ draw: (target: Target) => target.useMediaCoordinateSpace((scope) => this.drawLabels(scope)) }),
    },
  ];

  attached({ chart, requestUpdate }: PaneAttachedParameter<Time>) {
    this.chart = chart;
    this.requestUpdate = requestUpdate;
  }

  detached() {
    this.chart = null;
  }

  set(dividers: ChartDivider[], halo: string, top: number, showLabels: boolean) {
    this.dividers = dividers;
    this.halo = halo;
    this.top = top;
    this.showLabels = showLabels;
    this.requestUpdate();
  }

  paneViews() {
    return this.views;
  }

  private drawRules({
    context,
    mediaSize,
  }: {
    context: CanvasRenderingContext2D;
    mediaSize: { width: number; height: number };
  }) {
    if (!this.chart || !this.dividers.length) return;
    const timeScale = this.chart.timeScale();
    context.save();
    for (const { time, color, stroke } of this.dividers) {
      const x = timeScale.timeToCoordinate(time);
      if (x === null || x < 0 || x > mediaSize.width) continue;
      if (stroke === "solid") {
        context.fillStyle = color;
        context.fillRect(Math.round(x), 0, 1, mediaSize.height);
        continue;
      }
      context.strokeStyle = color;
      context.lineWidth = 1;
      context.setLineDash(stroke === "dashed" ? [4, 4] : [2, 3]);
      context.beginPath();
      const px = Math.round(x) + 0.5;
      context.moveTo(px, 0);
      context.lineTo(px, mediaSize.height);
      context.stroke();
    }
    context.restore();
  }

  private drawLabels({
    context,
    mediaSize,
  }: {
    context: CanvasRenderingContext2D;
    mediaSize: { width: number; height: number };
  }) {
    if (!this.chart || !this.showLabels || !this.dividers.length) return;
    const { fontSize, fontFamily } = this.chart.options().layout;
    const timeScale = this.chart.timeScale();
    const visible = this.dividers
      .flatMap((divider) => {
        if (!divider.label) return [];
        const x = timeScale.timeToCoordinate(divider.time);
        return x !== null && x >= 0 && x <= mediaSize.width ? [{ ...divider, x }] : [];
      })
      .toSorted((a, b) => a.x - b.x);
    if (!visible.length) return;
    context.save();
    context.font = `${fontSize}px ${fontFamily}`;
    context.textAlign = "left";
    context.textBaseline = "top";
    context.lineJoin = "round";
    context.lineWidth = 3;
    context.strokeStyle = this.halo;
    const written: Box[] = [];
    for (const { x, label, color } of visible) {
      const width = context.measureText(label).width;
      if (width > mediaSize.width - 2 * GAP) continue;
      // Right of the rule by default, flipping left when it would pass the plot's right edge.
      const sides = [x + GAP, x - GAP - width].filter((left) => left >= GAP && left + width <= mediaSize.width - GAP);
      const candidates = sides.length ? sides : [Math.min(Math.max(x + GAP, GAP), mediaSize.width - GAP - width)];
      const placed = candidates
        .flatMap((left) => {
          const right = left + width;
          let top = this.top + GAP;
          const overlaps = (other: Box) =>
            other.left < right + SPACE &&
            left < other.right + SPACE &&
            other.top < top + fontSize + ROW &&
            top < other.bottom + ROW;
          for (let hit = written.find(overlaps); hit; hit = written.find(overlaps)) top = hit.bottom + ROW;
          return top + fontSize <= mediaSize.height - GAP ? [{ left, right, top, bottom: top + fontSize }] : [];
        })
        .reduce<Box | undefined>((best, next) => (best && best.top <= next.top ? best : next), undefined);
      if (!placed) continue;
      written.push(placed);
      context.strokeText(label, placed.left, placed.top);
      context.fillStyle = color;
      context.fillText(label, placed.left, placed.top);
    }
    context.restore();
  }
}
