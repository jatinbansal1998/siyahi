import { ScrollArea, Separator, useFormat } from "@siyahi/ui";

const DATES = Array.from({ length: 24 }, (_, i) => new Date(2025, i, 1));

export default function ScrollAreaExample() {
  const { dateTime } = useFormat();
  return (
    <div className="h-48 w-56 overflow-hidden rounded-lg border">
      <ScrollArea className="h-full">
        <div className="p-4">
          {DATES.map((date) => {
            const month = dateTime(date, { month: "long", year: "numeric" });
            return (
              <div key={month}>
                <div className="text-sm">{month}</div>
                <Separator className="my-2" />
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
