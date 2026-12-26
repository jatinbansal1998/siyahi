import { TickMarkType, type UTCTimestamp } from "lightweight-charts";
import { describe, expect, it, vi } from "vite-plus/test";
import { timeLabels, timeSeconds, visibleRangeChange } from "../src/lib/lightweight-chart";
import { defaultLocale } from "../src/lib/locale";

describe("timeLabels", () => {
  // 03:45 UTC on 26 November 2026 is 09:15 in India, when the exchange opens.
  const open = (Date.UTC(2026, 10, 26, 3, 45) / 1000) as UTCTimestamp;

  it("writes a moment in the locale's zone, on the axis and at the crosshair", () => {
    const labels = timeLabels(defaultLocale, true);
    expect(labels.tick(open, TickMarkType.Time)).toBe("09:15");
    expect(labels.crosshair(open)).toBe("26 Nov 2026, 09:15");
    expect(timeLabels({ ...defaultLocale, timeZone: "UTC" }, true).tick(open, TickMarkType.Time)).toBe("03:45");
  });

  it("writes a day as its own date, whatever the zone", () => {
    const labels = timeLabels({ ...defaultLocale, timeZone: "America/Los_Angeles" }, false);
    expect(labels.crosshair("2026-11-02")).toBe("2 Nov 2026");
    expect(labels.tick("2026-11-02", TickMarkType.DayOfMonth)).toBe("2 Nov");
    expect(labels.tick("2026-11-02", TickMarkType.Month)).toBe("Nov");
  });
});

describe("visibleRangeChange", () => {
  const series = [
    { time: "2026-01-01", value: 100 },
    { time: "2026-01-02", value: null },
    { time: "2026-01-03", value: 120 },
    { time: "2026-01-04", value: 246.6 },
    { time: "2026-01-05", value: 228.8448 },
  ];

  it("computes the percentage change from the first visible valued bar to the last", () => {
    expect(visibleRangeChange(series, timeSeconds("2026-01-01"), timeSeconds("2026-01-04"))).toBeCloseTo(1.466, 6);
    // Zoomed onto a leading null gap: skips null and measures from 120 to 246.6.
    expect(visibleRangeChange(series, timeSeconds("2026-01-02"), timeSeconds("2026-01-04"))).toBeCloseTo(1.055, 6);
    // Falling range from 246.6 to 228.8448 is −7.2%.
    expect(visibleRangeChange(series, timeSeconds("2026-01-04"), timeSeconds("2026-01-05"))).toBeCloseTo(-0.072, 6);
  });

  it("uses close on candlestick bars", () => {
    const candles = [
      { time: "2026-01-01", close: 200 },
      { time: "2026-01-02", close: 230 },
    ];
    expect(visibleRangeChange(candles, timeSeconds("2026-01-01"), timeSeconds("2026-01-02"))).toBeCloseTo(0.15, 6);
  });

  it("returns null for non-positive, negative or single-bar visible ranges", () => {
    expect(visibleRangeChange(series, timeSeconds("2026-01-01"), timeSeconds("2026-01-02"))).toBeNull();
    expect(
      visibleRangeChange(
        [
          { time: "2026-01-01", value: 0 },
          { time: "2026-01-02", value: 10 },
        ],
        timeSeconds("2026-01-01"),
        timeSeconds("2026-01-02"),
      ),
    ).toBeNull();
    expect(
      visibleRangeChange(
        [
          { time: "2026-01-01", value: 10 },
          { time: "2026-01-02", value: -5 },
          { time: "2026-01-03", value: 20 },
        ],
        timeSeconds("2026-01-01"),
        timeSeconds("2026-01-03"),
      ),
    ).toBeNull();
  });

  it("caches parsed ISO date strings in timeSeconds across repeated pan/zoom calls", () => {
    const spy = vi.spyOn(Date, "parse");
    try {
      expect(timeSeconds("2026-07-19")).toBe(Date.UTC(2026, 6, 19) / 1000);
      const firstCalls = spy.mock.calls.length;
      expect(firstCalls).toBe(1);
      for (let i = 0; i < 50; i += 1) {
        expect(timeSeconds("2026-07-19")).toBe(Date.UTC(2026, 6, 19) / 1000);
      }
      expect(spy.mock.calls.length).toBe(firstCalls);
    } finally {
      spy.mockRestore();
    }
  });
});
