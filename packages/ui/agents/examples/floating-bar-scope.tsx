import { useState } from "react";
import {
  Delta,
  FloatingBar,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  Separator,
  ToggleGroup,
  ToggleGroupItem,
  useFormat,
} from "@siyahi/ui";

const INDICES = [
  { value: "nifty-50", label: "Nifty 50" },
  { value: "nifty-bank", label: "Nifty Bank" },
  { value: "nifty-it", label: "Nifty IT" },
] as const;

const RANGES = ["1M", "3M", "1Y", "3Y"] as const;
type IndexId = (typeof INDICES)[number]["value"];
type Range = (typeof RANGES)[number];

const RETURNS: Record<IndexId, Record<Range, { level: number; move: number }>> = {
  "nifty-50": {
    "1M": { level: 24312.45, move: -0.012 },
    "3M": { level: 24312.45, move: 0.044 },
    "1Y": { level: 24312.45, move: 0.142 },
    "3Y": { level: 24312.45, move: 0.436 },
  },
  "nifty-bank": {
    "1M": { level: 51940.1, move: 0.008 },
    "3M": { level: 51940.1, move: 0.052 },
    "1Y": { level: 51940.1, move: 0.168 },
    "3Y": { level: 51940.1, move: 0.482 },
  },
  "nifty-it": {
    "1M": { level: 42180.6, move: 0.029 },
    "3M": { level: 42180.6, move: 0.096 },
    "1Y": { level: 42180.6, move: 0.214 },
    "3Y": { level: 42180.6, move: 0.312 },
  },
};

export default function FloatingBarScopeExample() {
  const [index, setIndex] = useState<IndexId>("nifty-50");
  const [range, setRange] = useState<Range>("1Y");
  const { fixed } = useFormat();
  const active = INDICES.find((item) => item.value === index) ?? INDICES[0];
  const reading = RETURNS[index][range];

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        {active.label} at {fixed(reading.level, 2)}, {range} change <Delta value={reading.move} />. Made-up figures.
      </p>
      <FloatingBar aria-label="Index and timeframe">
        <Select items={INDICES} value={index} onValueChange={(next) => next && setIndex(next)}>
          <SelectTrigger size="sm" aria-label="Index">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Index</SelectLabel>
              {INDICES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Separator orientation="vertical" />
        <ToggleGroup
          value={[range]}
          onValueChange={([next]) => next && setRange(next as Range)}
          size="sm"
          spacing={0}
          aria-label="Timeframe"
        >
          {RANGES.map((item) => (
            <ToggleGroupItem key={item} value={item}>
              {item}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FloatingBar>
    </div>
  );
}
