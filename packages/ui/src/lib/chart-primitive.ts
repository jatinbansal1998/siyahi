import type {
  IChartApiBase,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  PrimitivePaneViewZOrder,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from "lightweight-charts";

type Target = Parameters<IPrimitivePaneRenderer["draw"]>[0];
export type MediaScope = Parameters<Parameters<Target["useMediaCoordinateSpace"]>[0]>[0];

/** One media-coordinate canvas view for a Lightweight Charts series or pane primitive. */
export function mediaView(draw: (scope: MediaScope) => void, zOrder?: PrimitivePaneViewZOrder): IPrimitivePaneView {
  return {
    ...(zOrder ? { zOrder: () => zOrder } : {}),
    renderer: () => ({ draw: (target: Target) => target.useMediaCoordinateSpace(draw) }),
  };
}

/** Sets a canvas context up to stroke a card-coloured halo behind a label before filling it. */
export function setupHaloText(
  context: CanvasRenderingContext2D,
  halo: string,
  align: CanvasTextAlign,
  baseline: CanvasTextBaseline,
  font?: string,
) {
  if (font) context.font = font;
  context.textAlign = align;
  context.textBaseline = baseline;
  context.lineJoin = "round";
  context.lineWidth = 3;
  context.strokeStyle = halo;
}

/** Shared attachment lifecycle for Lightweight Charts series primitives drawn in media coordinates. */
export abstract class SeriesPrimitive implements ISeriesPrimitive<Time> {
  protected chart: IChartApiBase<Time> | null = null;
  protected attachedSeries: ISeriesApi<SeriesType> | null = null;
  protected requestUpdate = () => {};
  protected abstract readonly views: IPrimitivePaneView[];

  attached({ chart, series, requestUpdate }: SeriesAttachedParameter<Time>) {
    this.chart = chart;
    this.attachedSeries = series;
    this.requestUpdate = requestUpdate;
  }

  detached() {
    this.chart = null;
    this.attachedSeries = null;
  }

  paneViews() {
    return this.views;
  }
}
