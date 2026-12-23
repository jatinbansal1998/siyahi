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
import { segmentHitsBox, type Box } from "@siyahi/ui/lib/boxes";

/** A level's name, written on its line: the series whose axis the level is on, its value there, and its colour. */
export interface ChartLevelLabel {
  series: ISeriesApi<SeriesType>;
  value: number;
  text: string;
  color: string;
}

type Target = Parameters<IPrimitivePaneRenderer["draw"]>[0];

/** Pixels between a name and the plot's edge, and between it and its line. */
const GAP = 4;
/** How far past the plot a point still draws on it, by the line that runs to it. */
const EDGE = 40;
/** Where along its line a name may start, as shares of the room: the ends, then outward from the left. */
const PLACES = [0, 1, ...Array.from({ length: 11 }, (_, i) => (i + 1) / 12)];

/**
 * The levels' names in one pane. Each stands on its line where the series leave room, at the left end if it can, then
 * the right, then between: the library writes them in a box over the newest bars, which hid the price and the trades marked on it. The
 * level's value stays in its tag on the axis.
 */
export class ChartLevelLabels implements ISeriesPrimitive<Time> {
  private chart: IChartApiBase<Time> | null = null;
  private requestUpdate = () => {};
  private labels: ChartLevelLabel[] = [];
  private halo = "";
  /** The legend's bottom: no name goes above it. */
  private top = 0;
  private readonly views: IPrimitivePaneView[] = [
    {
      zOrder: () => "top",
      renderer: () => ({ draw: (target: Target) => target.useMediaCoordinateSpace((scope) => this.draw(scope)) }),
    },
  ];

  /** Every series in the pane: a name keeps clear of them all. */
  constructor(private readonly series: ISeriesApi<SeriesType>[]) {}

  attached({ chart, requestUpdate }: SeriesAttachedParameter<Time>) {
    this.chart = chart;
    this.requestUpdate = requestUpdate;
  }

  detached() {
    this.chart = null;
  }

  set(labels: ChartLevelLabel[], halo: string, top: number) {
    this.labels = labels;
    this.halo = halo;
    this.top = top;
    this.requestUpdate();
  }

  paneViews() {
    return this.views;
  }

  /** What each series draws on the plot, as segments: a line from point to point, and a bar's height. */
  private drawn(width: number): [number, number, number, number][] {
    const timeScale = this.chart?.timeScale();
    if (!timeScale) return [];
    const visible = timeScale.getVisibleLogicalRange();
    const segments: [number, number, number, number][] = [];
    for (const series of this.series) {
      if (series.options().visible === false) continue;
      const all = series.data();
      const start = visible ? Math.max(0, Math.floor(visible.from) - 2) : 0;
      const end = visible ? Math.min(all.length - 1, Math.ceil(visible.to) + 2) : all.length - 1;
      let last: [number, number] | undefined;
      for (let i = start; i <= end; i += 1) {
        const item = all[i]!;
        const [high, low] =
          "high" in item ? [item.high, item.low] : "value" in item ? [item.value, item.value] : [undefined, undefined];
        const x = high === undefined ? null : timeScale.timeToCoordinate(item.time);
        if (high === undefined || low === undefined || x === null) {
          last = undefined;
          continue;
        }
        const top = series.priceToCoordinate(high);
        const bottom = series.priceToCoordinate(low);
        if (top === null || bottom === null) continue;
        if (x >= -EDGE && x <= width + EDGE) {
          segments.push([x, top, x, bottom]);
          if (last) segments.push([last[0], last[1], x, top]);
        }
        last = [x, top];
      }
    }
    return segments;
  }

  private draw({
    context,
    mediaSize,
  }: {
    context: CanvasRenderingContext2D;
    mediaSize: { width: number; height: number };
  }) {
    if (!this.chart || !this.labels.length) return;
    const { fontSize, fontFamily } = this.chart.options().layout;
    context.save();
    context.font = `${fontSize}px ${fontFamily}`;
    context.textAlign = "left";
    context.textBaseline = "top";
    context.lineJoin = "round";
    context.lineWidth = 3;
    context.strokeStyle = this.halo;
    const widths = this.labels.map(({ text }) => context.measureText(text).width);
    const segments = this.drawn(mediaSize.width);
    const written: Box[] = [];
    this.labels.forEach(({ series, value, text, color }, index) => {
      const width = widths[index] ?? 0;
      const y = series.priceToCoordinate(value);
      if (y === null || y < 0 || y > mediaSize.height) return;
      const room = mediaSize.width - 2 * GAP - width;
      const places = PLACES.map((share) => GAP + share * room).flatMap((left) =>
        [y - GAP - fontSize, y + GAP].map((top) => ({ left, right: left + width, top, bottom: top + fontSize })),
      );
      const fits = places.filter(
        (box) =>
          box.top >= this.top &&
          box.bottom <= mediaSize.height &&
          !written.some(
            (other) =>
              other.left < box.right + GAP &&
              box.left < other.right + GAP &&
              other.top < box.bottom &&
              box.top < other.bottom,
          ),
      );
      const clear = fits.find((box) => !segments.some(([x0, y0, x1, y1]) => segmentHitsBox(x0, y0, x1, y1, box)));
      const placed = clear ?? fits[0];
      if (!placed) return;
      written.push(placed);
      context.strokeText(text, placed.left, placed.top);
      context.fillStyle = color;
      context.fillText(text, placed.left, placed.top);
    });
    context.restore();
  }
}
