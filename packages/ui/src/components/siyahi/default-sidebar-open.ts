/**
 * SidebarProvider's `defaultOpen` for an app shell: the reader's last choice, which the provider keeps in the
 * `sidebar_state` cookie, else open, except where an open sidebar leaves too little room for the page: a window under
 * 1024px, such as a tablet held upright, and a phone held sideways. There it starts as the icon rail.
 */
export function defaultSidebarOpen(): boolean {
  const saved = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith("sidebar_state="))
    ?.slice("sidebar_state=".length);
  if (saved !== undefined) return saved === "true";
  return !matchMedia("(max-width: 63.99rem), (orientation: landscape) and (max-height: 30rem)").matches;
}
