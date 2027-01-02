// @vitest-environment happy-dom
import { act, Profiler } from "react";
import { describe, expect, it } from "vite-plus/test";
import { useElementWidth } from "../src/lib/use-element-width";
import { mount } from "./render";

function stubClientWidth(value: number): () => void {
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => value,
  });
  return () => {
    if (original) {
      Object.defineProperty(HTMLElement.prototype, "clientWidth", original);
    } else {
      delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
    }
  };
}

function Probe({ enabled = true }: { enabled?: boolean | undefined }) {
  const [ref, width] = useElementWidth<HTMLDivElement>(enabled);
  return (
    <div ref={ref} data-width={width} style={{ paddingLeft: "20px", paddingRight: "20px" }}>
      {width}
    </div>
  );
}

describe("useElementWidth", () => {
  it("measures content width synchronously on mount before ResizeObserver fires, and skips no-op resize callbacks", async () => {
    let reportWidth: ((width: number) => void) | undefined;
    const original = globalThis.ResizeObserver;
    class DeferredResizeObserver {
      constructor(private readonly callback: ResizeObserverCallback) {
        reportWidth = (width: number) => {
          this.callback(
            [{ contentRect: { width, height: 100 } } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          );
        };
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      writable: true,
      value: DeferredResizeObserver,
    });
    const restoreClientWidth = stubClientWidth(640);
    let commits = 0;

    try {
      await mount(
        <Profiler
          id="probe"
          onRender={() => {
            commits += 1;
          }}
        >
          <Probe />
        </Profiler>,
      );
      const el = document.querySelector("[data-width]");
      expect(el?.getAttribute("data-width")).toBe("600");
      const settled = commits;

      // Rounding to the same integer width should not trigger a re-render.
      await act(async () => reportWidth?.(600.4));
      expect(commits).toBe(settled);

      await act(async () => reportWidth?.(820));
      expect(el?.getAttribute("data-width")).toBe("820");
    } finally {
      restoreClientWidth();
      Object.defineProperty(globalThis, "ResizeObserver", {
        configurable: true,
        writable: true,
        value: original,
      });
    }
  });

  it("stays at 0 while disabled", async () => {
    const restoreClientWidth = stubClientWidth(640);
    try {
      await mount(<Probe enabled={false} />);
      expect(document.querySelector("[data-width]")?.getAttribute("data-width")).toBe("0");
    } finally {
      restoreClientWidth();
    }
  });
});
