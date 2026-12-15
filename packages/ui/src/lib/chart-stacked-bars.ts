import {
  customSeriesDefaultOptions,
  type CustomData,
  type CustomSeriesOptions,
  type CustomSeriesPricePlotValues,
  type CustomSeriesWhitespaceData,
  type ICustomSeriesPaneRenderer,
  type ICustomSeriesPaneView,
  type PaneRendererCustomData,
  type PriceToCoordinateConverter,
  type Time,
} from "lightweight-charts";

/** One timestamp's stacked bar values, ordered bottom-to-top to match `colors`. */
export interface StackedBarData extends CustomData<Time> {
  values: readonly (number | null)[];
}

export interface StackedBarsOptions extends CustomSeriesOptions {
  /** Resolved CSS colours for each segment, matching `values` by index. */
  colors: readonly string[];
}

/**
 * Custom TradingView Lightweight Charts series that draws multiple segments stacked from zero at each timestamp:
 * positive values stack upward from 0, negative values stack downward from 0. Narrow bars draw solid; wider bars
 * draw at 70% fill inside a 1px full-colour edge, matching Siyahi's bar style.
 */
export class StackedBarsSeries implements ICustomSeriesPaneView<Time, StackedBarData, StackedBarsOptions> {
  private data: PaneRendererCustomData<Time, StackedBarData> | null = null;
  private options: StackedBarsOptions = this.defaultOptions();
  private readonly paneRenderer: ICustomSeriesPaneRenderer = {
    draw: (target, priceConverter) => {
      target.useMediaCoordinateSpace(({ context }) => this.draw(context, priceConverter));
    },
  };

  renderer(): ICustomSeriesPaneRenderer {
    return this.paneRenderer;
  }

  update(data: PaneRendererCustomData<Time, StackedBarData>, seriesOptions: StackedBarsOptions): void {
    this.data = data;
    this.options = seriesOptions;
  }

  priceValueBuilder(row: StackedBarData): CustomSeriesPricePlotValues {
    let pos = 0;
    let neg = 0;
    for (const value of row.values) {
      if (value === null || !Number.isFinite(value)) continue;
      if (value >= 0) pos += value;
      else neg += value;
    }
    const net = pos + neg;
    // Include 0 so stacked bars always anchor on zero; last element is the net/total value for the price tag.
    return [neg, pos, net];
  }

  isWhitespace(data: StackedBarData | CustomSeriesWhitespaceData<Time>): data is CustomSeriesWhitespaceData<Time> {
    if (!("values" in data)) return true;
    return data.values.every((value) => value === null || !Number.isFinite(value));
  }

  defaultOptions(): StackedBarsOptions {
    return {
      ...customSeriesDefaultOptions,
      colors: [],
    };
  }

  private draw(context: CanvasRenderingContext2D, priceToCoordinate: PriceToCoordinateConverter) {
    const data = this.data;
    if (!data || !data.visibleRange) return;
    const { bars, barSpacing, visibleRange, conflationFactor } = data;
    const { colors } = this.options;
    const width = Math.max(1, Math.floor(barSpacing * conflationFactor * 0.72));
    const half = width / 2;
    const outlined = width >= 5;
    context.save();
    for (let i = visibleRange.from; i < visibleRange.to; i++) {
      const bar = bars[i];
      if (!bar) continue;
      const values = bar.originalData.values;
      let posBase = 0;
      let negBase = 0;
      const x = Math.round(bar.x - half);
      for (let s = 0; s < values.length; s++) {
        const value = values[s];
        const color = colors[s];
        if (value === null || value === undefined || !Number.isFinite(value) || value === 0 || !color) continue;
        const from = value > 0 ? posBase : negBase;
        const to = from + value;
        if (value > 0) posBase = to;
        else negBase = to;
        const yFrom = priceToCoordinate(from);
        const yTo = priceToCoordinate(to);
        if (yFrom === null || yTo === null) continue;
        const top = Math.min(yFrom, yTo);
        const height = Math.max(1, Math.abs(yFrom - yTo));
        context.fillStyle = color;
        context.globalAlpha = outlined ? 0.7 : 1;
        context.fillRect(x, top, width, height);
        if (outlined) {
          context.globalAlpha = 1;
          context.strokeStyle = color;
          context.lineWidth = 1;
          context.strokeRect(x + 0.5, top + 0.5, Math.max(0, width - 1), Math.max(0, height - 1));
        }
      }
    }
    context.restore();
  }
}
