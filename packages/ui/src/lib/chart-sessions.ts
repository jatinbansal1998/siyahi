import type {
  IChartApiBase,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  Time,
} from "lightweight-charts";

type Target = Parameters<IPrimitivePaneRenderer["draw"]>[0];

/**
 * A hairline down one pane between the last bar of a day and the first of the next. The library sets bars side by
 * side whatever the time between them, so a night or a weekend would otherwise read as one more minute.
 */
export class ChartSessions implements ISeriesPrimitive<Time> {
  private chart: IChartApiBase<Time> | null = null;
  private requestUpdate = () => {};
  /** Each day's first bar after the first day. */
  private starts: Time[] = [];
  private color = "";
  private readonly views: IPrimitivePaneView[] = [
    {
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

  set(starts: Time[], color: string) {
    this.starts = starts;
    this.color = color;
    this.requestUpdate();
  }

  paneViews() {
    return this.views;
  }

  private draw({ context, mediaSize }: { context: CanvasRenderingContext2D; mediaSize: { height: number } }) {
    if (!this.chart || !this.starts.length) return;
    const timeScale = this.chart.timeScale();
    const half = timeScale.options().barSpacing / 2;
    context.save();
    context.fillStyle = this.color;
    for (const start of this.starts) {
      const x = timeScale.timeToCoordinate(start);
      if (x !== null) context.fillRect(Math.round(x - half), 0, 1, mediaSize.height);
    }
    context.restore();
  }
}
