import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { keepAmounts } from "../src/lib/keep-amounts";

const kept = (text: string) =>
  [...renderToStaticMarkup(<p>{keepAmounts(text)}</p>).matchAll(/<span[^>]*>([^<]+)<\/span>/g)].map(
    ([, amount]) => amount,
  );

describe("keepAmounts", () => {
  it("holds each signed amount and its unit together, and leaves the words to wrap", () => {
    expect(kept("Fresh shorts (−2.5 pts 5D) · Net −₹17,222 Cr · latest +₹10,427 Cr")).toEqual([
      "−2.5 pts",
      "−₹17,222 Cr",
      "+₹10,427 Cr",
    ]);
    expect(kept("up +₹1.2L Cr, or +14.2%")).toEqual(["+₹1.2L Cr", "+14.2%"]);
  });

  it("changes no character, and passes plain text and markup through", () => {
    const text = "Net −₹17,222 Cr today";
    expect(renderToStaticMarkup(<p>{keepAmounts(text)}</p>).replaceAll(/<[^>]+>/g, "")).toBe(text);
    expect(keepAmounts("14 holdings")).toBe("14 holdings");
    const markup = <b>−₹5</b>;
    expect(keepAmounts(markup)).toBe(markup);
  });
});
