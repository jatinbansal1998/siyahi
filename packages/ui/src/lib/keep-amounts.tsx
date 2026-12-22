import type { ReactNode } from "react";

// A sign and its amount, "−₹17,222 Cr" or "+2.4L", with the unit the formatters write after it.
const AMOUNT = /[+−]\p{Sc}?\d[\d,.]*(?:%|×|L Cr\b|[KLMBT]\b| Cr\b| pts\b| points\b)?/gu;

/**
 * Text with each signed amount kept on one line. A browser may break a line between a sign and the currency after it,
 * which on a phone left "Net −" at the end of one line and "₹17,222 Cr" on the next, a loss read as a plain amount.
 * Anything but a string is the page's own markup and passes through.
 */
export function keepAmounts(text: ReactNode): ReactNode {
  if (typeof text !== "string") return text;
  const parts: ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(AMOUNT)) {
    parts.push(
      text.slice(end, match.index),
      <span key={match.index} className="whitespace-nowrap">
        {match[0]}
      </span>,
    );
    end = match.index + match[0].length;
  }
  return end === 0 ? text : [...parts, text.slice(end)];
}
