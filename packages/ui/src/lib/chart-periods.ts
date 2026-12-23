import type {
  IChartApiBase,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from "lightweight-charts";

/**
 * A stretch of time to shade, from one point of the pane's first series to another, and its name; with a price
 * range, only that range of it, as a box.
 */
export interface ChartPeriod {
  from: Time;
  to: Time;
  label: string;
  range: { low: number; high: number } | undefined;
}

/** The shade, a box's hairline edge, the names, and the card-coloured halo around them. */
export interface ChartPeriodColors {
  fill: string;
  edge: string;
  text: string;
  halo: string;
}

type Target = Parameters<IPrimitivePaneRenderer["draw"]>[0];

const GAP = 4;

/** A period as placed on the pane: its shade's box and, when named, where its name's right end goes. */
interface Placed {
  left: number;
  right: number;
  top: number;
  bottom: number;
  range: boolean;
  label: string;
  name: { x: number; y: number } | undefined;
}

/**
 * Shaded stretches of time behind one pane's series. A full-height shade runs from the legend's bottom to the pane's
 * floor; a box covers its price range, with a hairline edge. Each is named at its right end in a few words: a
 * full-height shade at the plot's foot, a box just above itself (below, where the legend leaves no room). A
 * name never runs off the plot's left edge, and is written over the series on a card-coloured halo, so a bar or a
 * line under it never cuts through its letters. A stretch covers its first and last bars whole: half a bar's
 * spacing past each end point.
 */
export class ChartPeriods implements ISeriesPrimitive<Time> {
  private chart: IChartApiBase<Time> | null = null;
  private series: ISeriesApi<SeriesType> | null = null;
  private requestUpdate = () => {};
  private periods: ChartPeriod[] = [];
  private colors: ChartPeriodColors = { fill: "", edge: "", text: "", halo: "" };
  /** The legend's bottom: no shade or name goes above it. */
  private top = 0;
  private readonly views: IPrimitivePaneView[] = [
    {
      // Under the series, so the lines, bars and their fills draw over the shade.
      zOrder: () => "bottom",
      renderer: () => ({ draw: (target: Target) => target.useMediaCoordinateSpace((scope) => this.shade(scope)) }),
    },
    {
      zOrder: () => "top",
      renderer: () => ({ draw: (target: Target) => target.useMediaCoordinateSpace((scope) => this.name(scope)) }),
    },
  ];

  attached({ chart, series, requestUpdate }: SeriesAttachedParameter<Time>) {
    this.chart = chart;
    this.series = series;
    this.requestUpdate = requestUpdate;
  }

  detached() {
    this.chart = null;
    this.series = null;
  }

  set(periods: ChartPeriod[], colors: ChartPeriodColors, top: number) {
    this.periods = periods;
    this.colors = colors;
    this.top = top;
    this.requestUpdate();
  }

  paneViews() {
    return this.views;
  }

  private place(
    context: CanvasRenderingContext2D,
    size: { width: number; height: number },
    measureLabels: boolean,
  ): Placed[] {
    const { chart, series } = this;
    if (!chart || !series || !this.periods.length) return [];
    const { fontSize, fontFamily } = chart.options().layout;
    if (measureLabels) context.font = `${fontSize}px ${fontFamily}`;
    const timeScale = chart.timeScale();
    const half = timeScale.options().barSpacing / 2;
    return this.periods.flatMap(({ from, to, label, range }): Placed[] => {
      const start = timeScale.timeToCoordinate(from);
      const end = timeScale.timeToCoordinate(to);
      const high = range ? series.priceToCoordinate(range.high) : this.top;
      const low = range ? series.priceToCoordinate(range.low) : size.height;
      if (start === null || end === null || high === null || low === null) return [];
      const left = Math.max(0, start - half);
      const right = Math.min(size.width, end + half);
      const top = Math.max(this.top, Math.min(high, low));
      const bottom = Math.min(size.height, Math.max(high, low));
      if (right <= left || bottom <= top) return [];
      if (!measureLabels || !label) return [{ left, right, top, bottom, range: !!range, label, name: undefined }];
      const line = fontSize / 2 + GAP;
      // The pane keeps its foot clear of the series (its scale's bottom margin), so a full-height shade's name meets
      // no line, bar or marker there; at its top a peak or an arrow over a bar can reach the legend.
      const y = !range ? size.height - line : top - line - fontSize / 2 >= this.top ? top - line : bottom + line;
      const x = Math.min(size.width - GAP, Math.max(right - GAP, context.measureText(label).width + GAP));
      return [{ left, right, top, bottom, range: !!range, label, name: { x, y } }];
    });
  }

  private shade({
    context,
    mediaSize,
  }: {
    context: CanvasRenderingContext2D;
    mediaSize: { width: number; height: number };
  }) {
    if (!this.periods.length) return;
    context.save();
    for (const { left, right, top, bottom, range } of this.place(context, mediaSize, false)) {
      context.fillStyle = this.colors.fill;
      // 40%, as a chart card's hover band: any stronger, the light --chart-2 falls under 3:1 on it (tools/contrast.mjs).
      context.globalAlpha = 0.4;
      context.fillRect(left, top, right - left, bottom - top);
      context.globalAlpha = 1;
      if (!range) continue;
      // The shade alone is faint on a light card; the edge says where the box ends.
      context.strokeStyle = this.colors.edge;
      context.lineWidth = 1;
      context.strokeRect(
        Math.round(left) + 0.5,
        Math.round(top) + 0.5,
        Math.round(right - left) - 1,
        Math.round(bottom - top) - 1,
      );
    }
    context.restore();
  }

  private name({
    context,
    mediaSize,
  }: {
    context: CanvasRenderingContext2D;
    mediaSize: { width: number; height: number };
  }) {
    if (!this.periods.some(({ label }) => label)) return;
    context.save();
    context.textAlign = "right";
    context.textBaseline = "middle";
    context.lineJoin = "round";
    context.lineWidth = 3;
    context.strokeStyle = this.colors.halo;
    context.fillStyle = this.colors.text;
    for (const { label, name } of this.place(context, mediaSize, true)) {
      if (!name) continue;
      context.strokeText(label, name.x, name.y);
      context.fillText(label, name.x, name.y);
    }
    context.restore();
  }
}
