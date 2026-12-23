import { useLayoutEffect, useRef, type KeyboardEventHandler, type RefObject } from "react";

/** One tab stop per heatmap; arrows move between its actual drawn cells. */
export function useHeatmapNavigation(): {
  ref: RefObject<HTMLDivElement | null>;
  onKeyDown: KeyboardEventHandler<HTMLDivElement>;
} {
  const ref = useRef<HTMLDivElement>(null);
  const activeRef = useRef<SVGRectElement | null>(null);
  const cells = () => [...(ref.current?.querySelectorAll<SVGRectElement>('rect[role="button"]') ?? [])];
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    // Fast path: if our tracked tabbable cell is still connected inside this container and no other cell took focus,
    // skip querying and rewriting tabIndex across all 365+ SVG rects on every hover/click render.
    const focused = document.activeElement;
    const focusedInside =
      focused instanceof SVGRectElement && focused.getAttribute("role") === "button" && root.contains(focused);
    if (
      activeRef.current &&
      activeRef.current.isConnected &&
      root.contains(activeRef.current) &&
      activeRef.current.tabIndex === 0 &&
      (!focusedInside || focused === activeRef.current)
    ) {
      return;
    }
    const buttons = cells();
    if (buttons.length === 0) {
      activeRef.current = null;
      return;
    }
    const active =
      (focusedInside
        ? focused
        : activeRef.current && root.contains(activeRef.current)
          ? activeRef.current
          : undefined) ?? buttons[0]!;
    activeRef.current = active;
    for (const cell of buttons) {
      const want = cell === active ? 0 : -1;
      if (cell.tabIndex !== want) cell.tabIndex = want;
    }
  });
  const onKeyDown: KeyboardEventHandler<HTMLDivElement> = (event) => {
    if (!(event.target instanceof SVGRectElement) || event.target.getAttribute("role") !== "button") return;
    const buttons = cells();
    let next: SVGRectElement | undefined;
    if (event.key === "Home") next = buttons[0];
    else if (event.key === "End") next = buttons.at(-1);
    else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      const target = event.target;
      const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
      const direction = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
      // When every cell sits in the same SVG group, SVG x/y attributes give exact relative coordinates with zero layout reflow.
      const parent = target.parentElement;
      const sameSpace = parent !== null && buttons.every((cell) => cell.parentElement === parent);
      const coord = (cell: SVGRectElement): [number, number] => {
        if (sameSpace) return [Number(cell.getAttribute("x")) || 0, Number(cell.getAttribute("y")) || 0];
        const box = cell.getBoundingClientRect();
        return [box.x, box.y];
      };
      const [ox, oy] = coord(target);
      let nearest = Infinity;
      for (const cell of buttons) {
        if (cell === target) continue;
        const [cx, cy] = coord(cell);
        const primary = (horizontal ? cx - ox : cy - oy) * direction;
        if (primary <= 1) continue;
        const across = Math.abs(horizontal ? cy - oy : cx - ox);
        const distance = primary + across * 4;
        if (distance < nearest) {
          nearest = distance;
          next = cell;
        }
      }
    } else return;
    event.preventDefault();
    if (!next) return;
    if (activeRef.current && activeRef.current !== next) activeRef.current.tabIndex = -1;
    event.target.tabIndex = -1;
    next.tabIndex = 0;
    activeRef.current = next;
    next.focus();
  };
  return { ref, onKeyDown };
}
