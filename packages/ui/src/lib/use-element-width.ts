import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/** The element's content width, rounded to whole pixels and kept current as it resizes; 0 until first measured. */
export function useElementWidth<T extends Element>(enabled = true): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!enabled || !ref.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry?.contentRect.width ?? 0);
      setWidth((previous) => (previous === next ? previous : next));
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [enabled]);
  return [ref, width];
}
