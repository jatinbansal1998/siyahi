import { useMemo, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@siyahi/ui/components/ui/button";
import { ButtonGroup } from "@siyahi/ui/components/ui/button-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@siyahi/ui/components/ui/select";
import { textWidth, textXs } from "@siyahi/ui/lib/fit-text";
import { fontLoads, useRenderWhenFontsLoad } from "@siyahi/ui/lib/use-render-when-fonts-load";

export interface Period {
  value: string;
  /** As the reader sees it: "Sep 2026", "FY25-26" or "29 Jun – 5 Jul". */
  label: string;
}

export interface PeriodStepperProps {
  /** Names the control for a screen reader, such as "Month". */
  label: string;
  /** Every period there is, oldest first. The list opens with the newest on top. */
  periods: readonly Period[];
  value: string;
  onValueChange: (value: string) => void;
  size?: "sm" | "default" | undefined;
}

// Beside the period's name in its button: the padding, the gap, the chevron and the edges.
const TRIGGER_ROOM = 44;

/**
 * One period at a time: an arrow to the one before, one to the one after, and between them the period's name, which
 * opens the whole list. The name keeps the width of the longest, so an arrow stays under the pointer from step to step.
 */
export function PeriodStepper({ label, periods, value, onValueChange, size = "default" }: PeriodStepperProps) {
  // The trigger's text-sm, where textXs() is text-xs as the reader's root size makes it.
  const measureWidth = () => {
    const fontSize = (textXs() * 14) / 12;
    let widest = 0;
    for (const period of periods) widest = Math.max(widest, textWidth(period.label, { size: fontSize }));
    return Math.ceil(widest);
  };
  useRenderWhenFontsLoad(measureWidth);
  const fontGeneration = fontLoads();
  const fontSize = (textXs() * 14) / 12;
  const minWidth = useMemo(() => {
    let widest = fontGeneration < 0 ? -1 : 0;
    for (const period of periods) widest = Math.max(widest, textWidth(period.label, { size: fontSize }));
    return Math.ceil(widest) + TRIGGER_ROOM;
  }, [periods, fontGeneration, fontSize]);
  const index = periods.findIndex((period) => period.value === value);
  const arrow = (name: "Previous" | "Next", target: Period | undefined, icon: ReactNode) => (
    <Button
      variant="outline"
      size={size === "sm" ? "icon-sm" : "icon"}
      aria-label={target ? `${name}, ${target.label}` : name}
      disabled={!target}
      // Stepping onto the last period disables the arrow just pressed; it keeps the keyboard's place. The browser then
      // does not count it as disabled, so the look of one is set by its aria state.
      focusableWhenDisabled
      className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
      onClick={() => target && onValueChange(target.value)}
    >
      {icon}
    </Button>
  );
  return (
    <ButtonGroup data-slot="period-stepper" aria-label={label}>
      {arrow("Previous", periods[index - 1], <ChevronLeftIcon />)}
      <Select
        items={periods}
        value={value}
        onValueChange={(next) => {
          if (next !== null) onValueChange(next);
        }}
      >
        <SelectTrigger size={size} aria-label={label} style={{ minWidth }}>
          <SelectValue aria-live="polite" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {periods.toReversed().map((period) => (
              <SelectItem key={period.value} value={period.value}>
                {period.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {/* A value outside the list has no place in it, so neither arrow leads anywhere. */}
      {arrow("Next", index < 0 ? undefined : periods[index + 1], <ChevronRightIcon />)}
    </ButtonGroup>
  );
}
