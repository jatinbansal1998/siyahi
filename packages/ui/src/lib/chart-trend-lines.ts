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

/** A straight line through two points of a series, carried on to the plot's right edge when `extend` is set. */
export interface ChartTrendLine {
  from: { time: Time; value: number };
  to: { time: Time; value: number };
  extend: boolean;
}

type Target = Parameters<IPrimitivePaneRenderer["draw"]>[0];

/**
 * Trend lines over one pane, attached to its first series: hairline and dotted, in one colour. A line runs from its
 * first point to its second, or on to the plot's right edge along the same slope on screen, so on a log axis it
 * stays the straight line the reader sees through the two points.
 */
export class ChartTrendLines implements ISeriesPrimitive<Time> {
  private chart: IChartApiBase<Time> | null = null;
  private series: ISeriesApi<SeriesType> | null = null;
  private requestUpdate = () => {};
  private lines: ChartTrendLine[] = [];
  private color = "";
  private readonly views: IPrimitivePaneView[] = [
    { renderer: () => ({ draw: (target: Target) => target.useMediaCoordinateSpace((scope) => this.draw(scope)) }) },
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

  set(lines: ChartTrendLine[], color: string) {
    this.lines = lines;
    this.color = color;
    this.requestUpdate();
  }

  paneViews() {
    return this.views;
  }

  private draw({ context, mediaSize }: { context: CanvasRenderingContext2D; mediaSize: { width: number } }) {
    const { chart, series } = this;
    if (!chart || !series || !this.lines.length) return;
    const at = ({ time, value }: { time: Time; value: number }) => {
      const x = chart.timeScale().timeToCoordinate(time);
      const y = series.priceToCoordinate(value);
      return x === null || y === null ? null : { x, y };
    };
    context.save();
    context.strokeStyle = this.color;
    context.lineWidth = 1;
    context.setLineDash([1, 3]);
    for (const line of this.lines) {
      const a = at(line.from);
      const b = at(line.to);
      if (!a || !b || a.x === b.x) continue;
      const end = line.extend
        ? { x: mediaSize.width, y: a.y + ((b.y - a.y) * (mediaSize.width - a.x)) / (b.x - a.x) }
        : b;
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(end.x, end.y);
      context.stroke();
    }
    context.restore();
  }
}
