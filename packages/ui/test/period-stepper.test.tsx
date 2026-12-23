// @vitest-environment happy-dom
import { act } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { PeriodStepper } from "../src/components/siyahi/period-stepper";
import { mount } from "./render";

const periods = [
  { value: "2026-07", label: "Jul 2026" },
  { value: "2026-08", label: "Aug 2026" },
  { value: "2026-09", label: "Sep 2026" },
];
const arrows = () => {
  const [previous, next] = document.querySelectorAll<HTMLButtonElement>('[data-slot="button"]');
  return { previous: previous!, next: next! };
};
const isDisabled = (button: HTMLButtonElement) => button.getAttribute("aria-disabled") === "true";

async function stepper(value: string) {
  const onValueChange = vi.fn();
  await mount(<PeriodStepper label="Month" periods={periods} value={value} onValueChange={onValueChange} />);
  return onValueChange;
}

describe("PeriodStepper", () => {
  it("steps to the older period on the left and the newer on the right, naming each", async () => {
    const onValueChange = await stepper("2026-08");
    const { previous, next } = arrows();
    expect(previous.getAttribute("aria-label")).toBe("Previous, Jul 2026");
    expect(next.getAttribute("aria-label")).toBe("Next, Sep 2026");
    await act(async () => previous.click());
    await act(async () => next.click());
    expect(onValueChange.mock.calls).toEqual([["2026-07"], ["2026-09"]]);
  });

  it("stops at each end, and keeps the keyboard's place on the stopped arrow", async () => {
    const onValueChange = await stepper("2026-09");
    const { previous, next } = arrows();
    expect(isDisabled(previous)).toBe(false);
    expect(isDisabled(next)).toBe(true);
    expect(next.disabled).toBe(false);
    await act(async () => next.click());
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("leads nowhere from a period that is not in the list", async () => {
    await stepper("2020-01");
    const { previous, next } = arrows();
    expect([isDisabled(previous), isDisabled(next)]).toEqual([true, true]);
  });
});
