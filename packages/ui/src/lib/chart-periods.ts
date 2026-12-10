import type {
  IChartApiBase,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  Time,
} from "lightweight-charts";

/** A stretch of time to shade, from one point of the pane's first series to another, and its name. */
export interface ChartPeriod {
  from: Time;
  to: Time;
  label: string;
}

type Target = Parameters<IPrimitivePaneRenderer["draw"]>[0];

/**
 * Shaded stretches of time behind one pane's series, each named above its right end. The shade runs from the
 * legend's bottom to the pane's floor and the name sits in the legend's row, on the card, so the text never sits on
 * the tint. A stretch covers its first and last bars whole: half a bar's spacing past each end point.
 */
export class ChartPeriods implements ISeriesPrimitive<Time> {
  private chart: IChartApiBase<Time> | null = null;
  private requestUpdate = () => {};
  private periods: ChartPeriod[] = [];
  private fill = "";
  private color = "";
  /** The legend's bottom: the shade starts there. */
  private top = 0;
  /** The middle of the legend's first row, where the names go. */
  private row = 0;
  private readonly views: IPrimitivePaneView[] = [
    {
      // Under the series, so the lines and their fills draw over the shade.
      zOrder: () => "bottom",
      renderer: () => ({ draw: (target: Target) => target.useMediaCoordinateSpace((scope) => this.draw(scope)) }),
    },
  ];

  attached({ chart, requestUpdate }: SeriesAttachedParameter<Time>) {
    this.chart = chart;
    this.requestUpdate = requestUpdate;
  }

  detached() {
    this.chart = null;
  }

  set(periods: ChartPeriod[], fill: string, color: string, top: number, row: number) {
    this.periods = periods;
    this.fill = fill;
    this.color = color;
    this.top = top;
    this.row = row;
    this.requestUpdate();
  }

  paneViews() {
    return this.views;
  }

  private draw({
    context,
    mediaSize,
  }: {
    context: CanvasRenderingContext2D;
    mediaSize: { width: number; height: number };
  }) {
    if (!this.chart || !this.periods.length) return;
    const { fontSize, fontFamily } = this.chart.options().layout;
    const timeScale = this.chart.timeScale();
    const half = timeScale.options().barSpacing / 2;
    context.save();
    context.font = `${fontSize}px ${fontFamily}`;
    context.textAlign = "right";
    context.textBaseline = "middle";
    for (const { from, to, label } of this.periods) {
      const start = timeScale.timeToCoordinate(from);
      const end = timeScale.timeToCoordinate(to);
      if (start === null || end === null) continue;
      const left = Math.max(0, start - half);
      const right = Math.min(mediaSize.width, end + half);
      if (right <= left) continue;
      context.fillStyle = this.fill;
      // 40%, as a chart card's hover band: any stronger, the light --chart-2 falls under 3:1 on it (tools/contrast.mjs).
      context.globalAlpha = 0.4;
      context.fillRect(left, this.top, right - left, mediaSize.height - this.top);
      context.globalAlpha = 1;
      if (!label) continue;
      context.fillStyle = this.color;
      context.fillText(label, right - 4, this.row);
    }
    context.restore();
  }
}
