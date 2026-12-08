// @vitest-environment happy-dom
import { CopyButton } from "../src/components/registry/minidev/copy-button";
import { act } from "react";
import { mount } from "./render";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("CopyButton", () => {
  it("copies its value, then reads Copied for 2 s before its label returns", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await mount(<CopyButton value="pnpm install" label="Copy all" />);
    const button = document.querySelector("button");
    expect(button?.textContent).toBe("Copy all");
    await act(async () => button?.click());
    expect(writeText).toHaveBeenCalledWith("pnpm install");
    expect(button?.textContent).toBe("Copied");
    await act(async () => vi.advanceTimersByTime(1900));
    expect(button?.textContent).toBe("Copied");
    await act(async () => vi.advanceTimersByTime(100));
    expect(button?.textContent).toBe("Copy all");
  });
});
