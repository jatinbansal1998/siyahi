// Registry: @heatmap/calendar-heatmap
// Origin: https://shadcn-heatmap.pages.dev/r/calendar-heatmap.json
// Licence: MIT, Copyright (c) 2026 ChingRu, https://github.com/rutopio/shadcn-heatmap/blob/master/LICENSE
// Copied: 2026-10-20, sha256 93e31382cd9323695a69611c1323b1d31b84cf7157a0557d686d706fefdb371e
// Siyahi edit: the surrounding card owns padding; the heatmap body owns scrolling.
// Siyahi edit: without a blockSize, cells are sized from the heatmap's width
// so the calendar spans its card, scrolling only below a readable cell.
// Siyahi edit: continuous months are one strip, with the year as the tick at
// each January instead of a row per calendar year, and a narrow screen opens
// on the latest weeks.
// Siyahi edit: a row's total counts the days drawn in that row.
// Siyahi edit: legend swatches keep one size however large the cells grow.
// Siyahi edit: a Block takes `selected`, the page's picked cell, drawn with a
// ring in the text colour and announced as pressed, as a Treemap tile is.
// Siyahi edit: `signed` colours each day by its sign and size on the Treemap
// and ChangeGrid heat scale (lib/heat.ts), deepest at `range` or the largest
// day, and the legend shows its loss and gain steps: a daily profit or loss
// has no single direction for one hue's fade to follow. A signed day carries a
// full-colour edge (3:1 on the card, which its faint tint is not), a loss is
// round and a gain square so the sign never rests on colour alone, and a day
// with no change or no figure is muted inside the field-edge colour.
// Siyahi edit: hover, `highlighted` and keyboard focus draw an outline (the
// text colour, or the focus ring's) and never fade the day's colour; the ring
// a focused SVG cell was given never drew. The picked cell's ring is a
// class too, so focus outranks it.
// Siyahi edit: every optional prop also takes undefined (`?: T | undefined`), so a
// page under exactOptionalPropertyTypes can write `prop: cond ? value : undefined`.
// Siyahi edit: a month tick the scrolled strip cuts at its left edge is left
// out, and the year moves to the first tick in view.
// Siyahi edit: `weekdays` draws only those days of the week, as WeekdayHeatmap's
// does: [1, 2, 3, 4, 5] for a market's trading days, with no empty weekend rows.
// A signed legend says a grey day had no change or no figure, as a day the
// market was shut has none.
// Siyahi edit: cells and legend swatches are square (blockRadius 0, was 2), as every
// box is; a signed loss day stays round, since its shape carries the sign.
// Siyahi edit: stabilize weekdays/labels memos, separate month-label computation from resize,
// throttle MonthTicks horizontal scroll via requestAnimationFrame, and skip ResizeObserver when blockSize is fixed.
import type { Locale, Day as WeekDay } from "date-fns";
import {
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  formatISO,
  getDay,
  getMonth,
  getYear,
  nextDay,
  parseISO,
  subWeeks,
} from "date-fns";
import type { CSSProperties, HTMLAttributes, ReactNode, RefObject } from "react";
import { createContext, Fragment, use, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { cn } from "@siyahi/ui/lib/utils";
// Siyahi edit: interactive grids share one keyboard entry and spatial arrow navigation.
// Siyahi edit: a focused cell shows the theme's focus outline, a square clear
// of it, instead of a stroke in the ring colour, which matched a picked
// cell's stroke once focus took the text colour.
import { useHeatmapNavigation } from "@siyahi/ui/lib/heatmap-navigation";
import { useElementWidth } from "@siyahi/ui/lib/use-element-width";
import { HEAT_STEPS, heat, heatFill } from "@siyahi/ui/lib/heat";

export type Activity = {
  date: string;
  value: number;
};

type ActivityWithLevel = Activity & {
  level: number;
};

type Week = Array<ActivityWithLevel | undefined>;

type YearRow = {
  year: number;
  startMonth: number;
  weeks: Week[];
};

export type Labels = {
  months?: string[] | undefined;
  weekdays?: string[] | undefined;
  stat?: string | undefined; // Stat text template. Placeholders: {{value}}, {{year}}
  cellLabel?: string | undefined; // aria-label template. Placeholders: {{date}}, {{value}}
  heatmapLabel?: string | undefined; // aria-label for the heatmap SVG. Placeholder: {{year}}
  legendLabel?: string | undefined; // aria-label for the legend fieldset
  legendLevelLabel?: string | undefined; // aria-label template for legend swatches. Placeholder: {{level}}
};

export type ColorConfig = {
  empty?: string | undefined;
  scale?: string | undefined;
};

type MonthLabel = {
  weekIndex: number;
  label: string;
  year?: number | undefined;
};

// Non-normalized: 1 empty + (levels-1) colored steps. Normalized: levels colored steps, no empty.
const colorStepCount = (levels: number, isNormalized: boolean) =>
  Math.max(1, isNormalized ? levels : levels - 1);

const getLevelFill = (
  level: number,
  levels: number,
  isNormalized: boolean,
  colors?: ColorConfig,
): string => {
  const emptyColor = colors?.empty ?? "var(--color-secondary)";
  const scaleColor = colors?.scale ?? "var(--color-chart-1)";

  if (level === 0) return emptyColor;
  const steps = colorStepCount(levels, isNormalized);
  const opacity =
    steps === 1 ? 100 : Math.round(20 + ((level - 1) * 80) / (steps - 1));
  return `color-mix(in oklch, ${scaleColor} ${opacity}%, transparent)`;
};

const calculateLevel = (
  value: number,
  minValue: number,
  maxValue: number,
  levels: number,
  isNormalized: boolean,
): number => {
  const steps = colorStepCount(levels, isNormalized);
  if (!Number.isFinite(value)) return isNormalized ? 1 : 0;
  if (isNormalized) {
    if (maxValue <= minValue) return 1;
    const percentage = (value - minValue) / (maxValue - minValue);
    return Math.max(1, Math.min(steps, Math.ceil(percentage * steps)));
  }
  if (value <= 0 || maxValue <= 0) return 0;
  const percentage = value / maxValue;
  return Math.max(1, Math.min(steps, Math.ceil(percentage * steps)));
};

const generateMonthLabels = (locale?: Locale): string[] => {
  return Array.from({ length: 12 }, (_, i) => {
    const date = new Date(2000, i, 1);
    if (locale) return format(date, "LLL", { locale });
    return date.toLocaleString("en-US", { month: "short" });
  });
};

const generateWeekdayLabels = (locale?: Locale): string[] => {
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(2000, 0, 2 + i);
    if (locale) return format(date, "EEE", { locale });
    return date.toLocaleString("en-US", { weekday: "short" });
  });
};

type CalendarHeatmapContextType = {
  data: ActivityWithLevel[];
  weeks: Week[];
  yearRows: YearRow[];
  blockMargin: number;
  blockRadius: number;
  blockSize: number;
  blockAspectRatio: number;
  blockWidth: number;
  fontSize: number;
  labels: Labels;
  labelHeight: number;
  levels: number;
  isNormalized: boolean;
  totalCount: number;
  weekStart: WeekDay;
  /** The day of the week each drawn row holds, top to bottom. */
  rows: WeekDay[];
  year: number;
  width: number;
  height: number;
  hasEmptyColumn: boolean;
  continuousMonths: boolean;
  locale?: Locale | undefined;
  colors?: ColorConfig | undefined;
  /** The change that takes the deepest step when the heatmap is signed; null when it fades one hue. */
  signedRange: number | null;
};

/** How a signed day is drawn: its heat tint, the edge that carries its sign's colour, and whether it is round. */
const signedMark = (value: number) => {
  const known = Number.isFinite(value) ? value : 0;
  const side = known > 0 ? "var(--positive)" : known < 0 ? "var(--negative)" : "var(--input)";
  return { stroke: side, round: known < 0 };
};

const EMPTY_STYLE: CSSProperties = {};
const LABEL_MARGIN = 8;
const WEEKDAY_LABEL_WIDTH = 40;
const STROKE_PADDING = 3;
const LEGEND_SWATCH = 12;
// A fitted cell stays between these: smaller is unreadable (the body scrolls
// instead), larger turns a year into a wall of tiles.
const MIN_FITTED_BLOCK = 10;
const MAX_FITTED_BLOCK = 20;
const DEFAULT_BLOCK = 12;

const CalendarHeatmapContext = createContext<CalendarHeatmapContextType | null>(
  null,
);

const useCalendarHeatmap = () => {
  const context = use(CalendarHeatmapContext);

  if (!context) {
    throw new Error(
      "CalendarHeatmap components must be used within a CalendarHeatmap",
    );
  }

  return context;
};

const fillHoles = (activities: ActivityWithLevel[]): ActivityWithLevel[] => {
  if (activities.length === 0) {
    return [];
  }

  const sortedActivities = [...activities].sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  const calendar = new Map<string, ActivityWithLevel>(
    activities.map((a) => [a.date, a]),
  );

  const firstActivity = sortedActivities[0] as ActivityWithLevel;
  const lastActivity = sortedActivities.at(-1);

  if (!lastActivity) {
    return [];
  }

  return eachDayOfInterval({
    start: parseISO(firstActivity.date),
    end: parseISO(lastActivity.date),
  }).map((day) => {
    const date = formatISO(day, { representation: "date" });

    if (calendar.has(date)) {
      return calendar.get(date) as ActivityWithLevel;
    }

    return {
      date,
      value: 0,
      level: 0,
    };
  });
};

const groupByYearAndMonth = (
  activities: ActivityWithLevel[],
  weekStart: WeekDay = 0,
  hasEmptyColumn = false,
): YearRow[] => {
  if (activities.length === 0) {
    return [];
  }

  const normalizedActivities = fillHoles(activities);

  const activitiesByYearMonth = new Map<string, ActivityWithLevel[]>();

  for (const activity of normalizedActivities) {
    const date = parseISO(activity.date);
    const year = getYear(date);
    const month = getMonth(date);
    const key = `${year}-${String(month).padStart(2, "0")}`;

    if (!activitiesByYearMonth.has(key)) {
      activitiesByYearMonth.set(key, []);
    }
    activitiesByYearMonth.get(key)?.push(activity);
  }

  const sortedKeys = Array.from(activitiesByYearMonth.keys()).sort();

  if (sortedKeys.length === 0) {
    return [];
  }

  const firstKey = sortedKeys[0];
  const [firstYearStr, firstMonthStr] = firstKey.split("-");
  const startYear = parseInt(firstYearStr, 10);
  const startMonth = parseInt(firstMonthStr, 10);

  const yearRows: YearRow[] = [];
  let currentYear = startYear;
  let currentMonth = startMonth;

  while (true) {
    const rowWeeks: Week[] = [];
    let hasData = false;

    for (let monthOffset = 0; monthOffset < 12; monthOffset++) {
      const monthIndex = (currentMonth + monthOffset) % 12;
      const yearOffset = Math.floor((currentMonth + monthOffset) / 12);
      const year = currentYear + yearOffset;
      const key = `${year}-${String(monthIndex).padStart(2, "0")}`;

      const monthActivities = activitiesByYearMonth.get(key) || [];

      if (monthActivities.length > 0) {
        hasData = true;

        const firstActivity = monthActivities[0] as ActivityWithLevel;
        const firstDate = parseISO(firstActivity.date);
        const firstCalendarDate =
          getDay(firstDate) === weekStart
            ? firstDate
            : subWeeks(nextDay(firstDate, weekStart), 1);

        const paddedActivities: Array<ActivityWithLevel | undefined> = [
          ...new Array(
            differenceInCalendarDays(firstDate, firstCalendarDate),
          ).fill(undefined),
          ...monthActivities,
        ];

        const numberOfWeeks = Math.ceil(paddedActivities.length / 7);
        const monthWeeks: Week[] = new Array(numberOfWeeks)
          .fill(undefined)
          .map((_, weekIndex) =>
            paddedActivities.slice(weekIndex * 7, weekIndex * 7 + 7),
          );

        if (hasEmptyColumn && rowWeeks.length > 0) {
          rowWeeks.push(new Array(7).fill(undefined) as Week);
        }

        rowWeeks.push(...monthWeeks);
      }
    }

    if (!hasData) {
      break;
    }

    yearRows.push({
      year: currentYear,
      startMonth: currentMonth,
      weeks: rowWeeks,
    });

    currentYear++;
    currentMonth = startMonth;

    const hasNextYearData = sortedKeys.some((key) => {
      const [yearStr] = key.split("-");
      return parseInt(yearStr, 10) >= currentYear;
    });

    if (!hasNextYearData) {
      break;
    }
  }

  return yearRows;
};

const groupContinuous = (
  activities: ActivityWithLevel[],
  weekStart: WeekDay = 0,
): YearRow[] => {
  if (activities.length === 0) return [];

  const normalizedActivities = fillHoles(activities);

  const first = normalizedActivities[0] as ActivityWithLevel;
  const firstDate = parseISO(first.date);
  const firstCalendarDate =
    getDay(firstDate) === weekStart
      ? firstDate
      : subWeeks(nextDay(firstDate, weekStart), 1);

  const leadingPad = differenceInCalendarDays(firstDate, firstCalendarDate);

  const padded: Array<ActivityWithLevel | undefined> = [
    ...new Array(leadingPad).fill(undefined),
    ...normalizedActivities,
  ];

  const numberOfWeeks = Math.ceil(padded.length / 7);
  const allWeeks: Week[] = new Array(numberOfWeeks)
    .fill(undefined)
    .map((_, i) => padded.slice(i * 7, i * 7 + 7));

  return [{ year: getYear(firstDate), startMonth: 0, weeks: allWeeks }];
};

const getMonthLabels = (
  weeks: Week[],
  monthNames: string[] = generateMonthLabels(),
  yearTicks = false,
): MonthLabel[] => {
  const ticks = weeks
    .reduce<MonthLabel[]>((labels, week, weekIndex) => {
      const firstActivity = week.find((activity) => activity !== undefined);

      if (!firstActivity) {
        return labels;
      }

      const date = parseISO(firstActivity.date);
      const month = monthNames[getMonth(date)];

      if (!month) {
        const monthName = new Date(firstActivity.date).toLocaleString("en-US", {
          month: "short",
        });
        throw new Error(
          `Unexpected error: undefined month label for ${monthName}.`,
        );
      }

      const prevLabel = labels.at(-1);

      if (weekIndex === 0 || !prevLabel || prevLabel.label !== month) {
        return labels.concat({ weekIndex, label: month, year: getMonth(date) === 0 ? getYear(date) : undefined });
      }

      return labels;
    }, [])
    .filter(({ weekIndex }, index, labels) => {
      const minWeeks = 3;

      if (index === 0) {
        return labels[1] && labels[1].weekIndex - weekIndex >= minWeeks;
      }

      if (index === labels.length - 1) {
        return weeks.slice(weekIndex).length >= minWeeks;
      }

      return true;
    });
  // January reads as its year, so a strip across two years needs no year rows.
  return yearTicks
    ? ticks.map((tick) => (tick.year === undefined ? tick : { ...tick, label: String(tick.year) }))
    : ticks;
};

/** With no January among them, the first of the ticks in view names its year: "May 2026". */
const nameYear = (ticks: MonthLabel[], weeks: Week[]): MonthLabel[] => {
  const [first] = ticks;
  if (!first || ticks.some(({ year }) => year !== undefined)) return ticks;
  const day = weeks[first.weekIndex]?.find((activity) => activity !== undefined);
  return day ? [{ ...first, label: `${first.label} ${getYear(parseISO(day.date))}` }, ...ticks.slice(1)] : ticks;
};

/** How far the strip is scrolled, throttled to animation frames so 120Hz scrolling only updates once per frame. */
const useScrollLeft = (scroller: RefObject<HTMLElement | null>): number => {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    let frame = 0;
    const sync = () => {
      frame = 0;
      const next = Math.round(element.scrollLeft);
      setLeft((prev) => (prev === next ? prev : next));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    sync();
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      element.removeEventListener("scroll", onScroll);
    };
  }, [scroller]);
  return left;
};

type MonthTicksProps = {
  ticks: MonthLabel[];
  weeks: Week[];
  scroller: RefObject<HTMLElement | null>;
  /** Where week `weekIndex`'s column starts, from the strip's left edge. */
  x: (weekIndex: number) => number;
  yearTicks: boolean;
  fontSize: number;
  className?: string | undefined;
};

// A strip wider than its card opens on its latest weeks, so its first ticks sit under the left edge; drawn, they
// were cut to their last letters ("Apr 2026" read as "6"), so a tick not wholly in view is left out.
const MonthTicks = ({ ticks, weeks, scroller, x, yearTicks, fontSize, className }: MonthTicksProps) => {
  const scrolled = useScrollLeft(scroller);
  const inView = ticks.filter(({ weekIndex }) => x(weekIndex) >= scrolled);
  return (
    <g className={cn("fill-current font-mono", className)}>
      {(yearTicks ? nameYear(inView, weeks) : inView).map(({ label, weekIndex }) => (
        <text
          dominantBaseline="hanging"
          key={weekIndex}
          x={x(weekIndex)}
          style={{ fontSize: `${fontSize * 0.75}px` }}
        >
          {label}
        </text>
      ))}
    </g>
  );
};

export type CalendarHeatmapProps = HTMLAttributes<HTMLDivElement> & {
  data: Activity[];
  weekStart?: WeekDay | undefined;
  /** The days of the week to draw, 0 Sunday to 6 Saturday: [1, 2, 3, 4, 5] for trading days. Default every day. */
  weekdays?: readonly WeekDay[] | undefined;
  continuousMonths?: boolean | undefined;
  hasEmptyColumn?: boolean | undefined;
  blockSize?: number | undefined;
  blockMargin?: number | undefined;
  blockRadius?: number | undefined;
  blockAspectRatio?: number | undefined;
  levels?: number | undefined;
  isNormalized?: boolean | undefined;
  /** Colour each day green or red by its sign, deeper the larger it is, for a daily gain or loss. */
  signed?: boolean | undefined;
  /** With signed: the size that takes the deepest step. Defaults to the largest day's. */
  range?: number | undefined;
  colors?: ColorConfig | undefined;
  locale?: Locale | undefined;
  labels?: Labels | undefined;
  fontSize?: number | undefined;
  emptyState?: ReactNode;
  totalCount?: number | undefined;
  style?: CSSProperties | undefined;
  className?: string | undefined;
  children: ReactNode;
};

/**
 * Calendar Heatmap
 *
 * A GitHub-style contribution calendar showing daily activity over months and years.
 * Each cell represents one day, arranged in weeks (rows) and months (columns).
 *
 * @example
 * ```tsx
 * <CalendarHeatmap data={data} weekStart={1} continuousMonths>
 *   <CalendarHeatmapBody>
 *     {({ activity, dayIndex, weekIndex }) => (
 *       <CalendarHeatmapBlock
 *         activity={activity}
 *         dayIndex={dayIndex}
 *         weekIndex={weekIndex}
 *       />
 *     )}
 *   </CalendarHeatmapBody>
 *   <CalendarHeatmapFooter>
 *     <CalendarHeatmapStat />
 *     <CalendarHeatmapLegend />
 *   </CalendarHeatmapFooter>
 * </CalendarHeatmap>
 * ```
 *
 * @param data - Array of activities with date (YYYY-MM-DD) and value
 * @param weekStart - First day of week (0=Sunday, 1=Monday). Default: 0
 * @param continuousMonths - Display months continuously vs. grouped by year. Default: true
 * @param hasEmptyColumn - Add empty column between months. Default: false
 * @param blockAspectRatio - Width/height ratio of blocks. Default: 1
 * @param levels - Total number of legend cells (including empty when not normalized). Default: 5
 * @param isNormalized - When true, uses min-max normalization across the dataset (suitable for signed values). When false (default), treats 0 as empty and scales from 0 to max.
 */
export const CalendarHeatmap = ({
  data,
  weekStart = 0,
  weekdays,
  continuousMonths = true,
  hasEmptyColumn = false,
  blockSize: blockSizeProp,
  blockMargin = 4,
  blockRadius = 0,
  blockAspectRatio = 1,
  levels: levelsProp = 5,
  isNormalized = false,
  signed = false,
  range,
  colors,
  locale,
  labels: labelsProp,
  fontSize = 14,
  emptyState,
  totalCount: totalCountProp,
  style = EMPTY_STYLE,
  className,
  children,
  ...props
}: CalendarHeatmapProps) => {
  const levels = Math.max(1, levelsProp);
  const [rootRef, rootWidth] = useElementWidth<HTMLDivElement>(blockSizeProp === undefined);
  const weekdaysKey = weekdays ? weekdays.join(",") : "";
  const weekdaySet = useMemo(
    () => (weekdaysKey ? new Set(weekdaysKey.split(",").map(Number) as WeekDay[]) : null),
    [weekdaysKey],
  );
  const rows = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ((weekStart + i) % 7) as WeekDay).filter(
        (day) => !weekdaySet || weekdaySet.has(day),
      ),
    [weekStart, weekdaySet],
  );
  // A day that is not drawn sets no scale and counts in no total.
  const shown = useMemo(
    () => (weekdaySet ? data.filter(({ date }) => weekdaySet.has(getDay(parseISO(date)) as WeekDay)) : data),
    [data, weekdaySet],
  );

  const dataWithLevels = useMemo((): ActivityWithLevel[] => {
    if (shown.length === 0) return [];

    const maxCount = shown.reduce((max, d) => Math.max(max, d.value), 1);
    const minCount = isNormalized
      ? shown.reduce((min, d) => Math.min(min, d.value), Infinity)
      : 0;

    return shown.map((activity) => ({
      ...activity,
      level: calculateLevel(
        activity.value,
        minCount,
        maxCount,
        levels,
        isNormalized,
      ),
    }));
  }, [shown, levels, isNormalized]);

  const yearRows = useMemo(
    () =>
      continuousMonths
        ? groupContinuous(dataWithLevels, weekStart)
        : groupByYearAndMonth(dataWithLevels, weekStart, hasEmptyColumn),
    [dataWithLevels, weekStart, hasEmptyColumn, continuousMonths],
  );
  const weeks = useMemo(() => yearRows.flatMap((r) => r.weeks), [yearRows]);
  const signedRange = useMemo(() => {
    if (!signed) return null;
    if (range !== undefined && Number.isFinite(range) && range > 0) return range;
    let max = 0;
    for (const d of shown) {
      if (Number.isFinite(d.value)) {
        const abs = Math.abs(d.value);
        if (abs > max) max = abs;
      }
    }
    return max;
  }, [signed, range, shown]);

  const defaultMonthLabels = useMemo(() => generateMonthLabels(locale), [locale]);
  const defaultWeekdayLabels = useMemo(() => generateWeekdayLabels(locale), [locale]);
  const labelMonthsKey = labelsProp?.months?.join("\0");
  const labelWeekdaysKey = labelsProp?.weekdays?.join("\0");
  const labelStat = labelsProp?.stat;
  const labelCell = labelsProp?.cellLabel;
  const labelHeatmap = labelsProp?.heatmapLabel;
  const labelLegend = labelsProp?.legendLabel;
  const labelLegendLevel = labelsProp?.legendLevelLabel;
  const labels = useMemo(
    () => ({
      months: labelsProp?.months ?? defaultMonthLabels,
      weekdays: labelsProp?.weekdays ?? defaultWeekdayLabels,
      stat: labelStat,
      cellLabel: labelCell ?? "{{date}}: {{value}} contributions",
      heatmapLabel: labelHeatmap ?? "Contribution heatmap for {{year}}",
      legendLabel: labelLegend ?? "Activity intensity legend",
      legendLevelLabel: labelLegendLevel ?? "{{level}} contributions",
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by content strings so inline `labels={{ ... }}` stays stable across hover/click renders
    [
      defaultMonthLabels,
      defaultWeekdayLabels,
      labelMonthsKey,
      labelWeekdaysKey,
      labelStat,
      labelCell,
      labelHeatmap,
      labelLegend,
      labelLegendLevel,
    ],
  );
  const labelHeight = fontSize + LABEL_MARGIN;

  const year = useMemo(
    () => (data.length > 0 ? getYear(parseISO(data[0].date)) : new Date().getFullYear()),
    [data],
  );

  const totalCount = useMemo(
    () =>
      typeof totalCountProp === "number"
        ? totalCountProp
        : dataWithLevels.reduce((sum, activity) => sum + activity.value, 0),
    [totalCountProp, dataWithLevels],
  );

  const fitted =
    (rootWidth - WEEKDAY_LABEL_WIDTH - STROKE_PADDING * 2 + blockMargin) /
      Math.max(weeks.length, 1) -
    blockMargin;
  const blockSize =
    blockSizeProp ??
    (rootWidth > 0
      ? Math.min(MAX_FITTED_BLOCK, Math.max(MIN_FITTED_BLOCK, fitted)) /
        blockAspectRatio
      : DEFAULT_BLOCK);
  const blockWidth = blockSize * blockAspectRatio;
  const width = weeks.length * (blockWidth + blockMargin) - blockMargin;
  const height = labelHeight + (blockSize + blockMargin) * rows.length - blockMargin;

  const contextValue = useMemo<CalendarHeatmapContextType>(
    () => ({
      data: dataWithLevels,
      weeks,
      yearRows,
      blockMargin,
      blockRadius,
      blockSize,
      blockAspectRatio,
      blockWidth,
      fontSize,
      labels,
      labelHeight,
      levels,
      isNormalized,
      totalCount,
      weekStart,
      rows,
      year,
      width,
      height,
      hasEmptyColumn,
      continuousMonths,
      locale,
      colors,
      signedRange,
    }),
    [
      dataWithLevels,
      weeks,
      yearRows,
      blockMargin,
      blockRadius,
      blockSize,
      blockAspectRatio,
      blockWidth,
      fontSize,
      labels,
      labelHeight,
      levels,
      isNormalized,
      totalCount,
      weekStart,
      rows,
      year,
      width,
      height,
      hasEmptyColumn,
      continuousMonths,
      locale,
      colors,
      signedRange,
    ],
  );

  if (data.length === 0) {
    return emptyState ? emptyState : null;
  }

  return (
    <CalendarHeatmapContext value={contextValue}>
      <div
        ref={rootRef}
        data-slot="calendar-heatmap"
        className={cn(
          "flex flex-col gap-2",
          blockSizeProp === undefined ? "w-full" : "w-max max-w-full",
          className,
        )}
        style={{ fontSize, ...style }}
        {...props}
      >
        {children}
      </div>
    </CalendarHeatmapContext>
  );
};

export type CalendarHeatmapBlockProps = HTMLAttributes<SVGRectElement> & {
  /** The cell the page has picked: drawn with a ring and announced as pressed. */
  selected?: boolean | undefined;
  activity: ActivityWithLevel;
  dayIndex: number;
  weekIndex: number;
  highlighted?: boolean | undefined;
  onCellClick?: ((activity: ActivityWithLevel) => void) | undefined;
  onCellHover?: ((activity: ActivityWithLevel | null) => void) | undefined;
};

export const CalendarHeatmapBlock = ({
  ref,
  activity,
  dayIndex,
  weekIndex,
  highlighted = false,
  selected = false,
  onCellClick,
  onCellHover,
  onClick,
  onKeyDown,
  onMouseEnter,
  onMouseLeave,
  className,
  style: styleProp,
  ...props
}: CalendarHeatmapBlockProps & {
  ref?: React.RefObject<SVGRectElement | null> | undefined;
}) => {
  const {
    blockSize,
    blockWidth,
    blockMargin,
    blockRadius,
    labelHeight,
    labels,
    levels,
    isNormalized,
    colors,
    signedRange,
  } = useCalendarHeatmap();

  const level = Math.max(
    0,
    Math.min(colorStepCount(levels, isNormalized), activity.level),
  );

  const mark = signedRange === null ? null : signedMark(activity.value);

  const ariaLabel = (labels.cellLabel ?? "{{date}}: {{value}} contributions")
    .replace("{{date}}", activity.date)
    .replace("{{value}}", String(activity.value));

  return (
    <rect
      ref={ref}
      data-slot="calendar-heatmap-block"
      role={onCellClick ? "button" : "img"}
      aria-pressed={onCellClick ? selected : undefined}
      tabIndex={onCellClick ? 0 : -1}
      aria-label={ariaLabel}
      className={cn(
        "hover:stroke-foreground hover:stroke-1",
        highlighted && "stroke-foreground stroke-1",
        // The picked cell carries a ring in the text colour, as a Treemap tile does; the fill keeps its level. A class,
        // not an inline style, so keyboard focus on the picked cell still draws its own ring over it.
        selected && "stroke-foreground stroke-2 hover:stroke-2",
        onCellClick &&
          "cursor-pointer",
        className,
      )}
      data-value={activity.value}
      data-date={activity.date}
      data-level={level}
      data-highlighted={highlighted || undefined}
      data-selected={selected || undefined}
      height={blockSize}
      rx={mark?.round ? blockSize / 2 : blockRadius}
      ry={mark?.round ? blockSize / 2 : blockRadius}
      width={blockWidth}
      // A signed day's edge is an attribute, not a style, so hover and focus outlines (classes) still win over it.
      stroke={mark?.stroke}
      strokeWidth={mark ? 1 : undefined}
      x={(blockWidth + blockMargin) * weekIndex}
      y={labelHeight + (blockSize + blockMargin) * dayIndex}
      style={{
        fill:
          signedRange === null
            ? getLevelFill(level, levels, isNormalized, colors)
            : heat(activity.value, signedRange),
        ...styleProp,
      }}
      onClick={(event) => {
        onCellClick?.(activity);
        onClick?.(event);
      }}
      onKeyDown={(event) => {
        if (onCellClick && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onCellClick(activity);
        }
        onKeyDown?.(event);
      }}
      onMouseEnter={(event) => {
        onCellHover?.(activity);
        onMouseEnter?.(event);
      }}
      onMouseLeave={(event) => {
        onCellHover?.(null);
        onMouseLeave?.(event);
      }}
      {...props}
    />
  );
};
CalendarHeatmapBlock.displayName = "CalendarHeatmapBlock";

export type CalendarHeatmapBodyProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "children"
> & {
  hideMonthLabels?: boolean | undefined;
  hideWeekdayLabels?: boolean | undefined;
  hideYearLabels?: boolean | undefined;
  className?: string | undefined;
  labelClassName?: string | undefined;
  yearClassName?: string | undefined;
  children: (props: {
    activity: ActivityWithLevel;
    dayIndex: number;
    weekIndex: number;
  }) => ReactNode;
  renderYearFooter?: ((props: { year: number; totalCount: number }) => ReactNode) | undefined;
};

export const CalendarHeatmapBody = ({
  hideMonthLabels = false,
  hideWeekdayLabels = false,
  hideYearLabels = false,
  className,
  labelClassName,
  yearClassName,
  children,
  renderYearFooter,
  ...props
}: CalendarHeatmapBodyProps) => {
  const navigation = useHeatmapNavigation();
  const {
    yearRows,
    blockSize,
    blockWidth,
    blockMargin,
    labels,
    labelHeight,
    fontSize,
    rows,
    weekStart,
    continuousMonths,
  } = useCalendarHeatmap();

  const weekdayLabelWidth = hideWeekdayLabels ? 0 : WEEKDAY_LABEL_WIDTH;
  const strokePadding = STROKE_PADDING;

  // Split data-derived month labels & totals from size-derived dimensions so window resizes never re-parse ISO dates.
  const rowMeta = useMemo(
    () =>
      yearRows.map((yearRow) => {
        let yearTotalCount = 0;
        for (const week of yearRow.weeks) {
          for (const activity of week) {
            if (activity) yearTotalCount += activity.value;
          }
        }
        return {
          yearRow,
          monthLabels: getMonthLabels(yearRow.weeks, labels.months, continuousMonths),
          yearTotalCount,
        };
      }),
    [yearRows, labels.months, continuousMonths],
  );

  const rowData = useMemo(
    () =>
      rowMeta.map((entry) => ({
        ...entry,
        width: entry.yearRow.weeks.length * (blockWidth + blockMargin) - blockMargin,
        height: labelHeight + (blockSize + blockMargin) * rows.length - blockMargin,
      })),
    [rowMeta, blockSize, blockWidth, blockMargin, labelHeight, rows.length],
  );

  const maxWidth = Math.max(...rowData.map((r) => r.width));
  const totalWidth = weekdayLabelWidth + maxWidth + strokePadding * 2;

  // The latest weeks matter most; when the strip outgrows a phone, show them first.
  const scroller = navigation.ref;
  useLayoutEffect(() => {
    if (continuousMonths && scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [continuousMonths, scroller, totalWidth]);

  return (
    <div
      data-slot="calendar-heatmap-body"
      ref={navigation.ref}
      className={cn(
        "flex max-w-full flex-col gap-6 overflow-x-auto overflow-y-hidden py-4",
        className,
      )}
      {...props}
      onKeyDown={(event) => { props.onKeyDown?.(event); if (!event.defaultPrevented) navigation.onKeyDown(event); }}
    >
      {rowData.map(({ yearRow, height, monthLabels, yearTotalCount }) => (
        <div key={`year-row-${yearRow.year}`}>
          {!hideYearLabels && !continuousMonths && (
            <div className={cn("mb-2 text-muted-foreground", yearClassName)}>
              {yearRow.year}
            </div>
          )}
          <svg
            role="img"
            aria-label={(
              labels.heatmapLabel ?? "Contribution heatmap for {{year}}"
            ).replace("{{year}}", String(yearRow.year))}
            className="block overflow-visible rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            height={height + strokePadding * 2}
            viewBox={`0 0 ${totalWidth} ${height + strokePadding * 2}`}
            width={totalWidth}
          >
            <g transform={`translate(0, ${strokePadding})`}>
              {!hideMonthLabels && (
                <MonthTicks
                  ticks={monthLabels}
                  weeks={yearRow.weeks}
                  scroller={navigation.ref}
                  x={(weekIndex) => weekdayLabelWidth + strokePadding + (blockWidth + blockMargin) * weekIndex}
                  yearTicks={continuousMonths}
                  fontSize={fontSize}
                  className={labelClassName}
                />
              )}
              {!hideWeekdayLabels && (
                <g
                  className={cn(
                    "fill-current font-mono text-xs",
                    labelClassName,
                  )}
                >
                  {rows.map((day, row) => (
                    <text
                      key={day}
                      x={0}
                      y={labelHeight + (blockSize + blockMargin) * row + blockSize / 2}
                      dominantBaseline="middle"
                      textAnchor="start"
                      style={{ fontSize: `${fontSize * 0.75}px` }}
                    >
                      {labels.weekdays?.[day]}
                    </text>
                  ))}
                </g>
              )}
              <g
                transform={`translate(${weekdayLabelWidth + strokePadding}, 0)`}
              >
                {yearRow.weeks.map((week, weekIndex) =>
                  week.map((activity, slot) => {
                    // A week's slots run from weekStart; a day of the week not drawn has no row.
                    const dayIndex = rows.indexOf(((slot + weekStart) % 7) as WeekDay);
                    if (!activity || dayIndex < 0) {
                      return null;
                    }

                    return (
                      <Fragment key={`${yearRow.year}-${activity.date}`}>
                        {children({ activity, dayIndex, weekIndex })}
                      </Fragment>
                    );
                  }),
                )}
              </g>
            </g>
          </svg>
          {renderYearFooter?.({
            year: yearRow.year,
            totalCount: yearTotalCount,
          })}
        </div>
      ))}
    </div>
  );
};

export type CalendarHeatmapFooterProps = HTMLAttributes<HTMLDivElement>;

export const CalendarHeatmapFooter = ({
  className,
  ...props
}: CalendarHeatmapFooterProps) => (
  <div
    data-slot="calendar-heatmap-footer"
    className={cn(
      "flex flex-wrap gap-1 whitespace-nowrap sm:gap-x-4",
      className,
    )}
    {...props}
  />
);

export type CalendarHeatmapStatProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "children"
> & {
  compute?: ((data: ActivityWithLevel[]) => number | string) | undefined;
  label?: string | undefined; // Template overriding labels.stat. Placeholders: {{value}}, {{year}}
  children?: ((result: {
    value: number | string;
    data: ActivityWithLevel[];
    year: number;
  }) => ReactNode) | undefined;
};

export const CalendarHeatmapStat = ({
  compute,
  label,
  className,
  children,
  ...props
}: CalendarHeatmapStatProps) => {
  const { data, totalCount, year, labels } = useCalendarHeatmap();

  const value = compute ? compute(data) : totalCount;

  if (children) {
    return <>{children({ value, data, year })}</>;
  }

  const template =
    label ?? labels.stat ?? "{{value}} contributions in {{year}}";

  return (
    <div
      data-slot="calendar-heatmap-stat"
      className={cn("text-muted-foreground tabular-nums", className)}
      {...props}
    >
      {template
        .replace("{{value}}", String(value))
        .replace("{{year}}", String(year))}
    </div>
  );
};

export type CalendarHeatmapLegendProps = Omit<
  HTMLAttributes<HTMLFieldSetElement>,
  "children"
> & {
  labels?: { less?: string | undefined; more?: string | undefined } | undefined;
  /** A signed heatmap's figures in the legend's scale line, such as useFormat().money. */
  valueFormatter?: ((value: number) => string) | undefined;
  children?: ((props: { level: number }) => ReactNode) | undefined;
};

export const CalendarHeatmapLegend = ({
  labels: labelsProp,
  valueFormatter,
  className,
  children,
  ...props
}: CalendarHeatmapLegendProps) => {
  const {
    levels,
    isNormalized,
    blockRadius,
    colors,
    labels,
    signedRange,
  } = useCalendarHeatmap();

  if (signedRange !== null) {
    return <SignedLegend labels={labelsProp} valueFormatter={valueFormatter} className={className} {...props} />;
  }

  const lessLabel = labelsProp?.less ?? "Less";
  const moreLabel = labelsProp?.more ?? "More";

  const legendLevels = Array.from({ length: levels }, (_, i) =>
    isNormalized ? i + 1 : i,
  );

  return (
    <fieldset
      data-slot="calendar-heatmap-legend"
      aria-label={labels.legendLabel ?? "Activity intensity legend"}
      className={cn(
        "ml-auto flex items-center gap-1 text-muted-foreground",
        className,
      )}
      {...props}
    >
      <span className="mr-1 font-medium text-xs">{lessLabel}</span>
      {legendLevels.map((level) =>
        children ? (
          <Fragment key={`legend-level-${level}`}>
            {children({ level })}
          </Fragment>
        ) : (
          <svg
            role="img"
            aria-label={(
              labels.legendLevelLabel ?? "{{level}} contributions"
            ).replace("{{level}}", String(level))}
            height={LEGEND_SWATCH}
            key={`legend-level-${level}`}
            width={LEGEND_SWATCH}
          >
            <rect
              data-level={level}
              height={LEGEND_SWATCH}
              rx={blockRadius}
              ry={blockRadius}
              width={LEGEND_SWATCH}
              style={{
                fill: getLevelFill(level, levels, isNormalized, colors),
              }}
            />
          </svg>
        ),
      )}
      <span className="ml-1 font-medium text-xs">{moreLabel}</span>
    </fieldset>
  );
};

/** A signed heatmap's scale: round loss steps deepest first, no change, square gain steps, and what they span. */
const SignedLegend = ({
  labels: labelsProp,
  valueFormatter = String,
  className,
  ...props
}: Omit<CalendarHeatmapLegendProps, "children">) => {
  const { blockRadius, labels, signedRange } = useCalendarHeatmap();
  const steps = Array.from({ length: HEAT_STEPS }, (_, i) => i + 1);
  const swatch = (key: string, fill: string, value: number) => {
    const { stroke, round } = signedMark(value);
    const corner = round ? (LEGEND_SWATCH - 1) / 2 : blockRadius;
    return (
      <svg aria-hidden="true" key={key} height={LEGEND_SWATCH} width={LEGEND_SWATCH}>
        <rect
          x={0.5}
          y={0.5}
          height={LEGEND_SWATCH - 1}
          width={LEGEND_SWATCH - 1}
          rx={corner}
          ry={corner}
          stroke={stroke}
          style={{ fill }}
        />
      </svg>
    );
  };
  return (
    <fieldset
      data-slot="calendar-heatmap-legend"
      aria-label={labels.legendLabel ?? "Activity intensity legend"}
      className={cn("ml-auto flex flex-col items-end gap-1 text-muted-foreground", className)}
      {...props}
    >
      <div className="flex items-center gap-1">
        <span className="mr-1 font-medium text-xs">{labelsProp?.less ?? "Loss"}</span>
        {steps.toReversed().map((step) => swatch(`loss-${step}`, heatFill("negative", step), -1))}
        {swatch("none", heat(null), 0)}
        {steps.map((step) => swatch(`gain-${step}`, heatFill("positive", step), 1))}
        <span className="ml-1 font-medium text-xs">{labelsProp?.more ?? "Gain"}</span>
      </div>
      <p data-slot="calendar-heatmap-legend-scale" className="text-xs">
        Deepest at ±{valueFormatter(signedRange ?? 0)}. Round days lost, square days gained; grey days had no change
        or no figure.
      </p>
    </fieldset>
  );
};
