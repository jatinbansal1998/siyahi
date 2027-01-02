import { useLayoutEffect, useRef, useState, type RefObject } from "react";

function measureContentWidth(element: Element): number {
  const client = element.clientWidth;
  if (client > 0) {
    const style = getComputedStyle(element);
    const padding = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0);
    return Math.max(0, Math.round(client - padding));
  }
  const rect = element.getBoundingClientRect().width;
  if (rect <= 0) return 0;
  const style = getComputedStyle(element);
  const inset =
    (Number.parseFloat(style.borderLeftWidth) || 0) +
    (Number.parseFloat(style.borderRightWidth) || 0) +
    (Number.parseFloat(style.paddingLeft) || 0) +
    (Number.parseFloat(style.paddingRight) || 0);
  return Math.max(0, Math.round(rect - inset));
}

/**
 * The element's content width, rounded to whole pixels and kept current as it resizes, paired with whether the
 * initial synchronous layout pass has run (`true` immediately during SSR where `document` is absent).
 */
export function useMeasuredElementWidth<T extends Element>(enabled = true): [RefObject<T | null>, number, boolean] {
  const ref = useRef<T>(null);
  const [state, setState] = useState<{ width: number; measured: boolean }>(() => ({
    width: 0,
    measured: typeof document === "undefined",
  }));
  const latest = useRef(0);
  const measured = useRef(typeof document === "undefined");
  useLayoutEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    const commit = (next: number) => {
      if (latest.current === next && measured.current) return;
      latest.current = next;
      measured.current = true;
      setState({ width: next, measured: true });
    };
    // Measure synchronously before the browser paints frame 0 so width-driven layouts do not shift on mount.
    const initial = measureContentWidth(element);
    commit(initial);
    const observer = new ResizeObserver(([entry]) => {
      commit(Math.round(entry?.contentRect.width ?? 0));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [enabled]);
  return [ref, state.width, state.measured];
}

/** The element's content width, rounded to whole pixels and kept current as it resizes; 0 until first measured. */
export function useElementWidth<T extends Element>(enabled = true): [RefObject<T | null>, number] {
  const [ref, width] = useMeasuredElementWidth<T>(enabled);
  return [ref, width];
}
