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
