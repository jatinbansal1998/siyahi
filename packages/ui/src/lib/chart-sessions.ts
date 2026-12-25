import type { Time } from "lightweight-charts";
import { mediaView, SeriesPrimitive, type MediaScope } from "@siyahi/ui/lib/chart-primitive";

/**
 * A hairline down one pane between the last bar of a day and the first of the next. The library sets bars side by
 * side whatever the time between them, so a night or a weekend would otherwise read as one more minute.
 */
export class ChartSessions extends SeriesPrimitive {
  /** Each day's first bar after the first day. */
  private starts: Time[] = [];
  private color = "";
  protected readonly views = [mediaView((scope) => this.draw(scope), "bottom")];

  set(starts: Time[], color: string) {
    this.starts = starts;
    this.color = color;
    this.requestUpdate();
  }

  private draw({ context, mediaSize }: MediaScope) {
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
