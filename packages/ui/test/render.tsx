// Mounts a test's React tree in happy-dom and unmounts it after the test.
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach } from "vite-plus/test";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;

export async function unmount(): Promise<void> {
  await act(async () => root?.unmount());
}

afterEach(async () => {
  await unmount();
  document.body.replaceChildren();
});

/** Renders `node` in a new root on the page. */
export async function mount(node: ReactNode): Promise<void> {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root?.render(node));
}

/**
 * Replaces `globalThis.ResizeObserver` for happy-dom tests (which have no layout engine) and returns a restore
 * callback. Every observed element immediately reports the given width and height.
 */
export function stubResizeObserver(width: number, height = 0): () => void {
  const original = globalThis.ResizeObserver;
  class FixedResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(): void {
      const entry = { contentRect: { width, height } } as ResizeObserverEntry;
      this.callback([entry], this as unknown as ResizeObserver);
    }
    unobserve(): void {}
    disconnect(): void {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    writable: true,
    value: FixedResizeObserver,
  });
  return () => {
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      writable: true,
      value: original,
    });
  };
}

/** Captures `console.error` calls for the duration of `run`, always restoring the original method. */
export async function captureConsoleErrors(run: (calls: unknown[][]) => Promise<void> | void): Promise<void> {
  const original = console.error;
  const calls: unknown[][] = [];
  console.error = (...args: unknown[]) => {
    calls.push(args);
  };
  try {
    await run(calls);
  } finally {
    console.error = original;
  }
}
